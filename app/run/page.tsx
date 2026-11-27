import type { Metadata } from "next";
import { isConfigured } from "@/lib/config";
import { parseRepo, repoSlug, runPath } from "@/lib/repo";
import { currentSession } from "@/lib/session";
import LaunchForm from "./LaunchForm";
import RepoInfo from "./RepoInfo";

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
      <section className="panel" style={{ marginTop: 40 }}>
        <h2>Which repo?</h2>
        <p className="muted">
          This link needs a public GitHub repository, like <code>/run?repo=owner/name</code>.
        </p>
        <a className="btn secondary" href="/#badge">Make a button</a>
      </section>
    );
  }

  const cur = await currentSession();
  const next = runPath(repo);
  const authError = sp.auth_error ? AUTH_ERRORS[sp.auth_error] || "Sign in failed. Try again." : null;

  return (
    <div style={{ marginTop: 32, maxWidth: 680, marginInline: "auto" }}>
      <section className="panel">
        <RepoInfo owner={repo.owner} name={repo.name} gitRef={repo.ref} />
      </section>

      <section className="panel">
        {authError && <div className="notice error" style={{ marginBottom: 14 }}>{authError}</div>}
        {!isConfigured() ? (
          <div className="notice">
            This deployment is not connected to boat yet (the OAuth app keys are missing). Check back soon.
          </div>
        ) : cur ? (
          <LaunchForm repo={repoSlug(repo)} gitRef={repo.ref} login={cur.session.login} />
        ) : (
          <>
            <h2>Run it in your own boat sandbox</h2>
            <p className="muted small" style={{ marginTop: 0 }}>
              Sign in with boat. The sandbox runs on your boat account: a small one costs about $0.018 an hour and
              stops by itself after 1 hour.
            </p>
            <a className="btn big" href={`/auth/login?next=${encodeURIComponent(next)}`}>
              Sign in with boat
            </a>
            <p className="muted small">
              No boat account? <a href="https://boat.dev">Make one at boat.dev</a>, then come back.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
