import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
export interface LidarReceipt { sessionId: string; tierId: string; amountCents: number; currency: string; email: string | null; receivedAt: string; }
/** Stripe is the payment ledger; this private receipt is for campaign reconciliation. */
export async function recordLidarPayment(receipt: LidarReceipt): Promise<boolean> {
  if (!/^cs_[a-zA-Z0-9_]+$/.test(receipt.sessionId)) throw new Error("Invalid session ID");
  const directory = path.join(process.cwd(), ".leads", "lidar-payments");
  await fs.mkdir(directory, { recursive: true });
  const temporary = path.join(directory, `${receipt.sessionId}.${randomUUID()}.tmp`);
  try {
    // Publish only a complete receipt. A failed write must never make retries
    // believe this payment has already been recorded.
    await fs.writeFile(temporary, JSON.stringify(receipt), { encoding: "utf8", flag: "wx" });
    await fs.link(temporary, path.join(directory, `${receipt.sessionId}.json`));
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw err;
  } finally {
    await fs.rm(temporary, { force: true });
  }
}
