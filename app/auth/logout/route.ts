import { NextResponse } from "next/server";
import { appUrl } from "@/lib/config";
import { revoke } from "@/lib/boat";
import { SESSION_COOKIE, currentSession, sameOrigin, sessionCookieOptions } from "@/lib/session";
import { deleteSession } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!(await sameOrigin())) return new NextResponse("Forbidden", { status: 403 });
  const cur = await currentSession();
  if (cur) {
    await revoke(cur.session.refreshToken);
    await deleteSession(cur.sid);
  }
  const res = NextResponse.redirect(new URL("/", appUrl()), 303);
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return res;
}
