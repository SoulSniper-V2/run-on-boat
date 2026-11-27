import type { NextRequest } from "next/server";
import { BoatError, accessTokenFor, exec, execDetached, getSandbox, hostPort } from "@/lib/boat";
import { errorResponse, json } from "@/lib/api-helpers";
import { parseStatusOutput, startCommand, statusCommand } from "@/lib/runner";
import { currentSessionId } from "@/lib/session";
import { acquireLock, getLaunch, releaseLock, saveLaunch } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const READY = new Set(["ready", "idle", "running"]);
const STARTING = new Set(["init", "provisioning", "provisioned", "cloning"]);

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sid = await currentSessionId();
  if (!sid) return json({ error: "not_signed_in", message: "Sign in with boat to continue." }, 401);

  try {
    const { token, session } = await accessTokenFor(sid);
    const launch = await getLaunch(id);
    if (!launch || launch.userId !== session.userId) {
      return json({ error: "not_found", message: "No such launch on this boat account." }, 404);
    }
    const base = {
      repo: `${launch.owner}/${launch.name}`,
      ref: launch.ref,
      sandboxId: launch.sandboxId,
      size: launch.size,
      createdAt: launch.createdAt,
    };
    if (launch.deleted) return json({ ...base, phase: "deleted", message: "Sandbox deleted." });

    let sandbox;
    try {
      sandbox = await getSandbox(token, launch.sandboxId);
    } catch (e) {
      if (e instanceof BoatError && e.status === 404) {
        return json({ ...base, phase: "deleted", message: "The sandbox no longer exists." });
      }
      throw e;
    }
    const sb = { sandboxState: sandbox.state, archiveAfter: sandbox.archiveAfter ?? null };

    if (sandbox.state === "archived" || sandbox.state === "archiving") {
      return json({ ...base, ...sb, phase: "stopped", message: "The sandbox stopped (auto-stop after 1 hour, or stopped from boat).", url: launch.url ?? null });
    }
    if (sandbox.state === "error" || sandbox.state === "cancelled") {
      return json({ ...base, ...sb, phase: "failed", message: `The sandbox could not start (${sandbox.error || sandbox.state}).` });
    }

    if (!launch.started) {
      if (STARTING.has(sandbox.state) || !READY.has(sandbox.state)) {
        return json({ ...base, ...sb, phase: "provisioning", message: "Starting your sandbox" });
      }
      if (await acquireLock(`start:${launch.id}`, 120_000)) {
        try {
          await execDetached(token, launch.sandboxId, startCommand({ owner: launch.owner, name: launch.name, ref: launch.ref }));
          launch.started = true;
          await saveLaunch(launch);
        } catch (e) {
          await releaseLock(`start:${launch.id}`);
          if (e instanceof BoatError && (e.code === "sandbox_starting" || e.code === "boat_starting" || e.status === 409 || e.status === 502)) {
            return json({ ...base, ...sb, phase: "provisioning", message: "Waiting for the sandbox" });
          }
          throw e;
        }
      }
      return json({ ...base, ...sb, phase: "cloning", message: "Starting the launcher" });
    }

    const out = await exec(token, launch.sandboxId, statusCommand, 20);
    const { status, log } = parseStatusOutput(out.stdout || "");
    let url = launch.url ?? null;

    if ((status.phase === "ready" || status.phase === "exited") && status.port && (!url || launch.port !== status.port)) {
      if (status.phase === "ready" && (await acquireLock(`host:${launch.id}`, 30_000))) {
        try {
          const hosted = await hostPort(token, launch.sandboxId, status.port, Boolean(status.localOnly));
          url = hosted.url;
          launch.url = url;
          launch.port = status.port;
          await saveLaunch(launch);
        } finally {
          await releaseLock(`host:${launch.id}`);
        }
      }
    }

    const phase = status.phase === "ready" && !url ? "starting" : status.phase || "cloning";
    return json({
      ...base,
      ...sb,
      phase,
      message: status.message || "Starting the launcher",
      kind: status.kind || null,
      start: status.start || null,
      port: status.port ?? null,
      localOnly: Boolean(status.localOnly),
      url: phase === "ready" || phase === "exited" ? url : null,
      log,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
