import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { absUrl, site } from "@/lib/site";
import { publicPageMetadata, publicPageSchema } from "@/lib/seo";
import JsonLd from "@/components/seo/JsonLd";
import styles from "./doob.module.css";

const mint = "BYbfgn491deiSTApQnXmV4DpkiDHUXJYYoc11U6fB1By";
const explorer = `https://solscan.io/token/${mint}`;
const sharingImage = { url: absUrl("/images/doob/doob-coin.jpg"), width: 1408, height: 1408, alt: "Doobie Coin $DOOB — proposed 10% tokenized equity in Doobie Drone Deliveries" };
const baseMetadata = publicPageMetadata("/doob");
export const metadata = {
  ...baseMetadata,
  keywords: ["Doobie Coin", "$DOOB", "DOOB token", "Doobie tokenized equity", "Solana DOOB", "Doobie Drone Deliveries", "Brooklyn drone delivery funding", "proposed shareholder dividend policy"],
  openGraph: { ...baseMetadata.openGraph, images: [sharingImage] },
  twitter: { ...baseMetadata.twitter, images: [sharingImage] },
};

const policy = [
  ["The 10% equity pool", "Proposed structure: the full $DOOB token supply collectively represents 10% of Doobie’s company equity. A holder’s intended company interest is their fraction of total supply multiplied by 10%. The legal issuer, share class, authorized supply and binding token-to-share arrangement must be documented before this is represented as an enforceable ownership right."],
  ["Quarterly dividend policy", "Proposed company-wide dividend budget: 25% of positive eligible operating cash each quarter, subject to lawful declaration. The $DOOB equity pool receives 10% of that dividend budget; the remaining 90% follows the rights of other shareholders. The other 75% of eligible cash stays in the business for growth and resilience."],
  ["What counts as eligible cash", "Customer cash receipts minus operating costs, taxes, required debt payments, approved capital spending and the top-up needed for six months of budgeted operating expenses. Prior cash shortfalls must be covered first. Fundraising proceeds, token-sale proceeds and unrealized token gains do not count. A quarter with no eligible cash has no proposed dividend."],
  ["How holders share payments", "Each holder’s portion of the token pool is their eligible token balance divided by total token supply at a published quarterly snapshot. The final documents must specify treasury and unissued-token treatment, beneficial-owner verification, transfer rules and snapshot timing. No selective exclusion of holders or redistribution of treasury entitlements may be assumed without those terms."],
  ["Equity continues after distributions", "This is proposed equity, not a loan with a repayment deadline. There is no fixed yield or automatic expiry. Receiving dividends does not cancel shares or reduce token ownership. There is no guaranteed return of capital, mandatory redemption, token price floor or promised buyback. Any future buyback needs a separate lawful, disclosed process."],
  ["Reporting & settlement", "Proposed quarterly reports within 45 days of quarter-end should show receipts, costs, reserves, eligible cash, declared dividends, token-pool allocation and payments. Disclose related-party costs and reserve changes. Proposed payment is USD by bank transfer after ownership, eligibility and tax checks; the final documents must define record dates, payment timing and unclaimed distributions."],
  ["Shareholder protections & launch conditions", "Before an equity offering launches, establish the issuer, share register or lawful custody structure, supply controls, voting and information rights, dilution protection, transfer restrictions, sale and liquidation rights, eligible jurisdictions and offering documents. The final agreement must define amendment consents and any permitted deferrals. Existing donations and symbolic certificates do not automatically convert to equity."],
  ["Risk & dividend decisions", "The 25% policy is a proposal, not an unconditional payment obligation. Directors must consider solvency, statutory limits and the binding rights of each share class. Any departure from the policy should be explained in the quarterly report. Operations may fail, dividends may never be declared, tokens may be illiquid and investors may lose all their capital."],
];

