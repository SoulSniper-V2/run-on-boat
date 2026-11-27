import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRepo, runPath } from "../lib/repo.ts";

test("accepts owner/name and GitHub URLs", () => {
  assert.deepEqual(parseRepo("vercel/next.js"), { owner: "vercel", name: "next.js", ref: null });
  assert.deepEqual(parseRepo("https://github.com/vercel/next.js.git"), { owner: "vercel", name: "next.js", ref: null });
  assert.deepEqual(parseRepo("github.com/a-b/c_d/tree/feat/x"), { owner: "a-b", name: "c_d", ref: "feat/x" });
  assert.deepEqual(parseRepo("a/b", "v1.2.0"), { owner: "a", name: "b", ref: "v1.2.0" });
});

test("rejects anything that could reach the shell", () => {
  for (const bad of ["", "a", "a/b/c", "a/b;rm", "a/$(x)", "-a/b", "a/..", "a/b c", "a/`x`", "a/'b'"]) {
    assert.equal(parseRepo(bad), null, bad);
  }
  for (const ref of ["-x", "a..b", "a;b", "$(x)", "x.lock", "a b"]) {
    assert.equal(parseRepo("a/b", ref), null, ref);
  }
});

test("builds the run path", () => {
  assert.equal(runPath({ owner: "a", name: "b", ref: null }), "/run?repo=a%2Fb");
  assert.equal(runPath({ owner: "a", name: "b", ref: "main" }), "/run?repo=a%2Fb&ref=main");
});
