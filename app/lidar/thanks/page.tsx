import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock3, ArrowRight } from "lucide-react";
import { stripe } from "@/lib/stripe";
import { isPaidLidarSession, LIDAR_CAMPAIGN, getLidarTier } from "@/lib/lidar-campaign";
import styles from "./thanks.module.css";
export const metadata: Metadata = { title: "LiDAR contribution status", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Thanks({ searchParams }: { searchParams: Promise<{ session_id?: string | string[] }> }) {
  const params = await searchParams;
  const id = typeof params.session_id === "string" ? params.session_id : "";
  let paid = false;
  let test = false;
  let amount = "";
  let tier = "";
  let pending = false;
  try {
    if (/^cs_[a-zA-Z0-9_]+$/.test(id)) {
      const session = await stripe().checkout.sessions.retrieve(id);
      paid = isPaidLidarSession(session);
      pending = !paid && session.metadata?.campaign === LIDAR_CAMPAIGN && session.status === "complete";
      if (paid) { test = !session.livemode; amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(session.amount_total! / 100); tier = getLidarTier(session.metadata?.tier_id)!.name; }
    }
  } catch { /* Never claim a payment succeeded when Stripe cannot verify it. */ }
  return <div className={styles.page}><Link href="/lidar" className={styles.brand}>doobie <span>/ spatial</span></Link><section>{paid ? <CheckCircle2 size={44} /> : <Clock3 size={44} />}<p className={styles.eyebrow}>{test ? "STRIPE TEST MODE · NO REAL PAYMENT" : "BROOKLYN LIDAR MAPPING"}</p><h1>{paid ? test ? "Test contribution confirmed." : "You’re helping build the maps." : pending ? "Your payment is processing." : "We couldn’t confirm a payment."}</h1><p>{paid ? `${amount} · ${tier}. ${test ? "This was a test transaction and no real money was collected." : "Stripe confirmed your one-time contribution to the drone and LiDAR equipment fund. Thank you for supporting our Brooklyn mapping mission."}` : pending ? "Your checkout is complete, but payment has not been confirmed yet. Check your payment provider before trying again." : "No payment confirmation is available for this link. If you already paid, check your Stripe receipt or contact hello@doobie.me before making another contribution."}</p>{paid && <p className={styles.note}>Your contribution supports a commercial mapping project. It does not purchase equity, a data license, or a guaranteed survey delivery. Contact hello@doobie.me for contribution questions.</p>}<div><Link href="/lidar/map">Explore the city map <ArrowRight size={16} /></Link><Link href="/lidar">Back to the mission</Link></div></section></div>;
}
