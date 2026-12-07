import test from "node:test";
import assert from "node:assert/strict";
import { validateContact, sendContactEmail } from "../lib/contact-mail.ts";
import { allowContact } from "../lib/contact-rate-limit.ts";
const message = { name: "Visitor", email: "visitor@example.com", subject: "Mapping inquiry", message: "Can we discuss a Brooklyn mapping pilot?" };
test("contact form rejects invalid types, header injection and oversized messages", () => {
  assert.ok(validateContact(message).contact);
  for (const body of [null, [], { ...message, name: "" }, { ...message, email: "x@example.com\r\nBcc: victim@example.com" }, { ...message, subject: "hello\nBcc: bad" }, { ...message, message: "x".repeat(4001) }, { ...message, email: {} }]) assert.ok(validateContact(body).error);
  assert.equal(validateContact({ website: "spam.example" }).spam, true);
});
test("SendGrid uses the configured recipient/sender and visitor Reply-To without HTML execution", async () => {
  const contact = { ...message, message: "<script>alert(1)</script>" };
  let calls = 0;
  const receipt = await sendContactEmail(contact, { key: "test-private-key", from: "verified@doobie.me", to: "hello@doobie.me" }, async (url, options) => {
    calls++;
    assert.equal(url, "https://api.sendgrid.com/v3/mail/send");
    assert.equal(options.headers.authorization, "Bearer test-private-key");
    const payload = JSON.parse(options.body);
    assert.equal(payload.from.email, "verified@doobie.me");
    assert.equal(payload.personalizations[0].to[0].email, "hello@doobie.me");
    assert.equal(payload.reply_to.email, "visitor@example.com");
    assert.equal(payload.content[0].type, "text/plain");
    assert.ok(payload.content[0].value.includes(contact.message));
    return new Response(null, { status: 202, headers: { "x-message-id": "test-provider-id" } });
  });
  assert.equal(calls, 1);
  assert.equal(receipt.accepted, true);
  assert.equal(receipt.messageId, "test-provider-id");
});
test("contact success requires SendGrid acceptance and never silently falls back", async () => {
  const config = { key: "test", from: "hello@doobie.me", to: "hello@doobie.me" };
  await assert.rejects(() => sendContactEmail(message, { ...config, key: undefined }), /configuration/);
  for (const status of [200, 400, 401, 403, 429, 500]) await assert.rejects(() => sendContactEmail(message, config, async () => new Response(null, { status })), /rejected/);
  await assert.rejects(() => sendContactEmail(message, config, async () => { throw new Error("network unavailable"); }), /network/);
});
test("contact throttle limits a burst and expires the limit", () => {
  for (let i = 0; i < 5; i++) assert.equal(allowContact("test-contact-ip", 1000 + i), true);
  assert.equal(allowContact("test-contact-ip", 1005), false);
  assert.equal(allowContact("test-contact-ip", 601001), true);
});
