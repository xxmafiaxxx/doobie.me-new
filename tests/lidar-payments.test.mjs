import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { lidarCheckoutParams, lidarTiers, LIDAR_CAMPAIGN, isPaidLidarSession } from "../lib/lidar-campaign.ts";
import { recordLidarPayment } from "../lib/lidar-payments.ts";
test("LiDAR checkout fixes amounts, campaign identity and redirects on the server", () => {
  for (const tier of lidarTiers) {
    const params = lidarCheckoutParams(tier.id, "https://doobie.me");
    assert.equal(params.line_items[0].price_data.unit_amount, tier.amount * 100);
    assert.equal(params.metadata.campaign, LIDAR_CAMPAIGN);
    assert.equal(params.payment_intent_data.metadata.campaign, LIDAR_CAMPAIGN);
    assert.equal(params.success_url, "https://doobie.me/lidar/thanks?session_id={CHECKOUT_SESSION_ID}");
    assert.equal(params.cancel_url, "https://doobie.me/lidar?canceled=1#back");
  }
  for (const id of [undefined, null, {}, "ground_supporter", "__proto__", 50]) assert.equal(lidarCheckoutParams(id, "https://doobie.me"), null);
});
test("LiDAR confirmation rejects unpaid, unrelated, mismatched or unknown contributions", () => {
  const paid = { payment_status: "paid", currency: "usd", amount_total: 5000, metadata: { campaign: LIDAR_CAMPAIGN, tier_id: "lidar_community" } };
  assert.equal(isPaidLidarSession(paid), true);
  for (const change of [{ payment_status: "unpaid" }, { currency: "eur" }, { amount_total: 1 }, { metadata: { campaign: "doobie_founding_backers", tier_id: "lidar_community" } }, { metadata: null }]) assert.equal(isPaidLidarSession({ ...paid, ...change }), false);
});
test("LiDAR webhook receipts are idempotent and reject unsafe identifiers", async () => {
  const previous = process.cwd();
  const temporary = await mkdtemp(path.join(tmpdir(), "doobie-lidar-"));
  try {
    process.chdir(temporary);
    const receipt = { sessionId: "cs_test_lidar1", tierId: "lidar_community", amountCents: 5000, currency: "usd", email: "backer@example.com", receivedAt: new Date().toISOString() };
    assert.equal(await recordLidarPayment(receipt), true);
    assert.equal(await recordLidarPayment(receipt), false);
    const concurrent = { ...receipt, sessionId: "cs_test_lidar_concurrent" };
    const results = await Promise.all(Array.from({ length: 8 }, () => recordLidarPayment(concurrent)));
    assert.equal(results.filter(Boolean).length, 1);
    assert.deepEqual(JSON.parse(await readFile(path.join(temporary, ".leads", "lidar-payments", `${concurrent.sessionId}.json`), "utf8")), concurrent);
    assert.equal((await readdir(path.join(temporary, ".leads", "lidar-payments"))).some(name => name.endsWith(".tmp")), false);
    await assert.rejects(() => recordLidarPayment({ ...receipt, sessionId: "../../receipt" }));
  } finally { process.chdir(previous); await rm(temporary, { recursive: true, force: true }); }
});
