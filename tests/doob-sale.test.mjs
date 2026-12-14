import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { doobBundles, doobCheckoutParams, decodeBase58, getDoobBundle, isPaidDoobSession, isSolanaWallet, DOOB_CAMPAIGN } from "../lib/doob-sale.ts";
import { readDoobOrder, recordDoobOrder, updateDoobDelivery } from "../lib/doob-orders.ts";

const MINT = "BYbfgn491deiSTApQnXmV4DpkiDHUXJYYoc11U6fB1By";
const BUYER = "So11111111111111111111111111111111111111112";

test("wallet validation accepts real Solana addresses and rejects look-alikes", () => {
  assert.equal(isSolanaWallet(MINT), true);
  assert.equal(isSolanaWallet(BUYER), true);
  assert.equal(isSolanaWallet("B79Cd45nHcwcfbLM8AVyAbUUB75fLxxBiWQyZrtb2qbu"), true);
  for (const bad of ["", "abc", MINT + "0", "I" + MINT.slice(1), "__proto__"]) {
    assert.equal(isSolanaWallet(bad), false, bad);
  }
  assert.deepEqual(decodeBase58("11"), Uint8Array.from([0, 0]));
});

test("DOOB checkout fixes amounts, campaign identity, wallet metadata and redirects on the server", () => {
  for (const bundle of doobBundles) {
    const params = doobCheckoutParams(bundle, BUYER, "https://www.doobie.me");
    assert.equal(params.line_items[0].price_data.unit_amount, bundle.usd * 100);
    assert.equal(params.metadata.campaign, DOOB_CAMPAIGN);
    assert.equal(params.metadata.tokens, String(bundle.tokens));
    assert.equal(params.metadata.wallet, BUYER);
    assert.equal(params.payment_intent_data.metadata.campaign, DOOB_CAMPAIGN);
    assert.equal(params.success_url, "https://www.doobie.me/doob/buy/thanks?session_id={CHECKOUT_SESSION_ID}");
    assert.equal(params.cancel_url, "https://www.doobie.me/doob/buy?canceled=1");
  }
  for (const id of [undefined, null, {}, "doob_2m", "__proto__", 50]) assert.equal(getDoobBundle(id), undefined);
});

test("DOOB delivery only accepts paid, correctly-priced, well-formed sessions", () => {
  const bundle = doobBundles[0];
  const paid = { payment_status: "paid", currency: "usd", amount_total: bundle.usd * 100, metadata: { campaign: DOOB_CAMPAIGN, bundle_id: bundle.id, tokens: String(bundle.tokens), wallet: BUYER } };
  assert.equal(isPaidDoobSession(paid), true);
  for (const change of [{ payment_status: "unpaid" }, { currency: "eur" }, { amount_total: 1 }, { metadata: { ...paid.metadata, tokens: "999" } }, { metadata: { ...paid.metadata, wallet: "not-a-wallet" } }, { metadata: { ...paid.metadata, campaign: "doobie_founding_backers" } }, { metadata: null }]) {
    assert.equal(isPaidDoobSession({ ...paid, ...change }), false);
  }
});

test("DOOB order receipts are idempotent, round-trip and track delivery state", async () => {
  const previous = process.cwd();
  const temporary = await mkdtemp(path.join(tmpdir(), "doobie-doob-"));
  try {
    process.chdir(temporary);
    const bundle = doobBundles[1];
    const order = { sessionId: "cs_test_doob1", bundleId: bundle.id, tokens: String(bundle.tokens), amountCents: bundle.usd * 100, currency: "usd", email: "buyer@example.com", wallet: BUYER, receivedAt: new Date().toISOString(), delivery: { state: "pending" } };
    assert.equal(await recordDoobOrder(order), true);
    assert.equal(await recordDoobOrder(order), false);
    const concurrent = { ...order, sessionId: "cs_test_doob_concurrent" };
    const results = await Promise.all(Array.from({ length: 8 }, () => recordDoobOrder(concurrent)));
    assert.equal(results.filter(Boolean).length, 1);
    const stored = JSON.parse(await readFile(path.join(temporary, ".leads", "doob-sales", `${concurrent.sessionId}.json`), "utf8"));
    assert.equal(stored.tokens, String(bundle.tokens));
    assert.equal(stored.delivery.state, "pending");
    await updateDoobDelivery(concurrent.sessionId, { state: "sent", signature: "sig", at: new Date().toISOString() });
    const sent = await readDoobOrder(concurrent.sessionId);
    assert.equal(sent.delivery.state, "sent");
    assert.equal(sent.delivery.signature, "sig");
    assert.equal(sent.wallet, BUYER);
    await assert.rejects(() => updateDoobDelivery("cs_test_unknown", { state: "sent" }));
    assert.equal(await readDoobOrder("../../receipt"), null);
    await assert.rejects(() => recordDoobOrder({ ...order, sessionId: "../../receipt" }));
  } finally {
    process.chdir(previous);
    await rm(temporary, { recursive: true, force: true });
  }
});
