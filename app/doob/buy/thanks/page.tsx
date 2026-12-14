import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock3, AlertTriangle } from "lucide-react";
import { stripe } from "@/lib/stripe";
import { DOOB_CAMPAIGN } from "@/lib/doob-sale";
import { readDoobOrder } from "@/lib/doob-orders";
import styles from "../buy.module.css";

export const metadata: Metadata = { title: "DOOB order status", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DoobBuyThanks({ searchParams }: { searchParams: Promise<{ session_id?: string | string[] }> }) {
  const params = await searchParams;
  const id = typeof params.session_id === "string" ? params.session_id : "";

  let order = null;
  let testMode = false;
  let processing = false;
  try {
    if (/^cs_[a-zA-Z0-9_]+$/.test(id)) {
      order = await readDoobOrder(id);
      // Stripe's own view decides "paid"; the receipt decides delivery state.
      const session = await stripe().checkout.sessions.retrieve(id);
      testMode = !session.livemode && session.metadata?.campaign === DOOB_CAMPAIGN;
      processing = !order && session.metadata?.campaign === DOOB_CAMPAIGN && session.status === "complete";
    }
  } catch {
    /* Never claim a payment or a delivery happened when it cannot be verified. */
  }

  const delivery = order?.delivery;
  const delivered = delivery?.state === "sent";
  const failed = delivery?.state === "failed";
  const pending = !order || delivery?.state === "pending" || processing;
  const amount = order ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(order.amountCents / 100) : "";

  return (
    <div className={styles.status}>
      {delivered ? <CheckCircle2 size={44} /> : failed ? <AlertTriangle size={44} /> : <Clock3 size={44} />}
      <p className={styles.eyebrow}>{testMode ? "STRIPE TEST MODE · NO REAL PAYMENT" : "DOOB ORDER STATUS"}</p>
      <h1>
        {delivered
          ? "Your DOOB is in your wallet."
          : failed
            ? "Payment received. Delivery hit a snag."
            : pending
              ? "Payment confirmed — delivering your DOOB."
              : "We couldn’t find this order."}
      </h1>
      {delivered && (
        <>
          <p>
            {amount} · {(Number(order!.tokens) / 1_000_000).toLocaleString("en-US")}M DOOB sent to{" "}
            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 }}>{order!.wallet}</span>.{testMode ? " (This was a test — no real tokens move in test mode.)" : ""}
          </p>
          <p>
            Verify the transfer on Solscan:{" "}
            <a href={`https://solscan.io/tx/${delivery!.signature}`} target="_blank" rel="noopener noreferrer">
              {delivery!.signature}
            </a>
          </p>
          <p>Give your wallet a minute to display the DOOB slot. Solscan is the fastest way to confirm it landed.</p>
        </>
      )}
      {failed && (
        <p>
          Your payment of {amount || "the order amount"} went through, but the automatic token transfer failed. Do not
          reorder — email hello@doobie.me with this code and we will send your DOOB manually:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 }}>{id}</span>
        </p>
      )}
      {pending && (
        <p>
          Your payment is confirmed and the token transfer is on its way. Refresh this page in a minute. If nothing has
          arrived after an hour, email hello@doobie.me with this code:{" "}
          <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 }}>{id || "(no session)"}</span>
        </p>
      )}
      {!delivered && !failed && !pending && (
        <p>
          No payment confirmation is available for this link. If you already paid, check your Stripe receipt or contact
          hello@doobie.me before making another purchase.
        </p>
      )}
      <div className={styles.links}>
        <Link href="/doob/buy">Back to the buy page</Link>
        <Link href="/doob">About $DOOB</Link>
      </div>
    </div>
  );
}
