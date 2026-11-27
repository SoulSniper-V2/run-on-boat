// Server-only configuration. Every value comes from the environment; nothing
// secret is ever sent to the browser.

export const BOAT_ORIGIN = "https://boat.dev";
export const BOAT_API = `${BOAT_ORIGIN}/api/v1`;
export const BOAT_AUTHORIZE_URL = `${BOAT_ORIGIN}/api/boat/oauth2/authorize`;
export const BOAT_TOKEN_URL = `${BOAT_ORIGIN}/api/boat/oauth2/token`;
export const BOAT_REVOKE_URL = `${BOAT_ORIGIN}/api/boat/oauth2/revoke`;
export const BOAT_DASHBOARD_SANDBOXES = `${BOAT_ORIGIN}/dashboard?tab=sandboxes`;
export const BOAT_DASHBOARD_APPS = `${BOAT_ORIGIN}/dashboard?tab=apps`;

// A tiny public repo used by the demo button on the landing page.
export const DEMO_REPO = "SoulSniper-V2/run-on-boat-demo";

// The smallest set of scopes the launch flow needs:
//   account.read        GET /me, to know who signed in
//   sandbox.create      create the sandbox (billed to the person)
//   sandbox.read        poll its state
//   exec                clone, install and start the app inside it
//   host                publish the app's port on an on.boat.dev URL
//   sandbox.delete-own  let the person delete a sandbox this app created
export const BOAT_SCOPES = [
  "account.read",
  "sandbox.create",
  "sandbox.read",
  "exec",
  "host",
  "sandbox.delete-own",
];

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export function appUrl(): string {
  const explicit = process.env.APP_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export function redirectUri(): string {
  return `${appUrl()}/auth/callback`;
}

export function boatClient() {
  return {
    id: required("BOAT_CLIENT_ID"),
    secret: required("BOAT_CLIENT_SECRET"),
  };
}

export function isConfigured(): boolean {
  return Boolean(
    process.env.BOAT_CLIENT_ID &&
      process.env.BOAT_CLIENT_SECRET &&
      process.env.TOKEN_ENCRYPTION_KEY &&
      (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL),
  );
}

export function encryptionKey(): Buffer {
  const raw = required("TOKEN_ENCRYPTION_KEY");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  }
  return key;
}
