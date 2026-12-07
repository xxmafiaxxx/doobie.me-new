import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Crosshair, Layers3, Map, Plane, Radio, ScanLine, ShieldCheck, Target, Database, RefreshCw } from "lucide-react";
import DroneMedia from "@/components/lidar/DroneMedia";
import LidarDonateButton from "@/components/lidar/LidarDonateButton";
import CheckoutNotice from "@/components/lidar/CheckoutNotice";
import JsonLd from "@/components/seo/JsonLd";
import { lidarMetadata, lidarSchemas } from "@/lib/lidar-seo";
import { lidarTiers } from "@/lib/lidar-campaign";
import styles from "./funding.module.css";

export const metadata = lidarMetadata("funding");
const budget = [
  { name: "Mapping drones", detail: "Aircraft, batteries & flight equipment", amount: 30000 },
  { name: "LiDAR payloads", detail: "Sensors, mounts & calibration", amount: 24000 },
  { name: "Precision positioning", detail: "RTK / GNSS equipment", amount: 8000 },
  { name: "Data processing", detail: "Compute, storage & map publishing", amount: 8000 },
  { name: "Field operations", detail: "Pilot survey preparation & equipment", amount: 5000 },
];
const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const faqs = [
  { q: "What does my contribution fund?", a: "Your one-time contribution supports the proposed Brooklyn LiDAR mapping program: aircraft, LiDAR sensors, positioning equipment, processing, and field operations. The $75,000 equipment budget is a proposed goal, not a claim about money already raised." },
  { q: "Is the city map live yet?", a: "The current explorer is a demonstration with synthetic point clouds and sample flight paths. Live mapping is our ambition. Flights, coverage, survey accuracy, and publication depend on approvals, equipment, field planning, and validation." },
  { q: "Does backing the project buy equity or a data license?", a: "No. Contributions support the project and do not buy equity, ownership, an investment return, or a commercial data license. Contributions are not represented as tax-deductible charitable donations. Robotics data access will be agreed through a separate license." },
  { q: "Can my robotics company request an area?", a: "Yes. Contact us with your area of interest, intended use, required format, accuracy, and refresh schedule. We can discuss a proposed pilot and scope. No dataset availability or delivery date is promised by making a contribution." },
];

