import { NextResponse } from "next/server";
import { saveLead } from "@/lib/leads";
import { validateContact, sendContactEmail } from "@/lib/contact-mail";
import { allowContact } from "@/lib/contact-rate-limit";
import { site } from "@/lib/site";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  let body;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 24000) { await reader.cancel(); return NextResponse.json({ ok: false, error: "Your message is too long." }, { status: 413 }); }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 }); }
  const result = validateContact(body);
  if (result.error) return NextResponse.json({ ok: false, error: result.error }, { status: 422 });
  if (result.spam) return NextResponse.json({ ok: true });
  const client = (request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 100);
  if (!allowContact(client)) return NextResponse.json({ ok: false, error: "Too many messages. Please wait a few minutes or email us directly." }, { status: 429, headers: { "Retry-After": "600" } });
  const contact = result.contact!;
  try {
    const receipt = await sendContactEmail(contact, {
      key: process.env.SENDGRID_API_KEY || process.env.SENDGRID_API,
      from: process.env.SENDGRID_FROM_EMAIL || site.email,
      to: process.env.CONTACT_TO_EMAIL || site.email,
    });
    console.info("[contact-mail] SendGrid accepted message", { accepted: receipt.accepted, messageId: receipt.messageId });
  } catch {
    console.error("[contact-mail] Delivery not confirmed");
    return NextResponse.json({ ok: false, error: "We couldn’t confirm your message was sent. Please email hello@doobie.me directly or try again later." }, { status: 503 });
  }
  const lead = { kind: "contact" as const, email: contact.email, name: contact.name, message: `${contact.subject} — ${contact.message}`, createdAt: new Date().toISOString() };
  await saveLead(lead);
  return NextResponse.json({ ok: true });
}
