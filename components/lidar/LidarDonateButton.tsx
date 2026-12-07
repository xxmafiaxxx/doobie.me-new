"use client";
import { useState } from "react";
import { Loader2, LockKeyhole } from "lucide-react";
import styles from "./donate.module.css";
export default function LidarDonateButton({ tierId, amount }: { tierId: string; amount: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function donate() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/lidar/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tierId }) });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Could not open secure checkout. Please try again.");
      const url = new URL(data.url);
      if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com") throw new Error("Checkout returned an invalid destination. Please try again.");
      window.location.assign(url.href);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not open checkout. Please try again."); setBusy(false); }
  }
  return <div className={styles.wrap}><button type="button" className={styles.button} disabled={busy} onClick={donate}>{busy ? <Loader2 size={16} className={styles.spinner} /> : <LockKeyhole size={16} />}{busy ? "Opening Stripe…" : `Contribute $${amount.toLocaleString("en-US")}`}</button>{error && <p className={styles.error} role="alert">{error}</p>}<small>One-time payment · Stripe secure checkout</small></div>;
}
