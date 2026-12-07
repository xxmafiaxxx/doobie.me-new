# Doobie Drone Deliveries

Marketing & lead-gen site for **Doobie Drone Deliveries** — an autonomous,
zero-emission drone delivery startup launching in New York City.

Built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**,
with SEO as a first-class concern.

## Stack

- **Next.js 16** App Router — file-based routing, Metadata API, Route Handlers
- **TypeScript** — strict mode
- **Tailwind CSS** — custom brand palette + design tokens
- **react-leaflet** — interactive service-area map
- **lucide-react** — icons
- **GTM** (`GTM-TP87XKZ`) — analytics, production-only

## Pages

| Route | Purpose |
| --- | --- |
| `/` | Homepage — hero, value props, how-it-works, use cases, coverage, FAQ |
| `/how-it-works` | Order → pack → fly → drop-off, plus safety architecture |
| `/use-cases` | Food, pharmacy, medical, retail, B2B logistics |
| `/service-areas` | NYC coverage + interactive map |
| `/pricing` | Per-delivery, early-access, and business tiers |
| `/get-started` | **Early-access waitlist** (lead-gen core) |
| `/about` | Mission, values, community/crowdfunding story |
| `/faq` | Full FAQ (rich-result eligible) |
| `/blog` + `/blog/[slug]` | SEO content hub |
| `/contact` | Contact form + channels + map |
| `/privacy`, `/terms` | Legal |

## SEO features

- **Metadata API** on every route (unique title, description, canonical, OG/Twitter)
- **Dynamic sitemap** (`/sitemap.xml`) and **robots.txt** (`/robots.ts`)
- **JSON-LD structured data**: Organization, LocalBusiness, WebSite, Service,
  FAQPage, BreadcrumbList, BlogPosting, Blog
- **Dynamic OG image** via `app/opengraph-image.tsx` (no static asset to maintain)
- **Web manifest** for installable PWA
- Semantic HTML, single `<h1>` per page, descriptive alt text, accessible forms

## Lead-gen

Waitlist and contact forms POST to `/api/waitlist` and `/api/contact`, which
validate input and append leads to `.leads/leads.jsonl`. To forward leads
elsewhere, set `LEADS_WEBHOOK_URL` (see `.env.example`).

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
```

## Project structure

```
app/                 # App Router routes, layout, sitemap, robots, manifest, OG image
components/          # layout, seo, forms, map, blog components
lib/                 # site config, schema builders, posts, faqs, leads
public/              # logo, favicon
_archive/            # legacy Pages-Router site (gitignored, kept for reference)
```

## Security and deployment

The former email-only backer login is disabled with HTTP 503 because it allowed
account impersonation. Existing unsigned cookies are rejected. Before restoring
sign-in, integrate a verified identity provider or emailed single-use tokens.
Set `AUTH_SECRET` to at least 32 random characters for signed sessions; this does
not by itself enable login. Backer sessions must not authorize drone operations.

Set `APP_URL` to your trusted application origin (localhost for local checkout).
Stripe redirect destinations use this configuration, never incoming headers.
Subscribe to `checkout.session.completed` and
`checkout.session.async_payment_succeeded`. Only paid campaign checkouts credit
shares, and each checkout session is credited once.

Backer records and payment receipts are stored together in `.backers/store.json`.
Legacy `.backers/backers.json` is imported automatically when no new store exists.
This requires a persistent writable disk shared by all app workers. Exclusive
filesystem locking rejects concurrent writes for Stripe to retry. After a process
crash, inspect and remove a stale `.backers/store.lock` only while workers are
stopped. For serverless or multiple hosts, replace file storage with a database
transaction and a unique checkout-session constraint before accepting payments.
Back up `.backers` and `.leads`; both contain private customer data.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before
release. The test command requires Node 22.18+ with TypeScript stripping and
`--test-isolation=none` support (Node 24+ recommended).

The active dependency tree does not contain `node-forge`. The ignored local
`_archive` contains a historical lockfile with node-forge 1.3.1; do not deploy or
restore that archived application without updating its dependencies. The fix for
CVE-2026-85393 is node-forge 1.4.1 or later.

## Drone fleet dashboard

`/dashboard` is the authenticated flight console for Betaflight, ArduPilot Copter,
and PX4 multirotors over onboard internet. It includes administrator/pilot
accounts, per-user aircraft ownership, invitation links, gateway credentials,
live telemetry, positions, and command acknowledgements. The original symbolic
backer dashboard is now `/backer-dashboard`.

Use Node.js 24+ with a persistent local disk. Configure `APP_URL` and a random
`FLEET_SETUP_TOKEN`, then visit `/login` to create the first administrator.
Register an aircraft and install the Python onboard agent with its one-time key.
Betaflight is telemetry only; ArduPilot/PX4 mode commands require explicit server
and agent configuration. See [gateway setup and protocol documentation](gateway/README.md)
for installation, command semantics, deployment limits, and hardware verification.

## LiDAR contributions

The /lidar campaign uses /api/lidar/checkout with fixed server-side contribution tiers. Configure STRIPE_SECRET_KEY and APP_URL for Stripe-hosted checkout. Test keys create test payments only; production requires a live Stripe secret key. The /lidar/thanks page retrieves the session and only confirms a paid LiDAR contribution with the expected currency and amount.

Configure STRIPE_WEBHOOK_SECRET for the existing /api/stripe-webhook endpoint and enable checkout.session.completed and checkout.session.async_payment_succeeded. LiDAR receipts are stored separately under .leads/lidar-payments on persistent disk; they never grant original delivery-campaign credits. Stripe remains the authoritative payment ledger. No card details are stored by this app.

## Contact email through SendGrid

The /contact form sends through the SendGrid Mail Send API. Set SENDGRID_API_KEY (or the existing production alias SENDGRID_API), SENDGRID_FROM_EMAIL to an authenticated sender, and CONTACT_TO_EMAIL to the destination inbox. Sender and recipient default to hello@doobie.me. Visitor addresses are Reply-To only; the browser cannot override the destination. The route returns success only after SendGrid accepts the message (HTTP 202). Acceptance is not an inbox delivery guarantee.

Requests are size-limited and validated, with a honeypot and best-effort per-instance rate limit. A best-effort local lead copy runs after acceptance. Contact submissions no longer use the legacy lead webhook; waitlist forwarding is unchanged. Serverless local storage is not durable; SendGrid is the contact delivery channel. API credentials remain server-only. Use a clearly labeled test message after deploying and inspect Vercel logs for the SendGrid message ID.

SEO verification: run node scripts/verify-seo.mjs https://www.doobie.me (or a local origin) to crawl sitemap pages, check canonical/share metadata and JSON-LD, verify social images, and confirm private/conversion pages stay out of indexing. Keep public/robots.txt and public/sitemap.xml absent: they override the maintained App Router metadata routes. Legacy local copies were preserved under _archive/seo-legacy-2026-12-07/.