export default function DoobPage() {
  return (
    <div className={styles.page}>
      <JsonLd data={publicPageSchema("/doob")} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Doobie", item: absUrl("/") }, { "@type": "ListItem", position: 2, name: "Doobie Coin ($DOOB)", item: absUrl("/doob") }] }} />
      <nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href="/">Doobie</Link><span aria-hidden="true"> / </span><span>Doobie Coin ($DOOB)</span></nav>
      <div className={styles.ribbon}>DOOBIE COIN <span>Community energy. Real-world ambition.</span> $DOOB</div>
      <section className={styles.hero} aria-labelledby="doob-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>From Brooklyn. For the next chapter.</p>
          <h1 id="doob-title">Big ideas.<br />Higher ambition.<br /><span>Doobie Coin.</span></h1>
          <p className={styles.lead}>Meet the coin with Doobie energy. Doobie Coin ($DOOB) is our Solana token, intended to represent a collective 10% equity stake in Doobie. Help shape our Brooklyn vision for electric drone delivery, LiDAR city mapping and a business built from the ground up.</p>
          <div className={styles.actions}><Link href="/doob/buy" className={styles.primary}>Buy $DOOB with a card <ArrowUpRight size={18} /></Link><a href="#funding" className={styles.secondary}>Explore the funding proposal <ArrowDown size={18} /></a><a href={explorer} target="_blank" rel="noopener noreferrer" className={styles.secondary}>View mint on Solscan <ArrowUpRight size={18} /></a></div>
          <p className={styles.status}>Proposed tokenized equity · 10% collective allocation · No guaranteed returns</p>
        </div>
        <div className={styles.heroArt}><Image src="/images/doob/doob-coin.jpg" alt="Doobie Coin mascot with purple sunglasses and lime $DOOB lettering" width={1408} height={1408} sizes="(max-width: 800px) 100vw, 50vw" preload /><span className={styles.artLabel}>THE DOOBIE COMMUNITY / $DOOB</span></div>
      </section>
      <section className={styles.mint} aria-label="Project token address"><div><span className={styles.eyebrow}>Project-supplied Solana mint</span><a href={explorer} target="_blank" rel="noopener noreferrer">{mint} <ArrowUpRight size={15} /></a></div><p>Check the full address. A matching name or logo alone does not identify a token. Explorer links do not establish an audit, liquidity or investment rights.</p></section>
      <section id="funding" className={styles.section} aria-labelledby="funding-title">
        <div className={styles.sectionHead}><p className={styles.eyebrow}>The business behind the ambition</p><h2 id="funding-title">Help build what<br />comes next.</h2><p>The plan is for $DOOB to represent equity: 10% of the company allocated to the full token supply. Buying into a properly documented offering would help fund Doobie’s development. Ownership and dividend rights must be established in the company and offering documents.</p></div>
        <div className={styles.fundingGrid}>
          <div><span className={styles.tag}>FLIGHT & HARDWARE</span><h3>Put the fleet first.</h3><p>Prototype aircraft, batteries, maintenance, safety testing and delivery equipment. Scale only as operating permissions and economics allow.</p></div>
          <div><span className={styles.tag}>MAPPING & SOFTWARE</span><h3>Build the local intelligence.</h3><p>Develop LiDAR workflows, routing, customer tools and the systems needed to plan reliable operations.</p></div>
          <div><span className={styles.tag}>OPERATIONS & READINESS</span><h3>Earn the right to launch.</h3><p>Budget for insurance, regulatory work, partner development and working capital. Funding does not guarantee permits or a launch date.</p></div>
        </div>
        <figure className={styles.banner}><Image src="/images/doob/delivery-banner.jpg" alt="Doobie Drone Deliveries concept artwork featuring a purple drone carrying a parcel" width={1792} height={1008} sizes="(max-width: 1100px) 100vw, 1100px" /><figcaption>Brand concept artwork. Cannabis delivery, drone operations and token payment features are not represented as licensed, approved or currently available.</figcaption></figure>
      </section>
      <section id="payback" className={styles.policySection} aria-labelledby="policy-title">
        <div className={styles.policyIntro}><p className={styles.eyebrow}>Proposed shareholder dividend policy</p><h2 id="policy-title">A clear plan.<br />No promised payday.</h2><p>Founder-stated allocation: 10% of company equity for the full $DOOB supply. The policy below is a proposed framework pending legal, tax and accounting review. Signed issuer documents have not been published here; this page alone does not establish enforceable share rights or launch an equity offering.</p><a href={`mailto:${site.email}?subject=DOOB%20funding%20proposal%20discussion`} className={styles.primary}>Discuss the proposal <ArrowUpRight size={18} /></a><p className={styles.small}>An email is an inquiry only, not a subscription, reservation or commitment.</p></div>
        <div className={styles.policyBody}><div className={styles.policyNumbers}><div><strong>10%</strong><span>proposed collective company equity</span></div><div><strong>25%</strong><span>proposed company dividend budget</span></div><div><strong>Quarterly</strong><span>proposed dividend review</span></div></div>
          {policy.map(([title, body]) => <details key={title} className={styles.detail}><summary>{title}</summary><p>{body}</p></details>)}
          <div className={styles.example}><h3>One example. Not a projection.</h3><p>If eligible operating cash is $100,000 and a 25% dividend is lawfully declared, all shareholders share $25,000. The 10% $DOOB equity pool receives $2,500. A verified holder of 1% of total token supply has a proposed 0.1% company interest and receives $25 before tax withholding. These hypothetical figures assume the full supply participates and has equal dividend rights. With no declared dividend, payment is $0. This is not a performance forecast.</p></div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="art-title"><div className={styles.sectionHead}><p className={styles.eyebrow}>The Doobie visual world</p><h2 id="art-title">Same spirit.<br />Every altitude.</h2><p>From Doobie Coin to drone delivery: one community, a bold identity and a business with work ahead.</p></div><div className={styles.gallery}>{[
        ["doob-emblem.jpg", "Green Doobie Coin community emblem", "The community emblem"],
        ["drone-mascot.jpg", "Purple Doobie delivery drone mascot", "The flight crew"],
        ["doob-seal.jpg", "Purple and lime Doobie $DOOB seal", "The $DOOB seal"],
        ["delivery-badge.jpg", "Doobie Drone Deliveries illustrated badge", "The delivery badge"],
      ].map(([file, alt, caption]) => <figure key={file}><Image src={`/images/doob/${file}`} alt={alt} width={1408} height={1408} sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 24vw" /><figcaption>{caption}</figcaption></figure>)}</div></section>
      <section className={styles.risk}><h2>Read this before taking part.</h2><p>Crypto assets can lose all value, be illiquid and carry custody, smart-contract and market risks. Doobie faces startup, aviation, licensing and execution risks. The intended 10% tokenized equity allocation remains subject to binding issuer documentation. There is no promise of exchange listings, token buybacks, declared dividends or recovery of capital. The illustrations’ Solana marks do not imply a partnership or endorsement.</p><p>A funding arrangement tied to business performance may be subject to securities laws. Any launch requires an appropriate legal offering process and eligibility review. <a href="https://www.sec.gov/resources-small-businesses/capital-raising-building-blocks/transactions-involving-crypto-assets" target="_blank" rel="noopener noreferrer">Read the SEC’s guidance on crypto asset transactions.</a></p><div className={styles.related}><Link href="/about">About Doobie</Link><Link href="/how-it-works">Drone delivery plans</Link><Link href="/lidar">LiDAR mapping project</Link><Link href="/back-us">Other ways to support</Link></div><Link href="/contact">Questions? Contact Doobie <ArrowUpRight size={16} /></Link></section>
    </div>
  );
}
