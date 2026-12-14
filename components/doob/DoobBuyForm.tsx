"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CreditCard, ShieldCheck, Wallet } from "lucide-react";
import { isSolanaWallet } from "@/lib/doob-sale";
import styles from "@/app/doob/buy/buy.module.css";

export interface DoobBundleView {
  id: string;
  name: string;
  blurb: string;
  tokensLabel: string;
  usd: number;
}

export default function DoobBuyForm({ bundles, canceled }: { bundles: DoobBundleView[]; canceled: boolean }) {
  const [bundleId, setBundleId] = useState<string>(bundles[0]?.id ?? "");
  const [wallet, setWallet] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const walletOk = useMemo(() => (wallet ? isSolanaWallet(wallet.trim()) : false), [wallet]);
  const ready = bundleId !== "" && walletOk && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/doob/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bundleId, wallet: wallet.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (response.ok && payload.url) {
        window.location.assign(payload.url);
        return;
      }
      setError(payload.error || "Checkout could not start. Try again.");
      setBusy(false);
    } catch {
      setError("Network error — check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-labelledby="form-title">
      <h2 id="form-title">Pick a bundle</h2>
      <div className={styles.bundles} role="radiogroup" aria-label="DOOB bundles">
        {bundles.map((bundle) => (
          <label key={bundle.id} className={`${styles.bundle} ${bundleId === bundle.id ? styles.bundleActive : ""}`}>
            <input
              type="radio"
              name="bundle"
              value={bundle.id}
              checked={bundleId === bundle.id}
              onChange={() => setBundleId(bundle.id)}
            />
            <span className={styles.bundleName}>{bundle.name}</span>
            <span className={styles.bundleTokens}>{bundle.tokensLabel}</span>
            <span className={styles.bundleUsd}>${bundle.usd}</span>
            <span className={styles.bundleBlurb}>{bundle.blurb}</span>
          </label>
        ))}
      </div>

      <h2>Where should the DOOB go?</h2>
      <label className={styles.field}>
        <span>
          <Wallet size={15} /> Your Solana wallet address
        </span>
        <input
          className={`${styles.input} ${wallet && !walletOk ? styles.inputBad : ""}`}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste the address from your wallet app (e.g. Phantom)"
          value={wallet}
          onChange={(event) => setWallet(event.target.value)}
          aria-invalid={wallet !== "" && !walletOk}
        />
        <span className={styles.hint}>
          {wallet === ""
            ? "Double-check it: tokens sent to a wrong address cannot be recovered."
            : walletOk
              ? "Valid Solana address."
              : "That does not look like a Solana address — copy it again from your wallet app."}
        </span>
      </label>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button className={styles.submit} type="submit" disabled={!ready}>
        <CreditCard size={17} />
        {busy ? "Opening Stripe checkout…" : "Continue to card payment"}
      </button>
      <p className={styles.assure}>
        <ShieldCheck size={14} /> Card details go to Stripe&apos;s secure checkout. This site never sees them, and DOOB
        is delivered only after the payment confirms.
      </p>
    </form>
  );
}
