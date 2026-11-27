import { Redis } from "@upstash/redis";
import { encryptionKey } from "./config";
import { hashId, open as openWith, seal as sealWith } from "./crypto";

const seal = (v: unknown) => sealWith(v, encryptionKey());
const open = <T,>(s: string) => openWith<T>(s, encryptionKey());

// Everything is sealed with AES-256-GCM before it reaches Redis: access
// tokens, refresh tokens, PKCE verifiers and hosted URLs (which carry a
// `_token`). Keys are hashes, never raw session ids or OAuth states.

let client: Redis | null = null;
function redis(): Redis {
  if (client) return client;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Redis is not configured");
  client = new Redis({ url, token, automaticDeserialization: false });
  return client;
}

const P = "rob:";
const DAY = 86400;

async function getSealed<T>(key: string): Promise<T | null> {
  const v = await redis().get<string>(key);
  if (!v) return null;
  try {
    return open<T>(v);
  } catch {
    return null;
  }
}

async function setSealed(key: string, value: unknown, ttlSeconds: number) {
  await redis().set(key, seal(value), { ex: ttlSeconds });
}

// ---------- OAuth pending state ----------

export type PendingAuth = { verifier: string; next: string; createdAt: number };

export async function savePendingAuth(state: string, p: PendingAuth) {
  await setSealed(`${P}oauth:${hashId(state)}`, p, 600);
}

export async function takePendingAuth(state: string): Promise<PendingAuth | null> {
  const key = `${P}oauth:${hashId(state)}`;
  const v = await redis().getdel<string>(key);
  if (!v) return null;
  try {
    return open<PendingAuth>(v);
  } catch {
    return null;
  }
}

// ---------- Sessions ----------

export type Session = {
  userId: string;
  login: string;
  displayName: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // ms epoch
  scope: string;
  createdAt: number;
};

const SESSION_TTL = 30 * DAY;

export async function getSession(sid: string): Promise<Session | null> {
  return getSealed<Session>(`${P}sess:${hashId(sid)}`);
}

export async function saveSession(sid: string, s: Session) {
  await setSealed(`${P}sess:${hashId(sid)}`, s, SESSION_TTL);
}

export async function deleteSession(sid: string) {
  await redis().del(`${P}sess:${hashId(sid)}`);
}

// One refresh at a time per session: boat ends the connection when two
// workers refresh the same token in parallel.
export async function acquireRefreshLock(sid: string): Promise<boolean> {
  const r = await redis().set(`${P}lock:${hashId(sid)}`, "1", { nx: true, px: 15000 });
  return r === "OK";
}

export async function releaseRefreshLock(sid: string) {
  await redis().del(`${P}lock:${hashId(sid)}`);
}

// ---------- Launches ----------

export type Launch = {
  id: string;
  userId: string;
  owner: string;
  name: string;
  ref: string | null;
  size: string;
  sandboxId: string;
  createdAt: number;
  started?: boolean;
  port?: number;
  url?: string;
  deleted?: boolean;
};

const LAUNCH_TTL = 14 * DAY;

export async function getLaunch(id: string): Promise<Launch | null> {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(id)) return null;
  return getSealed<Launch>(`${P}launch:${id}`);
}

export async function saveLaunch(l: Launch) {
  await setSealed(`${P}launch:${l.id}`, l, LAUNCH_TTL);
}

export async function acquireLock(name: string, ttlMs: number): Promise<boolean> {
  const r = await redis().set(`${P}lock:${name}`, "1", { nx: true, px: ttlMs });
  return r === "OK";
}

export async function releaseLock(name: string) {
  await redis().del(`${P}lock:${name}`);
}

// Small public counter for the landing page. No personal data.
export async function countLaunch() {
  try {
    await redis().incr(`${P}stats:launches`);
  } catch {
    /* best effort */
  }
}

export async function launchCount(): Promise<number | null> {
  try {
    const v = await redis().get<string>(`${P}stats:launches`);
    return v ? Number(v) : 0;
  } catch {
    return null;
  }
}
