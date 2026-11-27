// Parsing and validation for the `repo` and `ref` query parameters. Both end
// up in a shell script, so only a strict character set is accepted.

export type RepoSpec = { owner: string; name: string; ref: string | null };

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const REF = /^[A-Za-z0-9][A-Za-z0-9._\/-]{0,199}$/;

export function parseRepo(input: string | null | undefined, refInput?: string | null): RepoSpec | null {
  if (!input) return null;
  let s = input.trim();
  s = s.replace(/^https?:\/\//i, "").replace(/^(www\.)?github\.com\//i, "");
  s = s.replace(/\.git$/i, "").replace(/\/+$/, "");

  // Accept owner/name/tree/<ref> pasted from the GitHub UI.
  let ref: string | null = refInput?.trim() || null;
  const tree = s.match(/^([^/]+)\/([^/]+)\/tree\/(.+)$/);
  if (tree) {
    s = `${tree[1]}/${tree[2]}`;
    ref = ref ?? tree[3];
  }

  const parts = s.split("/");
  if (parts.length !== 2) return null;
  const [owner, name] = parts;
  if (!OWNER.test(owner) || !NAME.test(name)) return null;
  if (name === "." || name === ".." || name.includes("..")) return null;
  if (ref !== null && (!REF.test(ref) || ref.includes("..") || ref.endsWith(".lock"))) return null;
  return { owner, name, ref };
}

export function repoSlug(r: RepoSpec): string {
  return `${r.owner}/${r.name}`;
}

export function runPath(r: RepoSpec): string {
  const q = new URLSearchParams({ repo: repoSlug(r) });
  if (r.ref) q.set("ref", r.ref);
  return `/run?${q.toString()}`;
}
