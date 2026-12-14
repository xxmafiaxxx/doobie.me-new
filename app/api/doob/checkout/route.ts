import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { doobCheckoutParams, getDoobBundle, isDoobSalesOpen, isSolanaWallet } from "@/lib/doob-sale";
import { site } from "@/lib/site";

export const runtime = "nodejs";

/** POST /api/doob/checkout — body: { bundleId, wallet }. Returns { url } for Stripe Checkout. */
export async function POST(request: Request) {
  if (!isDoobSalesOpen()) {
    return NextResponse.json({ error: "DOOB sales are not open right now." }, { status: 503 });
  }
  let body;
  try {
    body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const bundle = getDoobBundle(body.bundleId);
  if (!bundle) return NextResponse.json({ error: "Choose a DOOB bundle." }, { status: 400 });
  const wallet = typeof body.wallet === "string" ? body.wallet.trim() : "";
  if (!isSolanaWallet(wallet)) {
    return NextResponse.json({ error: "That Solana wallet address is not valid. Copy it again from your wallet app." }, { status: 400 });
  }
  try {
    const session = await stripe().checkout.sessions.create(doobCheckoutParams(bundle, wallet, process.env.APP_URL || site.url));
    if (!session.url) throw new Error("Missing checkout URL");
    return NextResponse.json({ url: session.url });
  } catch (error) {
    // Keep credentials and provider messages out of both logs and the response.
    const diagnostic = error as { type?: string; code?: string; statusCode?: number };
    console.error("[doob-checkout] Stripe checkout unavailable", {
      configured: Boolean(process.env.STRIPE_SECRET_KEY),
      salesOpen: isDoobSalesOpen(),
      type: diagnostic.type ?? "configuration_or_network",
      code: diagnostic.code ?? null,
      status: diagnostic.statusCode ?? null,
    });
    return NextResponse.json({ error: "Secure checkout is unavailable right now. Try again or contact hello@doobie.me." }, { status: 503 });
  }
}
