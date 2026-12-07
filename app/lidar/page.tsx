import DroneMedia from "@/components/lidar/DroneMedia";
import JsonLd from "@/components/seo/JsonLd";
import { lidarMetadata, lidarSchemas } from "@/lib/lidar-seo";
import Link from "next/link";
import { ArrowDown, ArrowRight, Crosshair, Layers3, Map, Plane, Radio, ScanLine, ShieldCheck } from "lucide-react";
import styles from "./funding.module.css";

export const metadata = lidarMetadata("funding");

const budget = [
  { name: "Mapping drones", detail: "Aircraft, batteries & flight equipment", amount: 30000 },
  { name: "LiDAR payloads", detail: "Sensors, mounts & calibration", amount: 24000 },
  { name: "Precision positioning", detail: "RTK / GNSS equipment", amount: 8000 },
  { name: "Data processing", detail: "Compute, storage & map publishing", amount: 8000 },
  { name: "Field operations", detail: "Pilot survey preparation & equipment", amount: 5000 },
];
const tiers = [
  { name: "Community backer", price: 50, label: "Help put the first scan on the map.", perks: ["Campaign and equipment updates", "Public map preview access", "Optional recognition as a supporter"] },
  { name: "Mapping supporter", price: 250, label: "Bring better city data within reach.", perks: ["All community backer updates", "Invitations to project briefings", "A voice in proposed survey priorities"] },
  { name: "Robotics partner", price: 2500, label: "Help shape data your robots can use.", perks: ["Discuss a pilot mapping area", "Review proposed data specifications", "Discuss a separate commercial license"] },
];
const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const interest = (name: string, price: number) => `mailto:hello@doobie.me?subject=${encodeURIComponent(`LiDAR campaign interest — ${name}`)}&body=${encodeURIComponent(`I am interested in the proposed ${name} contribution of ${money(price)}. Please send me campaign details when available. I understand this email does not make a payment or reserve a reward.`)}`;

