/**
 * DOOB card sales — shared configuration, validation and Stripe params.
 * Pure module (no Node built-ins) so client code can import the validators.
 * Amounts and destinations are server controlled, never supplied by the browser.
 */

export const DOOB_MINT = "BYbfgn491deiSTApQnXmV4DpkiDHUXJYYoc11U6fB1By";
export const DOOB_CAMPAIGN = "doob_sale";
export const DOOB_DECIMALS = 9;

// EDIT BEFORE LAUNCH — pricing lives here and nowhere else. `tokens` is whole
// DOOB; `usd` is dollars. The mint address is also shown to buyers for manual
// verification, so it must always match the on-chain metadata.
export const doobBundles = [
  { id: "doob_1m", tokens: 1_000_000, usd: 25, name: "Starter", blurb: "1,000,000 DOOB delivered to your Solana wallet." },
  { id: "doob_5m", tokens: 5_000_000, usd: 100, name: "Builder", blurb: "5,000,000 DOOB delivered to your Solana wallet." },
  { id: "doob_25m", tokens: 25_000_000, usd: 400, name: "Holder", blurb: "25,000,000 DOOB delivered to your Solana wallet." },
] as const;

export type DoobBundle = (typeof doobBundles)[number];

export function getDoobBundle(id: unknown): DoobBundle | undefined {
  return typeof id === "string" ? doobBundles.find((bundle) => bundle.id === id) : undefined;
}

/** Checkout stays closed unless the operator explicitly opens it. */
export function isDoobSalesOpen(): boolean {
  return process.env.DOOB_SALES_OPEN === "1";
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Decode a base58 string to bytes, or null when it contains a foreign character. */
export function decodeBase58(input: string): Uint8Array | null {
  if (!input || input.length > 50) return null;
  let n = 0n;
  for (const character of input) {
    const index = BASE58.indexOf(character);
    if (index < 0) return null;
    n = n * 58n + BigInt(index);
  }
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  for (const character of input) {
    if (character !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

/** A Solana address is exactly 32 bytes of base58. */
export function isSolanaWallet(address: string): boolean {
  return decodeBase58(address)?.length === 32;
}

export function doobCheckoutParams(bundle: DoobBundle, wallet: string, origin: string) {
  const base = new URL(origin).origin;
  const metadata = { campaign: DOOB_CAMPAIGN, bundle_id: bundle.id, tokens: String(bundle.tokens), wallet };
  const millions = (bundle.tokens / 1_000_000).toLocaleString("en-US");
  return {
    mode: "payment" as const,
    payment_method_types: ["card" as const],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: bundle.usd * 100,
          product_data: {
            name: `Doobie Coin ($DOOB) — ${millions}M bundle`,
            description: `${bundle.tokens.toLocaleString("en-US")} DOOB delivered on Solana to the wallet you provide. Digital token: no equity, dividends, buyback or guaranteed value is included.`,
          },
        },
      },
    ],
    submit_type: "pay" as const,
    billing_address_collection: "auto" as const,
    success_url: `${base}/doob/buy/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/doob/buy?canceled=1`,
    metadata,
    payment_intent_data: { metadata },
    custom_text: {
      submit: {
        message: "Digital token sale. DOOB is delivered to the Solana wallet address you enter after payment confirmation. Always verify the mint address shown on our site — a matching name or logo alone does not identify a token.",
      },
    },
  };
}

/** Webhook-side truth check: only paid, correctly-priced, well-formed DOOB orders deliver. */
export function isPaidDoobSession(session: {
  payment_status: string;
  currency: string | null;
  amount_total: number | null;
  metadata: Record<string, string> | null;
}): boolean {
  const bundle = getDoobBundle(session.metadata?.bundle_id);
  return (
    session.payment_status === "paid" &&
    session.metadata?.campaign === DOOB_CAMPAIGN &&
    session.currency === "usd" &&
    !!bundle &&
    session.amount_total === bundle.usd * 100 &&
    typeof session.metadata?.tokens === "string" &&
    session.metadata.tokens === String(bundle.tokens) &&
    typeof session.metadata?.wallet === "string" &&
    isSolanaWallet(session.metadata.wallet)
  );
}
