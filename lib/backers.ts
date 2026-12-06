/**
 * Symbolic Founding Shares system.
 *
 * IMPORTANT LEGAL DISCLAIMER (enforced in UI + API):
 * These "Founding Shares" are a symbolic, commemorative reward.
 * They confer NO equity, ownership, shares, dividends, voting rights,
 * or any security interest in Doobie Drone Deliveries or any entity.
 * This is a game-like loyalty / community system only.
 */

export const TOTAL_SHARES = 2_000_000;

export interface Backer {
  email: string;
  name?: string;
  shares: number; // symbolic only
  createdAt: string;
  updatedAt: string;
}

/**
 * In-memory + file-backed store for demo purposes.
 * In production replace with a real database (Supabase, Postgres, etc.).
 */
import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), ".backers");
const DATA_FILE = path.join(DATA_DIR, "store.json");

interface Store {
  backers: Record<string, Backer>;
  payments: string[];
}

// Exclusive filesystem lock coordinates workers sharing the same persistent disk.
async function withStore<T>(fn: (store: Store) => Promise<T>): Promise<T> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const lock = path.join(DATA_DIR, "store.lock");
  const handle = await fs.open(lock, "wx");
  try {
    let store: Store;
    try {
      store = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      let legacy: Record<string, Backer> = {};
      try {
        legacy = JSON.parse(await fs.readFile(path.join(DATA_DIR, "backers.json"), "utf8"));
      } catch (legacyError) {
        if ((legacyError as NodeJS.ErrnoException).code !== "ENOENT") throw legacyError;
      }
      store = { backers: legacy, payments: [] };
    }
    return await fn(store);
  } finally {
    await handle.close();
    await fs.unlink(lock);
  }
}

export async function getBacker(email: string): Promise<Backer | null> {
  return withStore(async (store) => Object.prototype.hasOwnProperty.call(store.backers, email.toLowerCase()) ? store.backers[email.toLowerCase()] : null);
}

/** Persist the receipt and its credit atomically; duplicate Stripe deliveries are harmless. */
export async function creditPayment(email: string, amount: number, sessionId: string): Promise<boolean> {
  if (!Number.isSafeInteger(amount) || amount <= 0 || !sessionId) throw new Error("Invalid payment credit");
  return withStore(async (store) => {
    if (store.payments.includes(sessionId)) return false;
    const key = email.trim().toLowerCase();
    const existing = Object.prototype.hasOwnProperty.call(store.backers, key) ? store.backers[key] : undefined;
    const now = new Date().toISOString();
    store.backers[key] = {
      ...existing,
      email: key,
      shares: (existing?.shares ?? 0) + amount,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    store.payments.push(sessionId);
    const temporary = `${DATA_FILE}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(store, null, 2), "utf8");
    await fs.rename(temporary, DATA_FILE);
    return true;
  });
}

export function sharesToPercent(shares: number): string {
  const pct = (shares / TOTAL_SHARES) * 100;
  return pct < 0.01 ? "<0.01%" : `${pct.toFixed(2)}%`;
}
