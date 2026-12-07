/** Best-effort per-instance abuse protection; honeypot and validation also apply. */
const attempts = new Map<string, { count: number; reset: number }>();
const windowMs = 10 * 60 * 1000;
export function allowContact(key: string, now = Date.now()) {
  for (const [id, entry] of attempts) if (entry.reset <= now) attempts.delete(id);
  const entry = attempts.get(key);
  if (entry) {
    if (entry.count >= 5) return false;
    entry.count++;
    return true;
  }
  if (attempts.size >= 10000) return false;
  attempts.set(key, { count: 1, reset: now + windowMs });
  return true;
}
