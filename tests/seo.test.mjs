import test from "node:test";
import assert from "node:assert/strict";
import { publicPages, publicPageMetadata, publicPageSchema } from "../lib/seo.ts";

test("public pages have unique searchable metadata and direct canonical sharing URLs", () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const route of Object.keys(publicPages)) {
    const metadata = publicPageMetadata(route);
    const url = new URL(metadata.alternates.canonical);
    assert.equal(url.origin, "https://www.doobie.me");
    assert.equal(url.pathname, route);
    assert.equal(url.search, "");
    assert.ok(!/^\/(?:api|login|dashboard|backer-dashboard)(?:\/|$)/.test(route));
    const title = metadata.title.absolute;
    assert.ok(title.length > 10 && title.length < 80);
    assert.ok(!titles.has(title), `Duplicate title for ${route}`);
    assert.ok(!descriptions.has(metadata.description), `Duplicate description for ${route}`);
    titles.add(title); descriptions.add(metadata.description);
    assert.equal(metadata.openGraph.url, url.href);
    assert.equal(metadata.openGraph.title, title);
    assert.equal(metadata.twitter.title, title);
    assert.equal(metadata.twitter.description, metadata.description);
    assert.ok(metadata.openGraph.images.length);
    const schema = publicPageSchema(route);
    assert.equal(schema.url, url.href);
    assert.equal(schema.description, metadata.description);
  }
});
