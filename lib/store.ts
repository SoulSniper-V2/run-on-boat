import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { encryptionKey } from "./config";
import { hashId, open as openWith, seal as sealWith } from "./crypto";

// A small key/value store on Postgres (Neon). Everything is sealed with
// AES-256-GCM before it is written: access tokens, refresh tokens, PKCE
// verifiers and hosted URLs (which carry a `_token`). Keys are hashes, never
// raw session ids or OAuth states.

const seal = (v: unknown) => sealWith(v, encryptionKey());
const open = <T,>(s: string) => openWith<T>(s, encryptionKey());

let sqlFn: NeonQueryFunction<false, false> | null = null;
let ready: Promise<unknown> | null = null;

async function db() {
  if (!sqlFn) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    sqlFn = neon(url);
  }
  if (!ready) {
    const sql = sqlFn;
    ready = sql`CREATE TABLE IF NOT EXISTS rob_kv (
      k text PRIMARY KEY,
      v text NOT NULL,
      expires_at timestamptz NOT NULL
    )`.catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return sqlFn;
}

async function kvGet(k: string): Promise<string | null> {
  const sql = await db();
  const rows = (await sql`SELECT v FROM rob_kv WHERE k = ${k} AND expires_at > now()`) as { v: string }[];
  return rows[0]?.v ?? null;
}

async function kvSet(k: string, v: string, ttlSeconds: number) {
  const sql = await db();
  await sql`INSERT INTO rob_kv (k, v, expires_at) VALUES (${k}, ${v}, now() + make_interval(secs => ${ttlSeconds}))
    ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, expires_at = EXCLUDED.expires_at`;
  // Occasional cleanup of expired rows.
  if (Math.random() < 0.02) await sql`DELETE FROM rob_kv WHERE expires_at < now()`;
}

async function kvTake(k: string): Promise<string | null> {
  const sql = await db();
  const rows = (await sql`DELETE FROM rob_kv WHERE k = ${k} RETURNING v, expires_at > now() AS live`) as {
    v: string;
    live: boolean;
  }[];
  return rows[0]?.live ? rows[0].v : null;
}

async function kvDel(k: string) {
  const sql = await db();
  await sql`DELETE FROM rob_kv WHERE k = ${k}`;
}

// Set-if-absent with expiry: true when this caller got the lock.
async function kvLock(k: string, ttlMs: number): Promise<boolean> {
  const sql = await db();
  const rows = await sql`INSERT INTO rob_kv (k, v, expires_at) VALUES (${k}, '1', now() + make_interval(secs => ${ttlMs / 1000}))
    ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, expires_at = EXCLUDED.expires_at
    WHERE rob_kv.expires_at <= now()
    RETURNING k`;
  return rows.length === 1;
}

const P = "rob:";
const DAY = 86400;

async function getSealed<T>(key: string): Promise<T | null> {
  const v = await kvGet(key);
  if (!v) return null;
  try {
    return open<T>(v);
  } catch {
    return null;
  }
}

async function setSealed(key: string, value: unknown, ttlSeconds: number) {
  await kvSet(key, seal(value), ttlSeconds);
}

// ---------- OAuth pending state ----------

export type PendingAuth = { verifier: string; next: string; createdAt: number };

export async function savePendingAuth(state: string, p: PendingAuth) {
  await setSealed(`${P}oauth:${hashId(state)}`, p, 600);
}

export async function takePendingAuth(state: string): Promise<PendingAuth | null> {
  const key = `${P}oauth:${hashId(state)}`;
  const v = await kvTake(key);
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
  await kvDel(`${P}sess:${hashId(sid)}`);
}

// One refresh at a time per session: boat ends the connection when two
// workers refresh the same token in parallel.
export async function acquireRefreshLock(sid: string): Promise<boolean> {
  return kvLock(`${P}lock:${hashId(sid)}`, 15000);
}

export async function releaseRefreshLock(sid: string) {
  await kvDel(`${P}lock:${hashId(sid)}`);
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
  return kvLock(`${P}lock:${name}`, ttlMs);
}

export async function releaseLock(name: string) {
  await kvDel(`${P}lock:${name}`);
}

// Small public counter for the landing page. No personal data.
export async function countLaunch() {
  try {
    const sql = await db();
    await sql`INSERT INTO rob_kv (k, v, expires_at) VALUES (${`${P}stats:launches`}, '1', 'infinity')
      ON CONFLICT (k) DO UPDATE SET v = (rob_kv.v::bigint + 1)::text`;
  } catch {
    /* best effort */
  }
}

export async function launchCount(): Promise<number | null> {
  try {
    const v = await kvGet(`${P}stats:launches`);
    return v ? Number(v) : 0;
  } catch {
    return null;
  }
}
