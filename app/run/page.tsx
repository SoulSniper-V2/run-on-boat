import type { Metadata } from "next";

import { isConfigured } from "@/lib/config";
import { parseRepo, repoSlug, runPath } from "@/lib/repo";
import { currentSession } from "@/lib/session";
import RunView from "./RunView";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ repo?: string; ref?: string; auth_error?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const repo = parseRepo(sp.repo, sp.ref);
  return { title: repo ? `Run ${repoSlug(repo)}` : "Run a repo" };
}

const AUTH_ERRORS: Record<string, string> = {
  cancelled: "Sign in was cancelled.",
  denied: "boat did not grant access.",
  state_mismatch: "The sign in link expired or was opened in another browser. Try again.",
  expired: "The sign in took too long. Try again.",
  exchange_failed: "boat refused the sign in code. Try again.",
  profile_failed: "Could not read your boat profile. Try again.",
  no_code: "boat sent no sign in code. Try again.",
};

export default async function RunPage({ searchParams }: Props) {
  const sp = await searchParams;
  const repo = parseRepo(sp.repo, sp.ref);

  if (!repo) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Which repo?</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          This link needs a public GitHub repository, like <code className="font-mono text-foreground">/run?repo=owner/name</code>.
        </p>
        <a className="mt-6 inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-secondary" href="/#button">
          Make a button
        </a>
      </section>
    );
  }

  const cur = await currentSession();
  return (
    <RunView
      owner={repo.owner}
      name={repo.name}
      gitRef={repo.ref}
      configured={isConfigured()}
      login={cur?.session.login ?? null}
      next={runPath(repo)}
      authError={sp.auth_error ? AUTH_ERRORS[sp.auth_error] || "Sign in failed. Try again." : null}
    />
  );
}
