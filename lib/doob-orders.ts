import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * DOOB sale order ledger. Stripe is the payment ledger; these private receipts
 * track delivery (the on-chain DOOB transfer) per checkout session, with the
 * same atomic write pattern as the LiDAR campaign receipts.
 */

export interface DoobOrderDelivery {
  state: "pending" | "sent" | "failed";
  signature?: string;
  message?: string;
  at?: string;
}

export interface DoobOrder {
  sessionId: string;
  bundleId: string;
  /** Whole DOOB as a decimal string (JSON numbers cannot hold 25M * 10^9 raw units). */
  tokens: string;
  amountCents: number;
  currency: string;
  email: string | null;
  wallet: string;
  receivedAt: string;
  delivery: DoobOrderDelivery;
}

const SESSION_ID = /^cs_[a-zA-Z0-9_]+$/;
const directory = () => path.join(process.cwd(), ".leads", "doob-sales");

function orderPath(sessionId: string): string {
  if (!SESSION_ID.test(sessionId)) throw new Error("Invalid session ID");
  return path.join(directory(), `${sessionId}.json`);
}

/** Returns false when a receipt for this session already exists (webhook replay). */
export async function recordDoobOrder(order: DoobOrder): Promise<boolean> {
  const target = orderPath(order.sessionId);
  await fs.mkdir(directory(), { recursive: true });
  const temporary = path.join(directory(), `${order.sessionId}.${randomUUID()}.tmp`);
  try {
    // Publish only a complete receipt. A failed write must never make retries
    // believe this payment has already been recorded.
    await fs.writeFile(temporary, JSON.stringify(order), { encoding: "utf8", flag: "wx" });
    await fs.link(temporary, target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

export async function readDoobOrder(sessionId: string): Promise<DoobOrder | null> {
  try {
    return JSON.parse(await fs.readFile(orderPath(sessionId), "utf8")) as DoobOrder;
  } catch {
    return null;
  }
}

/** Merge delivery state into an existing receipt; throws when the order is unknown. */
export async function updateDoobDelivery(sessionId: string, delivery: DoobOrderDelivery): Promise<void> {
  const existing = await readDoobOrder(sessionId);
  if (!existing) throw new Error("Unknown DOOB order");
  const updated: DoobOrder = { ...existing, delivery };
  const target = orderPath(sessionId);
  const temporary = path.join(directory(), `${sessionId}.${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporary, JSON.stringify(updated), { encoding: "utf8", flag: "wx" });
    await fs.rename(temporary, target);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}
