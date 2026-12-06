import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { signSession, verifySession } from "../lib/session.ts";

process.env.AUTH_SECRET = "test-secret-with-at-least-thirty-two-characters";

test("sessions reject unsigned, tampered, expired and wrong-key credentials", () => {
  const token = signSession("Backer@Example.com", 60);
  assert.equal(verifySession(token), "backer@example.com");
  assert.equal(verifySession("backer@example.com"), null);
  assert.equal(verifySession(undefined), null);
  const [, signature] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ email: "victim@example.com", exp: 9999999999 })).toString("base64url");
  assert.equal(verifySession(`${forged}.${signature}`), null);
  assert.equal(verifySession(signSession("backer@example.com", -1)), null);
  const key = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "another-secret-with-at-least-thirty-two-characters";
  assert.equal(verifySession(token), null);
  delete process.env.AUTH_SECRET;
  assert.equal(verifySession(token), null);
  process.env.AUTH_SECRET = key;
});

test("payment receipts prevent duplicate credits and survive module reloads", async () => {
  const original = process.cwd();
  const temporary = await mkdtemp(path.join(tmpdir(), "doobie-test-"));
  try {
    process.chdir(temporary);
    const store = await import("../lib/backers.ts?first");
    assert.equal(await store.creditPayment("backer@example.com", 25, "cs_paid_1"), true);
    assert.equal(await store.creditPayment("backer@example.com", 25, "cs_paid_1"), false);
    const restarted = await import("../lib/backers.ts?restart");
    assert.equal(await restarted.creditPayment("backer@example.com", 25, "cs_paid_1"), false);
    assert.equal(await restarted.creditPayment("backer@example.com", 10, "cs_paid_2"), true);
    assert.equal((await restarted.getBacker("backer@example.com")).shares, 35);
    await assert.rejects(() => restarted.creditPayment("backer@example.com", NaN, "cs_invalid"));
  } finally {
    process.chdir(original);
    await rm(temporary, { recursive: true, force: true });
  }
});
