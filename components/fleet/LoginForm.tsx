"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LockKeyhole, Plane, Radio, ShieldCheck } from "lucide-react";
import styles from "./Fleet.module.css";

export default function LoginForm({ mode }: { mode: "login" | "setup" | "invite" }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const endpoint = mode === "invite" ? "accept-invite" : mode;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    try {
      const res = await fetch(`/api/fleet/${endpoint}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, token }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not sign in.");
      window.location.replace("/dashboard");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not connect. Try again."); }
    finally { setBusy(false); }
  }
  return (
    <div className={styles.loginPage}>
      <div className={styles.loginStory}>
        <Link href="/" className={styles.wordmark}><Plane size={27} /> doobie<span>flight operations</span></Link>
        <div><p className={styles.eyebrow}>YOUR FLEET. ONE FLIGHT DECK.</p><h1>A clear view.<br />From anywhere.</h1><p className={styles.storyText}>Connect your aircraft, follow live telemetry, and keep every command in view.</p>
          <div className={styles.routeGraphic} aria-hidden="true"><span>FLIGHT CONTROLLER</span><i /><Radio size={32} /><i /><span>YOUR FLIGHT DECK</span></div>
        </div>
        <div className={styles.firmwareStrip}><span>BETAFLIGHT</span><span>ARDUPILOT</span><span>PX4</span><span>ONBOARD INTERNET</span></div>
      </div>
      <div className={styles.loginPanel}><form onSubmit={submit} className={styles.loginForm}>
        <span className={styles.iconTile}><LockKeyhole size={23} /></span>
        <p className={styles.eyebrow}>{mode === "setup" ? "FIRST-TIME SETUP" : mode === "invite" ? "YOU’RE INVITED" : "WELCOME BACK"}</p>
        <h2>{mode === "setup" ? "Create your administrator" : mode === "invite" ? "Join the flight deck" : "Sign in to your fleet"}</h2>
        <p className={styles.muted}>{mode === "setup" ? "Use the setup token from your server configuration to create the first account." : mode === "invite" ? "Choose your name and password. Your invitation determines your account access." : "Use the account provided by your fleet administrator."}</p>
        {mode !== "login" && <label>Full name<input name="name" autoComplete="name" maxLength={80} required /></label>}
        {mode !== "invite" && <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>}
        <label>Password<input name="password" type="password" minLength={mode === "login" ? 1 : 12} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} required />{mode !== "login" && <small>At least 12 characters.</small>}</label>
        {mode === "setup" && <label>Server setup token<input name="setupToken" type="password" autoComplete="off" required /></label>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} disabled={busy}>{busy ? "Connecting…" : mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={17} /></button>
        <p className={styles.loginNote}><ShieldCheck size={17} /> Your account only accesses its assigned aircraft.</p>
        {mode === "invite" && <Link href="/login" className={styles.textLink}>Already have an account? Sign in</Link>}
      </form></div>
    </div>
  );
}
