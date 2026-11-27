import { NextResponse, type NextRequest } from "next/server";
import { BOAT_AUTHORIZE_URL, BOAT_SCOPES, appUrl, boatClient, isConfigured, redirectUri } from "@/lib/config";
import { pkcePair, randomId } from "@/lib/crypto";
import { STATE_COOKIE, safeNext, sessionCookieOptions } from "@/lib/session";
import { savePendingAuth } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!isConfigured()) {
    return NextResponse.redirect(new URL(`/setup?next=${encodeURIComponent(next)}`, appUrl()));
  }
  const state = randomId(24);
  const { verifier, challenge } = pkcePair();
  await savePendingAuth(state, { verifier, next, createdAt: Date.now() });

  const url = new URL(BOAT_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", boatClient().id);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("scope", BOAT_SCOPES.join(" "));
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");

  const res = NextResponse.redirect(url.toString());
  // Binds the OAuth state to this browser (login CSRF protection).
  res.cookies.set(STATE_COOKIE, state, sessionCookieOptions(600));
  res.headers.set("cache-control", "no-store");
  return res;
}