export default function LidarFundingPage() {
  return <div className={styles.page}>
    <JsonLd data={lidarSchemas("funding")} />
    <header className={styles.header}>
      <Link href="/" className={styles.logo}><ScanLine size={27} /><strong>doobie<span> / spatial</span></strong></Link>
      <nav aria-label="Spatial navigation"><Link href="/lidar/map"><Map size={16} /> Map explorer</Link><a href="#back" aria-current="page">Fund the mission <ArrowRight size={16} /></a></nav>
    </header>
    <div className={styles.status}><span><i /> NYC MAPPING INITIATIVE</span><span>PRE-LAUNCH · FUNDING INTEREST OPEN</span></div>
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>BUILT IN BROOKLYN. MAPPING WHAT COMES NEXT.</p>
        <h1>The robots are coming.<br /><em>Build the maps they need.</em></h1>
        <p className={styles.intro}>The next big venture starts with a city scan. Live from Brooklyn, NYC — that’s the vision. We’re building toward a drone-powered live mapping network that turns city streets into spatial intelligence for the next generation of robots. Our ambition: a multimillion-dollar spatial-data venture.</p>
        <div className={styles.actions}><a href="#back" className={styles.primary}>Back the mapping mission <ArrowDown size={18} /></a><Link href="/lidar/map" className={styles.secondary}>Explore the map <ArrowRight size={18} /></Link></div>
        <p className={styles.note}>PRE-LAUNCH · No live feed yet. Business ambition is not a revenue forecast or guarantee. Proposed Brooklyn pilot subject to approvals and field planning.</p>
      </div>
      <div className={styles.scan} aria-label="Illustrative LiDAR city point cloud, not survey data">
        <div className={styles.scanTop}><span><Crosshair size={15} /> CITY SCAN / CONCEPT VIEW</span><span>NYC</span></div>
        <svg viewBox="0 0 600 390" role="img" aria-label="An illustrative city skyline made of cyan survey points">
          <defs><pattern id="lidar-dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#69e4e9" /></pattern></defs>
          <g fill="url(#lidar-dots)" stroke="#49b9c4" strokeWidth="0.6">
            <path d="M30 280 565 315 380 380 10 328Z" />
            {Array.from({ length: 19 }, (_, i) => { const x = 40 + (i % 7) * 72; const y = 170 + Math.floor(i / 7) * 50; const h = 45 + (i * 37) % 115; return <g key={i}><path d={`M${x} ${y}v${-h}l35 -16 22 18v${h}l-22 16Z`} /><path d={`M${x} ${y-h}l35 17 22 -15M${x+35} ${y-h+17}v${h}`} fill="none" /></g>; })}
          </g><path d="M80 320 490 145" stroke="#e8c87a" strokeDasharray="5 8" opacity=".75" /><circle cx="295" cy="229" r="18" fill="#0e2933" stroke="#e8c87a" /><path d="m286 232 9-14 9 14-9-3Z" fill="#e8c87a" />
        </svg>
        <div className={styles.scanBottom}><span>ILLUSTRATIVE POINT CLOUD</span><span>NOT LIVE TELEMETRY</span></div>
      </div>
    </section>
    <section className={styles.mission} aria-label="Mapping mission">
      <div><Radio /><h2>Capture the city</h2><p>Our goal: approved drone surveys with LiDAR and precise GPS positioning, followed by quality checks before publication.</p></div>
      <div><Layers3 /><h2>Publish the context</h2><p>Explore proposed coverage and sample overlays on a geographic map. Public previews make the project visible to everyone.</p></div>
      <div><Plane /><h2>Power robotic clients</h2><p>Start with robotics pilots, then pursue recurring dataset licenses and survey-refresh contracts for localization, simulation, and route planning.</p></div>
    </section>
    <DroneMedia />
    <section className={styles.funding} id="back">
      <div className={styles.sectionTitle}><div><p className={styles.eyebrow}>THE EQUIPMENT FUND</p><h2>From first flight<br />to first useful dataset.</h2></div><p>We’re gathering interest before launching paid contributions. The proposed pilot budget covers the tools needed to collect, position, process, and share our first scans.</p></div>
      <div className={styles.budgetGrid}><div className={styles.goal}><span>PROPOSED FUNDING GOAL</span><strong>$75,000</strong><p>Campaign in preparation</p><div className={styles.goalLine} /><small>Payments are not open. No funding totals or backer counts are being claimed.</small></div><div className={styles.budget}>{budget.map(item => <div key={item.name}><div><strong>{item.name}</strong><span>{item.detail}</span></div><b>{money(item.amount)}</b></div>)}</div></div>
      <div className={styles.tiers}>{tiers.map((tier, index) => <article key={tier.name} className={index === 1 ? styles.featured : undefined}><span className={styles.eyebrow}>PROPOSED CONTRIBUTION</span><h3>{tier.name}</h3><strong className={styles.price}>{money(tier.price)}</strong><p>{tier.label}</p><ul>{tier.perks.map(perk => <li key={perk}>{perk}</li>)}</ul><a href={interest(tier.name, tier.price)}>Register interest <ArrowRight size={17} /></a></article>)}</div>
      <p className={styles.disclosure}><ShieldCheck size={17} /> Opens an email to our team. No payment is charged. Contributions, rewards, flight areas, and delivery dates will be confirmed before a paid campaign launches. Contributions would not purchase equity or a data license.</p>
    </section>
    <section className={styles.data}><div><p className={styles.eyebrow}>FOR ROBOTICS & SPATIAL TEAMS</p><h2>The robots are coming.<br />Build the maps they need.</h2><p>Our thesis: as companies deploy robots into real cities, demand will grow for detailed, current spatial data. We aim to help robotics teams evaluate environments, support localization, and build simulations with verified LiDAR surveys. Paid pilots, recurring data licenses, and survey-refresh contracts are our proposed business model. Start in Brooklyn. Prove the data. Grow with the robots.</p><a className={styles.primary} href="mailto:hello@doobie.me?subject=LiDAR%20data%20licensing%20inquiry">Discuss data licensing <ArrowRight size={18} /></a></div><div className={styles.spec}><div><span>PUBLIC ACCESS</span><strong>Coverage & sample overlays</strong><p>Explore the demonstration map now. Verified survey previews are planned after collection.</p></div><div><span>PROPOSED LICENSED DELIVERY</span><strong>LAS / LAZ · GeoJSON</strong><p>Point clouds and geographic features, with capture dates, coordinate reference systems, coverage, and quality metadata. Pricing, accuracy, refresh schedules, and usage rights agreed per project.</p></div><Link href="/lidar/map">Open the map explorer <ArrowRight size={17} /></Link></div></section>
    <footer className={styles.footer}><Link href="/">© Doobie · Spatial mapping initiative</Link><span>Built in Brooklyn, NYC</span><a href="mailto:hello@doobie.me">hello@doobie.me</a></footer>
  </div>;
}
