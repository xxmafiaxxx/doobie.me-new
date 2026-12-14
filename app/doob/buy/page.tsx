import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ShieldAlert } from "lucide-react";
import { absUrl, site } from "@/lib/site";
import { doobBundles, DOOB_MINT, isDoobSalesOpen } from "@/lib/doob-sale";
import DoobBuyForm from "@/components/doob/DoobBuyForm";
import JsonLd from "@/components/seo/JsonLd";
import styles from "./buy.module.css";

export const metadata: Metadata = {
  title: { absolute: "Buy Doobie Coin ($DOOB) with a card | Doobie" },
  description:
    "Buy Doobie Coin ($DOOB) directly with a card. Pick a bundle, enter your Solana wallet address, and DOOB is delivered on-chain after checkout confirmation.",
  alternates: { canonical: absUrl("/doob/buy") },
  openGraph: {
    type: "website",
    locale: site.locale,
    siteName: site.name,
    url: absUrl("/doob/buy"),
    title: "Buy Doobie Coin ($DOOB) with a card | Doobie",
    description: "Pick a bundle, enter your Solana wallet address, and DOOB is delivered on-chain after checkout.",
  },
  twitter: { card: "summary_large_image", title: "Buy Doobie Coin ($DOOB) with a card | Doobie" },
};

const explorer = `https://solscan.io/token/${DOOB_MINT}`;

export default async function DoobBuyPage({ searchParams }: { searchParams: Promise<{ canceled?: string | string[] }> }) {
  const params = await searchParams;
  const canceled = params.canceled === "1" || params.canceled === "true";
  const open = isDoobSalesOpen();
  const bundles = doobBundles.map((bundle) => ({
    id: bundle.id,
    name: bundle.name,
    blurb: bundle.blurb,
    tokensLabel: `${(bundle.tokens / 1_000_000).toLocaleString("en-US")}M DOOB`,
    usd: bundle.usd,
  }));

  return (
    <div className={styles.page}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Doobie", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "Doobie Coin ($DOOB)", item: absUrl("/doob") },
            { "@type": "ListItem", position: 3, name: "Buy $DOOB", item: absUrl("/doob/buy") },
          ],
        }}
      />
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/doob">Doobie Coin</Link>
        <span aria-hidden="true"> / </span>
        <span>Buy</span>
      </nav>

      <section className={styles.hero} aria-labelledby="buy-title">
        <p className={styles.eyebrow}>DIRECT TOKEN SALE · SOLANA</p>
        <h1 id="buy-title">Buy $DOOB<br />with a card.</h1>
        <p className={styles.lead}>
          Pick a bundle, paste your Solana wallet address, pay by card. Your DOOB is transferred on-chain from our
          sales wallet as soon as the payment confirms — usually within a minute.
        </p>
        <Link href="/doob" className={styles.back}>
          <ArrowLeft size={15} /> Read the $DOOB project page first
        </Link>
      </section>

      <section className={styles.mintStrip} aria-label="Token mint address">
        <div>
          <span className={styles.eyebrow}>Project-supplied Solana mint</span>
          <a href={explorer} target="_blank" rel="noopener noreferrer">
            {DOOB_MINT} <ArrowUpRight size={14} />
          </a>
        </div>
        <p>Check the full address. A matching name or logo alone does not identify a token. Verify before every purchase.</p>
      </section>

      {canceled && (
        <p className={styles.notice} role="status">
          Checkout was canceled — nothing was charged. Pick a bundle again when you are ready.
        </p>
      )}

      {open ? (
        <DoobBuyForm bundles={bundles} canceled={false} />
      ) : (
        <section className={styles.closed} aria-labelledby="closed-title">
          <ShieldAlert size={40} />
          <h2 id="closed-title">Sales are not open yet.</h2>
          <p>
            The checkout is switched off while the sale inventory and final terms are being set up. Check back soon, or{" "}
            <a href={`mailto:${site.email}?subject=DOOB%20sale%20question`}>email {site.email}</a>.
          </p>
        </section>
      )}

      <section className={styles.how} aria-labelledby="how-title">
        <div className={styles.sectionHead}>
          <p className={styles.eyebrow}>HOW DELIVERY WORKS</p>
          <h2 id="how-title">Card in. Tokens out. On-chain.</h2>
        </div>
        <ol className={styles.steps}>
          <li>
            <strong>You need a Solana wallet.</strong> Phantom is the most common. Open it, tap Receive, and copy your
            address — that is where DOOB is delivered.
          </li>
          <li>
            <strong>Pay by card through Stripe.</strong> Card data goes to Stripe&apos;s secure checkout; this site never
            sees the numbers.
          </li>
          <li>
            <strong>Tokens are sent from the sales wallet.</strong> Delivery is recorded on Solana with a transaction
            signature you can verify on Solscan, linked on your confirmation page.
          </li>
        </ol>
        <p className={styles.small}>
          First time holding DOOB? The transfer creates the DOOB slot in your wallet automatically.
        </p>
      </section>

      <section className={styles.risk} aria-labelledby="risk-title">
        <h2 id="risk-title">Read this before buying.</h2>
        <p>
          Crypto assets can lose all value and can be illiquid. $DOOB is an early-stage token: there is no liquidity
          pool yet, so resale options are limited until one exists. Doobie is a startup with aviation, licensing and
          execution risk. Nothing on this page is an offer of equity, a promise of dividends, buybacks, exchange
          listings or any return of capital. The proposed equity and dividend framework is described on the{" "}
          <Link href="/doob">$DOOB project page</Link> and remains subject to binding legal documentation.
        </p>
        <p>
          A token sale tied to a business&apos; performance may be subject to securities laws in some jurisdictions, and
          it is each buyer&apos;s responsibility to understand the rules that apply to them.{" "}
          <a href="https://www.sec.gov/resources-small-businesses/capital-raising-building-blocks/transactions-involving-crypto-assets" target="_blank" rel="noopener noreferrer">
            Read the SEC&apos;s guidance on crypto asset transactions.
          </a>
        </p>
        <div className={styles.related}>
          <Link href="/doob">About $DOOB</Link>
          <Link href="/back-us">Other ways to support</Link>
          <Link href="/contact">Questions? Contact Doobie</Link>
        </div>
      </section>
    </div>
  );
}
