export interface ContactMessage { name: string; email: string; subject: string; message: string; }
export function validateContact(body: unknown): { contact: ContactMessage; error?: never; spam: boolean } | { error: string; contact?: never; spam?: never } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Invalid request." };
  const value = body as Record<string, unknown>;
  if (typeof value.website === "string" && value.website.trim()) return { contact: { name: "", email: "", subject: "", message: "" }, spam: true };
  const limits = { name: 120, email: 254, subject: 160, message: 4000 };
  for (const [key, limit] of Object.entries(limits)) {
    if (typeof value[key] !== "string" || value[key].trim().length > limit) return { error: `Please enter a valid ${key} (${limit} characters maximum).` };
  }
  const contact = Object.fromEntries(Object.keys(limits).map(key => [key, (value[key] as string).trim()])) as unknown as ContactMessage;
  if (!contact.name || /[\r\n\x00-\x1f]/.test(contact.name)) return { error: "Please enter your name." };
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contact.email)) return { error: "Please enter a valid email address." };
  if (!contact.subject || /[\r\n\x00-\x1f]/.test(contact.subject)) return { error: "Please enter a subject on one line." };
  if (contact.message.length < 5 || /\x00/.test(contact.message)) return { error: "Please add a message of at least 5 characters." };
  return { contact, spam: false };
}
export function contactMailPayload(contact: ContactMessage, from: string, to: string) {
  return {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: from, name: "Doobie website" },
    reply_to: { email: contact.email, name: contact.name },
    subject: `Website contact: ${contact.subject}`,
    content: [{ type: "text/plain", value: `New message from the Doobie contact page\n\nName: ${contact.name}\nEmail: ${contact.email}\nSubject: ${contact.subject}\n\n${contact.message}` }],
    categories: ["website-contact"],
    tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
  };
}
export async function sendContactEmail(contact: ContactMessage, config: { key?: string; from: string; to: string }, transport: typeof fetch = fetch) {
  if (!config.key || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(config.from) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(config.to)) throw new Error("contact_mail_configuration");
  const response = await transport("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json" },
    body: JSON.stringify(contactMailPayload(contact, config.from, config.to)),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status !== 202) {
    console.error("[contact-mail] SendGrid rejected message", { status: response.status });
    throw new Error("contact_mail_rejected");
  }
  return { accepted: true as const, messageId: response.headers.get("x-message-id") };
}
