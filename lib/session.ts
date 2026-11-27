import { cookies, headers } from "next/headers";
import { appUrl } from "./config";
import { getSession, type Session } from "./store";

export const SESSION_COOKIE = "rob_session";
export const STATE_COOKIE = "rob_oauth_state";

const secure = () => appUrl().startsWith("https://");

export function sessionCookieOptions(maxAge: number) {
  return { httpOnly: true, secure: secure(), sameSite: "lax" as const, path: "/", maxAge };
}

export async function currentSessionId(): Promise<string | null> {
  const c = await cookies();
  const v = c.get(SESSION_COOKIE)?.value;
  return v && /^[A-Za-z0-9_-]{40,64}$/.test(v) ? v : null;
}

export async function currentSession(): Promise<{ sid: string; session: Session } | null> {
  const sid = await currentSessionId();
  if (!sid) return null;
  try {
    const session = await getSession(sid);
    return session ? { sid, session } : null;
  } catch {
    return null;
  }
}

// Same-origin check for state-changing requests (on top of SameSite=Lax).
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return h.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === new URL(appUrl()).host;
  } catch {
    return false;
  }
}

// Only same-site relative paths are allowed as a post-login destination.
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next.slice(0, 500);
}