export default function LidarFundingPage() {
  return <div className={styles.page}>
    <JsonLd data={lidarSchemas("funding")} />
    <header className={styles.header}>
      <Link href="/" className={styles.logo}><ScanLine size={27} /><strong>doobie<span> / spatial</span></strong></Link>
      <nav aria-label="Spatial navigation"><a href="#footage">The view from above</a><Link href="/lidar/map"><Map size={16} /> Map explorer</Link><a href="#back" className={styles.navCta}>Fund the mission <ArrowRight size={16} /></a></nav>
    </header>
    <div className={styles.status}><span><i /> BROOKLYN, NYC / SPATIAL INTELLIGENCE</span><span>CONTRIBUTIONS OPEN · SURVEYS IN DEVELOPMENT</span></div>
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>BUILT IN BROOKLYN. MAPPING WHAT COMES NEXT.</p>
        <h1>The robots are coming.<br /><em>Build the maps they need.</em></h1>
        <p className={styles.intro}>The next big venture starts with a city scan. Live from Brooklyn, NYC — that’s the vision. Help build a drone-powered mapping network that turns our city into spatial intelligence for the next generation of robots.</p>
        <div className={styles.actions}><a href="#back" className={styles.primary}>Power the first scan <ArrowDown size={18} /></a><a href="#footage" className={styles.secondary}>Watch the city from above <ArrowRight size={18} /></a></div>
        <p className={styles.note}>Our ambition: a multimillion-dollar spatial-data venture. Surveys are in development; the map currently shows demonstration data. Flights are subject to approvals and field planning.</p>
      </div>
      <div className={styles.heroVisual}>
        <Image src="https://images.unsplash.com/photo-1473968512647-3e447244af8f?auto=format&fit=crop&w=1400&q=90" alt="Quadcopter drone flying against the sky, illustrating the aircraft behind our mapping ambition" fill priority sizes="(max-width: 900px) 100vw, 48vw" />
        <div className={styles.visualShade} />
        <div className={styles.visualTop}><span><Crosshair size={15} /> AIRCRAFT / REFERENCE VIEW</span><span>BK — NYC</span></div>
        <div className={styles.reticle} aria-hidden="true"><span /><i /></div>
        <div className={styles.scanLine} aria-hidden="true" />
        <div className={styles.visualBottom}><span>THE NEXT LAYER<br /><strong>OF THE CITY.</strong></span><p>DRONE IMAGERY / ILLUSTRATIVE EQUIPMENT<br />NOT OUR DEPLOYED FLEET OR A LIVE FEED</p></div>
      </div>
    </section>
    <div className={styles.signalStrip} aria-label="Program focus"><span><Plane size={17} /> DRONE CAPTURE</span><b>+</b><span><ScanLine size={17} /> LiDAR SENSING</span><b>+</b><span><Target size={17} /> PRECISE POSITIONING</span><b>=</b><span className={styles.signalResult}>SPATIAL DATA FOR ROBOTICS <ArrowUpRightIcon /></span></div>
    <section className={styles.mission} aria-label="Mapping mission">
      <div><Radio /><p className={styles.eyebrow}>FROM THE AIR</p><h2>Capture the city.</h2><p>Equip a drone fleet to scan urban environments with LiDAR and precise GPS positioning, with approved operations and quality checks before publication.</p></div>
      <div><Layers3 /><p className={styles.eyebrow}>ON THE MAP</p><h2>Make the invisible visible.</h2><p>Publish coverage and spatial previews on a city map people can explore. Open a new perspective on familiar streets, blocks, and waterfronts.</p></div>
      <div><Plane /><p className={styles.eyebrow}>FOR THE NEXT WAVE</p><h2>Give robots context.</h2><p>Build toward verified point clouds for localization, simulation, and route planning through paid pilots, dataset licenses, and survey-refresh contracts.</p></div>
    </section>
    <DroneMedia />
    <section className={styles.funding} id="back">
      <CheckoutNotice />
      <div className={styles.sectionTitle}><div><p className={styles.eyebrow}>FUND THE HARDWARE. BUILD THE NETWORK.</p><h2>The first flight<br />starts with you.</h2></div><p>Back the equipment that makes the vision possible. Choose a one-time contribution and continue to secure Stripe checkout. Every tier supports the same Brooklyn mapping mission.</p></div>
      <div className={styles.budgetGrid}><div className={styles.goal}><span>PROPOSED EQUIPMENT FUND</span><strong>$75,000</strong><p>Aircraft. Sensors. A new perspective.</p><div className={styles.goalLine} /><small>Planned pilot budget. No funding totals or backer counts are being claimed. Survey dates and coverage are not yet confirmed.</small></div><div className={styles.budget}>{budget.map(item => <div key={item.name}><div><strong>{item.name}</strong><span>{item.detail}</span></div><b>{money(item.amount)}</b></div>)}</div></div>
      <div className={styles.tiers}>{lidarTiers.map((tier, index) => <article key={tier.id} className={index === 1 ? styles.featured : undefined}><span className={styles.eyebrow}>{index === 1 ? "POWER THE PAYLOAD" : "ONE-TIME CONTRIBUTION"}</span><h3>{tier.name}</h3><strong className={styles.price}>{money(tier.amount)}</strong><p>{tier.label}</p><ul>{tier.perks.map(perk => <li key={perk}>{perk}</li>)}</ul><LidarDonateButton tierId={tier.id} amount={tier.amount} /></article>)}</div>
      <p className={styles.disclosure}><ShieldCheck size={17} /> One-time contributions support LiDAR equipment and project operations. They do not buy equity, ownership, an investment return, or a data license, and are not represented as tax-deductible charitable donations. Flight areas, launch dates, and dataset availability are not guaranteed. Payment is handled by Stripe.</p>
    </section>
    <section className={styles.data}><div><p className={styles.eyebrow}>THE BUSINESS BEYOND THE FIRST FLIGHT</p><h2>Robots need more<br />than a street address.</h2><p>They need context: the shape of a block, the structure of a streetscape, a world they can localize within. Our thesis is simple: as companies deploy robots into real cities, demand will grow for detailed, current spatial data.</p><p>Start in Brooklyn. Prove the data. Grow with the robots.</p><a className={styles.primary} href="mailto:hello@doobie.me?subject=LiDAR%20data%20licensing%20inquiry">Talk robotics data <ArrowRight size={18} /></a></div><div className={styles.spec}><div><Database /><span>PROPOSED DATA LICENSING</span><strong>Point clouds with a purpose.</strong><p>LAS / LAZ point clouds and derived GeoJSON features, with capture dates, coordinate systems, coverage, and quality metadata agreed per project.</p></div><div><RefreshCw /><span>PROPOSED RECURRING REVENUE</span><strong>The city changes. The map should too.</strong><p>Paid robotics pilots, recurring dataset licenses, and contracted survey refreshes are our planned business model. Commercial terms and usage rights are agreed separately.</p></div><Link href="/lidar/map">Explore the demonstration map <ArrowRight size={17} /></Link></div></section>
    <section className={styles.faq}><div><p className={styles.eyebrow}>BEFORE YOU BACK THE MISSION</p><h2>A clear view<br />of what comes next.</h2></div><div>{faqs.map(faq => <details key={faq.q}><summary>{faq.q}<span aria-hidden="true">+</span></summary><p>{faq.a}</p></details>)}</div></section>
    <section className={styles.finalCta}><p className={styles.eyebrow}>FROM BROOKLYN. FOR WHAT’S NEXT.</p><h2>Put the future<br /><em>on the map.</em></h2><a href="#back" className={styles.primary}>Fund the mapping mission <ArrowRight size={18} /></a><Link href="/lidar/map">Explore the city map ↗</Link></section>
    <footer className={styles.footer}><Link href="/">© Doobie · Spatial mapping initiative</Link><span>Built in Brooklyn, NYC</span><a href="mailto:hello@doobie.me">hello@doobie.me</a></footer>
  </div>;
}
function ArrowUpRightIcon() { return <ArrowRight size={16} style={{ transform: "rotate(-35deg)" }} />; }
