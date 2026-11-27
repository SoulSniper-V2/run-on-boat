import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/config";
import { exchangeCode, getMe, revoke, sessionFromTokens } from "@/lib/boat";
import { randomId, safeEqual } from "@/lib/crypto";
import { SESSION_COOKIE, STATE_COOKIE, sessionCookieOptions } from "@/lib/session";
import { saveSession, takePendingAuth } from "@/lib/store";

export const dynamic = "force-dynamic";

function back(path: string, error?: string) {
  const url = new URL(path, appUrl());
  if (error) url.searchParams.set("auth_error", error);
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, "", sessionCookieOptions(0));
  res.headers.set("cache-control", "no-store");
  return res;
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const state = p.get("state") || "";
  const cookieState = req.cookies.get(STATE_COOKIE)?.value || "";
  if (!state || !cookieState || !safeEqual(state, cookieState)) return back("/", "state_mismatch");

  const pending = await takePendingAuth(state);
  if (!pending) return back("/", "expired");
  const next = pending.next || "/";

  const error = p.get("error");
  if (error) return back(next, error === "access_denied" ? "cancelled" : "denied");
  const code = p.get("code");
  if (!code) return back(next, "no_code");

  let tokens;
  try {
    tokens = await exchangeCode(code, pending.verifier);
  } catch {
    return back(next, "exchange_failed");
  }
  let me;
  try {
    me = await getMe(tokens.access_token);
  } catch {
    await revoke(tokens.refresh_token);
    return back(next, "profile_failed");
  }

  const sid = randomId(32);
  await saveSession(sid, sessionFromTokens(tokens, me));
  const res = back(next);
  res.cookies.set(SESSION_COOKIE, sid, sessionCookieOptions(30 * 86400));
  return res;
}
