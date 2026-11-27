import type { NextRequest } from "next/server";
import { BoatError, accessTokenFor, deleteSandbox } from "@/lib/boat";
import { errorResponse, json } from "@/lib/api-helpers";
import { currentSessionId, sameOrigin } from "@/lib/session";
import { getLaunch, saveLaunch } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await sameOrigin())) return json({ error: "forbidden", message: "Cross-site request refused." }, 403);
  const { id } = await ctx.params;
  const sid = await currentSessionId();
  if (!sid) return json({ error: "not_signed_in", message: "Sign in with boat to continue." }, 401);
  try {
    const { token, session } = await accessTokenFor(sid);
    const launch = await getLaunch(id);
    if (!launch || launch.userId !== session.userId) return json({ error: "not_found", message: "No such launch." }, 404);
    try {
      await deleteSandbox(token, launch.sandboxId);
    } catch (e) {
      if (!(e instanceof BoatError && e.status === 404)) throw e;
    }
    launch.deleted = true;
    launch.url = undefined;
    await saveLaunch(launch);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
