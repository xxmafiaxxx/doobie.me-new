import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { database, transaction } from "./db.ts";

const derive = promisify(scrypt);
export const SESSION_COOKIE = "doobie_fleet";
export const SESSION_AGE = 60 * 60 * 12;
export const newToken = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export class FleetError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export function sameSecret(a: string, b: string) {
  return timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
}

export function text(value: unknown, label: string, max = 120): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new FleetError(`${label} is required (up to ${max} characters).`);
  return value.trim();
}

export function emailAddress(value: unknown) {
  const email = text(value, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FleetError("Enter a valid email address.");
  return email;
}

export async function hashPassword(value: unknown) {
  if (typeof value !== "string" || value.length < 12 || value.length > 128) throw new FleetError("Use a password between 12 and 128 characters.");
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(value, salt, 64) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

export async function checkPassword(value: unknown, stored: string) {
  if (typeof value !== "string" || value.length > 128) return false;
  const [salt, expected] = stored.split(":");
  const actual = await derive(value, salt, 64) as Buffer;
  const expectedBuffer = Buffer.from(expected, "hex");
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
}

export function rateLimit(key: string, limit: number, windowMs = 15 * 60 * 1000) {
  transaction(() => {
    const db = database();
    const now = Date.now();
    db.prepare("DELETE FROM rate_limits WHERE reset_at < ?").run(now);
    db.prepare(`INSERT INTO rate_limits(key,attempts,reset_at) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET attempts=attempts+1`).run(digest(key), now + windowMs);
    const row = db.prepare("SELECT attempts FROM rate_limits WHERE key=?").get(digest(key))!;
    if (Number(row.attempts) > limit) throw new FleetError("Too many attempts. Try again later.", 429);
  });
}
