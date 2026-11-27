import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { open, pkcePair, seal } from "../lib/crypto.ts";
import { createHash } from "node:crypto";

test("seal and open round-trip, and tampering fails", () => {
  const key = randomBytes(32);
  const sealed = seal({ refreshToken: "boatrt_x" }, key);
  assert.ok(!sealed.includes("boatrt_x"));
  assert.deepEqual(open(sealed, key), { refreshToken: "boatrt_x" });
  const buf = Buffer.from(sealed, "base64url");
  buf[buf.length - 1] ^= 1;
  assert.throws(() => open(buf.toString("base64url"), key));
  assert.throws(() => open(sealed, randomBytes(32)));
});

test("PKCE challenge is the S256 of the verifier", () => {
  const { verifier, challenge } = pkcePair();
  assert.ok(verifier.length >= 43 && verifier.length <= 128);
  assert.equal(challenge, createHash("sha256").update(verifier).digest("base64url"));
});
