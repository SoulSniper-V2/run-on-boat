import type { NextRequest } from "next/server";
import { accessTokenFor, createSandbox } from "@/lib/boat";
import { errorResponse, json } from "@/lib/api-helpers";
import { randomId } from "@/lib/crypto";
import { parseRepo, repoSlug } from "@/lib/repo";
import { currentSessionId, sameOrigin } from "@/lib/session";
import { countLaunch, saveLaunch } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SIZES = new Set(["small", "default"]);

export async function POST(req: NextRequest) {
  if (!(await sameOrigin())) return json({ error: "forbidden", message: "Cross-site request refused." }, 403);
  const sid = await currentSessionId();
  if (!sid) return json({ error: "not_signed_in", message: "Sign in with boat to continue." }, 401);

  const body = (await req.json().catch(() => ({}))) as { repo?: string; ref?: string; size?: string };
  const repo = parseRepo(body.repo, body.ref);
  if (!repo) return json({ error: "bad_repo", message: "That is not a GitHub repository (owner/name)." }, 400);
  const size = SIZES.has(body.size || "") ? body.size! : "small";

  try {
    const { token, session } = await accessTokenFor(sid);
    const id = randomId(16);
    const sandbox = await createSandbox(
      token,
      {
        type: size,
        name: `Run on boat: ${repoSlug(repo)}`.slice(0, 120),
        ttlSeconds: 3600,
        // The sandbox runs code from a public repo: give it none of the
        // person's secrets, credentials or boat access.
        noEnv: true,
        labels: { app: "run-on-boat", repo: repoSlug(repo).slice(0, 256) },
      },
      `run-on-boat-${id}`,
    );
    await saveLaunch({
      id,
      userId: session.userId,
      owner: repo.owner,
      name: repo.name,
      ref: repo.ref,
      size,
      sandboxId: sandbox.id,
      createdAt: Date.now(),
    });
    await countLaunch();
    return json({ id, sandboxId: sandbox.id });
  } catch (e) {
    return errorResponse(e);
  }
}
