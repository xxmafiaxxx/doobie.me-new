#!/usr/bin/env node
/** Run: node scripts/verify-seo.mjs [http://localhost:3012|https://www.doobie.me] */
const origin = new URL(process.argv[2] || "https://www.doobie.me").origin;
const canonicalOrigin = "https://www.doobie.me";
const canonicalUrl = value => { try { return new URL(value).href; } catch { return ""; } };
const requiredPaths = ["/", "/about", "/how-it-works", "/use-cases", "/service-areas", "/pricing", "/get-started", "/back-us", "/faq", "/blog", "/contact", "/privacy", "/terms", "/lidar", "/lidar/map"];
const failures = [];
const warnings = [];
const results = [];
const titles = new Map();
const descriptions = new Map();
const images = new Set();
const decode = value => value.replace(/&(?:amp|quot|apos|lt|gt|#39|#x27);/gi, entity => ({ "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'", "&#x27;": "'" })[entity.toLowerCase()] || entity);
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(match => [match[1].toLowerCase(), decode(match[2] ?? match[3] ?? match[4])]));
function readHead(html) {
  const meta = new Map();
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(match[0]);
    const key = a.name || a.property;
    if (key) meta.set(key.toLowerCase(), a.content || "");
  }
  const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => attrs(match[0])).filter(a => a.rel?.toLowerCase() === "canonical").map(a => a.href);
  const titleTags = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  return { meta, canonicals, title: titleTags.length === 1 ? decode(titleTags[0][1]).trim() : "", titleCount: titleTags.length };
}
async function request(path, redirect = "follow") {
  const response = await fetch(new URL(path, origin), { redirect, signal: AbortSignal.timeout(30000), headers: { "user-agent": "DoobieSeoVerification/1.0", accept: "text/html,application/xml,text/plain" } });
  return { response, html: await response.text() };
}
function check(condition, path, message) { if (!condition) failures.push(`${path}: ${message}`); }
const noindex = (meta, response) => /(?:^|[\s,;])noindex(?:$|[\s,;])/i.test(`${meta.get("robots") || ""}, ${meta.get("googlebot") || ""}, ${response.headers.get("x-robots-tag") || ""}`);
async function auditPublic(path) {
  const { response, html } = await request(path);
  const { meta, canonicals, title, titleCount } = readHead(html);
  const description = meta.get("description")?.trim();
  check(response.status === 200, path, `HTTP ${response.status}`);
  check(new URL(response.url).pathname === path, path, `redirected to ${response.url}`);
  check(titleCount === 1 && title.length > 0, path, "expected one non-empty title");
  check(Boolean(description), path, "missing description");
  check(canonicals.length === 1, path, `expected one canonical, found ${canonicals.length}`);
  check(canonicalUrl(canonicals[0]) === new URL(path, canonicalOrigin).href, path, `canonical is ${canonicals[0] || "missing"}`);
  check(!noindex(meta, response), path, "public sitemap page is noindex");
  check([...html.matchAll(/<h1\b[^>]*>/gi)].length === 1, path, "expected exactly one h1");
  for (const key of ["og:title", "og:description", "og:url", "og:image", "twitter:card", "twitter:title", "twitter:description", "twitter:image"]) check(Boolean(meta.get(key)), path, `missing ${key}`);
  for (const key of ["og:image", "twitter:image"]) {
    const image = meta.get(key);
    if (!image) continue;
    try { images.add(new URL(image).href); }
    catch { check(false, path, `${key} must be an absolute URL`); }
  }
  check(canonicalUrl(meta.get("og:url")) === new URL(path, canonicalOrigin).href, path, "og:url differs from canonical");
  for (const [value, seen, label] of [[title, titles, "title"], [description, descriptions, "description"]]) {
    if (!value) continue;
    check(!seen.has(value), path, `duplicate ${label} shared with ${seen.get(value)}`);
    seen.set(value, path);
  }
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(match => attrs(match[1]).type === "application/ld+json");
  check(scripts.length > 0, path, "missing JSON-LD");
  for (const [index, script] of scripts.entries()) {
    try {
      const schema = JSON.parse(script[2]);
      check(Boolean(schema) && typeof schema === "object", path, `JSON-LD ${index + 1} is not an object`);
    } catch { check(false, path, `JSON-LD ${index + 1} is invalid JSON`); }
  }
  results.push({ path, status: response.status, title, canonical: canonicals[0], jsonLd: scripts.length });
}
async function auditPrivate(path) {
  const { response, html } = await request(path, "manual");
  const { meta } = readHead(html);
  if (noindex(meta, response)) {
    results.push({ path, status: response.status, noindex: true });
    return;
  }
  const location = response.headers.get("location");
  if ([301, 302, 303, 307, 308].includes(response.status) && location) {
    const destination = new URL(location, origin);
    if (destination.origin === origin && destination.pathname === "/login") {
      const login = await request(destination.pathname + destination.search);
      check(noindex(readHead(login.html).meta, login.response), path, "login destination is not noindex");
      results.push({ path, status: response.status, protectedRedirect: destination.pathname });
      return;
    }
    // An unauthenticated redirect does not render the protected page's metadata.
    // Report this honestly rather than claiming its noindex tag was observed.
    warnings.push(`${path}: unauthenticated redirect to ${destination.pathname}; protected-page noindex cannot be inspected without a session`);
    results.push({ path, status: response.status, protectedRedirect: destination.pathname, noindex: "not observable" });
    return;
  }
  check(false, path, `expected noindex, got HTTP ${response.status}`);
}
try {
  const sitemap = await request("/sitemap.xml");
  check(sitemap.response.status === 200, "/sitemap.xml", `HTTP ${sitemap.response.status}`);
  const urls = [...sitemap.html.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(match => decode(match[1].trim()));
  check(urls.length > 0, "/sitemap.xml", "no public URLs found");
  check(new Set(urls).size === urls.length, "/sitemap.xml", "duplicate URLs");
  const paths = [];
  for (const url of urls) {
    const parsed = new URL(url);
    check(parsed.origin === canonicalOrigin && !parsed.search && !parsed.hash, "/sitemap.xml", `noncanonical URL ${url}`);
    check(!/^\/(?:api|login|dashboard|backer-dashboard)(?:\/|$)|\/(?:thanks)(?:\/|$)/.test(parsed.pathname), "/sitemap.xml", `private/conversion URL ${url}`);
    paths.push(parsed.pathname);
  }
  for (const path of requiredPaths) check(paths.includes(path), "/sitemap.xml", `missing public route ${path}`);
  for (const path of paths) await auditPublic(path);
  for (const image of images) {
    const published = new URL(image);
    // Exercise local image generation when auditing localhost; remote image
    // providers retain their own origin.
    const address = published.origin === canonicalOrigin ? new URL(published.pathname + published.search, origin).href : image;
    const response = await fetch(address, { method: "HEAD", signal: AbortSignal.timeout(30000) });
    check(response.status === 200, image, `share image HTTP ${response.status}`);
    check(response.headers.get("content-type")?.startsWith("image/"), image, "share image is not served as image/*");
    results.push({ image, status: response.status, contentType: response.headers.get("content-type") });
  }
  const robots = await request("/robots.txt");
  check(robots.response.status === 200, "/robots.txt", `HTTP ${robots.response.status}`);
  check(robots.html.includes(`Sitemap: ${canonicalOrigin}/sitemap.xml`), "/robots.txt", "missing canonical sitemap reference");
  for (const path of ["/login", "/dashboard", "/backer-dashboard", "/lidar/thanks", "/back-us/thanks"]) await auditPrivate(path);
  const missing = await request("/seo-verification-page-that-does-not-exist");
  check(missing.response.status === 404, "404 page", `HTTP ${missing.response.status}`);
  check(noindex(readHead(missing.html).meta, missing.response), "404 page", "missing noindex");
  console.log(JSON.stringify({ base: origin, publicPages: paths.length, passed: failures.length === 0, results, warnings, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} catch (error) {
  console.error(JSON.stringify({ base: origin, passed: false, error: error.message, failures }, null, 2));
  process.exitCode = 1;
}
