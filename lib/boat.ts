import { BOAT_API, BOAT_REVOKE_URL, BOAT_TOKEN_URL, boatClient, redirectUri } from "./config";
import {
  acquireRefreshLock,
  deleteSession,
  getSession,
  releaseRefreshLock,
  saveSession,
  type Session,
} from "./store";

export class BoatError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export class NotSignedIn extends Error {}

type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
};

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const { id, secret } = boatClient();
  const body = new URLSearchParams({ ...params, client_id: id, client_secret: secret });
  const res = await fetch(BOAT_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & {
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token || !json.refresh_token) {
    // Never include the request or response body in the error: both hold secrets.
    throw new BoatError(res.status, json.error || "token_error", json.error_description || "Token request failed");
  }
  return json as TokenResponse;
}

export function exchangeCode(code: string, verifier: string) {
  return tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  });
}

async function refresh(refreshToken: string): Promise<TokenResponse> {
  try {
    return await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  } catch (e) {
    // A lost answer may be retried with the same refresh token within a minute.
    if (e instanceof BoatError && e.status >= 400 && e.status < 500) throw e;
    return tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  }
}

export async function revoke(refreshToken: string) {
  try {
    const { id, secret } = boatClient();
    await fetch(BOAT_REVOKE_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken, client_id: id, client_secret: secret }),
      cache: "no-store",
    });
  } catch {
    /* best effort */
  }
}

export function sessionFromTokens(t: TokenResponse, me: Me): Session {
  return {
    userId: me.id,
    login: me.login,
    displayName: me.displayName || me.login,
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: Date.now() + t.expires_in * 1000,
    scope: t.scope,
    createdAt: Date.now(),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Returns a fresh access token for the session, rotating the refresh token
// under a lock so that two requests never refresh in parallel.
export async function accessTokenFor(sid: string): Promise<{ token: string; session: Session }> {
  let s = await getSession(sid);
  if (!s) throw new NotSignedIn();
  if (s.expiresAt - 90_000 > Date.now()) return { token: s.accessToken, session: s };

  if (await acquireRefreshLock(sid)) {
    try {
      s = await getSession(sid);
      if (!s) throw new NotSignedIn();
      if (s.expiresAt - 90_000 > Date.now()) return { token: s.accessToken, session: s };
      let t: TokenResponse;
      try {
        t = await refresh(s.refreshToken);
      } catch (e) {
        if (e instanceof BoatError && (e.code === "invalid_grant" || e.status === 400 || e.status === 401)) {
          await deleteSession(sid);
          throw new NotSignedIn();
        }
        throw e;
      }
      const next: Session = {
        ...s,
        accessToken: t.access_token,
        refreshToken: t.refresh_token,
        expiresAt: Date.now() + t.expires_in * 1000,
        scope: t.scope,
      };
      await saveSession(sid, next);
      return { token: next.accessToken, session: next };
    } finally {
      await releaseRefreshLock(sid);
    }
  }

  // Someone else is refreshing: wait for the new token.
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    const cur = await getSession(sid);
    if (!cur) throw new NotSignedIn();
    if (cur.expiresAt - 90_000 > Date.now()) return { token: cur.accessToken, session: cur };
  }
  throw new BoatError(503, "refresh_busy", "Token refresh is taking too long, try again.");
}

// ---------- REST API ----------

type ApiInit = { method?: string; body?: unknown; headers?: Record<string, string>; timeoutMs?: number };

export async function api<T = any>(token: string, path: string, init: ApiInit = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 55_000);
  try {
    const res = await fetch(`${BOAT_API}${path}`, {
      method: init.method || "GET",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
        ...init.headers,
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: ctrl.signal,
    });
    const json = (await res.json().catch(() => ({}))) as any;
    if (!res.ok || json?.ok === false) {
      const err = json?.error && typeof json.error === "object" ? json.error : json;
      throw new BoatError(
        res.status,
        err?.code || json?.code || `http_${res.status}`,
        err?.message || json?.message || `boat API error ${res.status}`,
        err?.details,
      );
    }
    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

export type Me = { id: string; login: string; displayName?: string; accountPlan?: string };

export async function getMe(token: string): Promise<Me> {
  const r = await api<{ user: Me }>(token, "/me");
  return r.user;
}

export type Sandbox = {
  id: string;
  name?: string;
  state: string;
  error?: string | null;
  type?: string;
  archiveAfter?: string | null;
  setupStatus?: string;
};

export async function createSandbox(
  token: string,
  body: Record<string, unknown>,
  idempotencyKey: string,
): Promise<Sandbox> {
  const r = await api<{ sandbox: Sandbox }>(token, "/sandboxes", {
    method: "POST",
    body,
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return r.sandbox;
}

export async function getSandbox(token: string, id: string): Promise<Sandbox> {
  const r = await api<{ sandbox: Sandbox }>(token, `/sandboxes/${encodeURIComponent(id)}`);
  return r.sandbox;
}

export async function deleteSandbox(token: string, id: string) {
  return api(token, `/sandboxes/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "X-Ascii-Confirm-Delete": id },
  });
}

export type CommandResult = { exitCode: number | null; stdout: string; stderr: string; timedOut: boolean };

export async function exec(token: string, id: string, command: string, timeoutSeconds = 30): Promise<CommandResult> {
  return api<CommandResult>(token, `/sandboxes/${encodeURIComponent(id)}/commands`, {
    method: "POST",
    body: { command, timeoutSeconds },
    timeoutMs: (timeoutSeconds + 70) * 1000,
  });
}

export async function execDetached(token: string, id: string, command: string) {
  return api<{ processId: number }>(token, `/sandboxes/${encodeURIComponent(id)}/commands`, {
    method: "POST",
    body: { command, detached: true },
  });
}

export async function hostPort(token: string, id: string, port: number, localhost: boolean) {
  return api<{ url: string; access?: string }>(token, `/sandboxes/${encodeURIComponent(id)}/host`, {
    method: "POST",
    body: { port, localhost, title: "Run on boat" },
  });
}
