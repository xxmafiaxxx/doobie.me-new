import type { Metadata } from "next";
import { absUrl, site } from "./site.ts";

/** Indexable public pages. Keep metadata, canonical URLs and sitemap in sync. */
export const publicPages = {
  "/": { title: "NYC Drone Delivery & Brooklyn LiDAR Mapping", description: "Meet Doobie, a Brooklyn startup building NYC drone delivery and LiDAR city mapping. Explore the plans, back the mapping fleet, or join early access." },
  "/about": { title: "About Our Brooklyn Drone Startup", description: "Meet Doobie's mission and values: building electric drone delivery and spatial mapping in New York City, with a Brooklyn-first approach." },
  "/how-it-works": { title: "How Drone Delivery Works in NYC", description: "Explore Doobie's planned drone delivery journey, from order and launch to tracked flight and contactless drop-off, including our approach to safety." },
  "/use-cases": { title: "Drone Delivery for Food, Pharmacy & Retail", description: "Explore planned NYC drone delivery applications for food, groceries, pharmacy, retail and business logistics. Discuss a partnership with Doobie." },
  "/service-areas": { title: "NYC Drone Delivery Coverage & Launch Areas", description: "Explore Doobie's planned drone delivery areas in Manhattan, Brooklyn and Queens. Check launch neighborhoods and join the early-access waitlist." },
  "/pricing": { title: "Drone Delivery Pricing & Business Plans", description: "Explore Doobie's proposed delivery pricing, free early-access waitlist and business partner options for NYC. Availability and launch terms may change." },
  "/get-started": { title: "Join the NYC Drone Delivery Waitlist", description: "Join Doobie's free early-access waitlist for NYC drone delivery. Share your neighborhood and hear about launch plans, coverage and partner offers." },
  "/doob": { title: "Doobie Coin ($DOOB): Solana Token & 10% Equity Proposal", description: "Meet Doobie Coin ($DOOB) on Solana. Explore the proposed 10% equity allocation, quarterly dividend policy and Brooklyn drone delivery funding vision." },
  "/back-us": { title: "Back Brooklyn's Drone Delivery Startup", description: "Support Doobie's Brooklyn drone delivery project. Explore contribution tiers, symbolic backer certificates and proposed launch perks. No equity is offered." },
  "/faq": { title: "Drone Delivery FAQ: Safety, Cost & Coverage", description: "Read answers about Doobie's planned NYC drone delivery: how it works, safety, cost, coverage, payloads, weather and early access." },
  "/blog": { title: "Drone Delivery & Urban Logistics Insights", description: "Read Doobie's guides to drone delivery speed, safety, sustainability and use cases, plus the future of autonomous last-mile logistics in NYC." },
  "/contact": { title: "Contact Doobie: Delivery & LiDAR Mapping", description: "Contact our NYC team about drone delivery, Brooklyn LiDAR mapping, robotics data licensing, business partnerships or press. Send a message to Doobie." },
  "/privacy": { title: "Privacy Policy", description: "Read how Doobie Drone Deliveries collects, uses and protects website, contact-form and early-access information, and learn about your privacy choices." },
  "/terms": { title: "Terms of Service", description: "Read the terms for using the Doobie website and joining our early-access waitlist, including service availability and acceptable use." },
} as const;

export type PublicPath = keyof typeof publicPages;
export function publicPageMetadata(path: PublicPath): Metadata {
  const page = publicPages[path];
  const title = `${page.title} | Doobie`;
  const image = { url: absUrl("/opengraph-image"), width: 1200, height: 630, alt: "Doobie Drone Deliveries — Brooklyn and New York City" };
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: absUrl(path) },
    openGraph: { type: "website", locale: site.locale, siteName: site.name, url: absUrl(path), title, description: page.description, images: [image] },
    twitter: { card: "summary_large_image", title, description: page.description, images: [image], creator: "@doobiedrone" },
  };
}

export function publicPageSchema(path: PublicPath) {
  const page = publicPages[path];
  return {
    "@context": "https://schema.org", "@type": path === "/contact" ? "ContactPage" : path === "/about" ? "AboutPage" : "WebPage",
    "@id": `${absUrl(path)}#webpage`, url: absUrl(path), name: page.title, description: page.description,
    isPartOf: { "@id": `${absUrl("/")}#website` }, publisher: { "@id": `${absUrl("/")}#organization` }, inLanguage: "en-US",
  };
}
