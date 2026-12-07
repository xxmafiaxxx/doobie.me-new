export const LIDAR_CAMPAIGN = "doobie_lidar_mapping";
export const lidarTiers = [
  { id: "lidar_community", name: "Community backer", amount: 50, label: "Help put the first scan on the map.", perks: ["Support drone and LiDAR equipment", "Follow public mapping updates", "Help build the Brooklyn pilot"] },
  { id: "lidar_supporter", name: "Mapping supporter", amount: 250, label: "Bring better city data within reach.", perks: ["Support precision mapping equipment", "Follow fieldwork and processing updates", "Help fund the first useful datasets"] },
  { id: "lidar_partner", name: "Robotics champion", amount: 2500, label: "Back the spatial layer for the robotics era.", perks: ["Help equip the mapping fleet", "Support a Brooklyn-first mapping program", "Data licenses discussed separately"] },
] as const;
export function getLidarTier(id: unknown) { return typeof id === "string" ? lidarTiers.find(t => t.id === id) : undefined; }

/** Amounts and destinations are server controlled, never supplied by the browser. */
export function lidarCheckoutParams(tierId: unknown, origin: string) {
  const tier = getLidarTier(tierId);
  if (!tier) return null;
  const base = new URL(origin).origin;
  const metadata = { campaign: LIDAR_CAMPAIGN, tier_id: tier.id, tier_name: tier.name };
  return {
    mode: "payment" as const,
    payment_method_types: ["card" as const],
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: tier.amount * 100, product_data: { name: `Doobie LiDAR — ${tier.name}`, description: "One-time contribution toward Brooklyn drone LiDAR mapping equipment. No equity or data license included." } } }],
    submit_type: "pay" as const,
    billing_address_collection: "auto" as const,
    success_url: `${base}/lidar/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/lidar?canceled=1#back`,
    metadata,
    payment_intent_data: { metadata },
    custom_text: { submit: { message: "One-time contribution to a commercial mapping project. Not a tax-deductible charitable donation. No equity or data license. Survey timing and coverage are not guaranteed." } },
  };
}

export function isPaidLidarSession(session: { payment_status: string; currency: string | null; amount_total: number | null; metadata: Record<string, string> | null }) {
  const tier = getLidarTier(session.metadata?.tier_id);
  return session.payment_status === "paid" && session.metadata?.campaign === LIDAR_CAMPAIGN && session.currency === "usd" && !!tier && session.amount_total === tier.amount * 100;
}
