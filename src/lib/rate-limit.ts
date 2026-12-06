import type { Db } from "@/lib/db";

type Bucket = { count: number; reset_at: number };

/**
 * Fixed-window rate limiter backed by SQLite, so counts survive process restarts
 * and are shared by every process using the same database file. Single-node
 * only; a multi-node deployment must move this to a shared store (Redis).
 *
 * The read + write happen in one transaction, so concurrent requests cannot
 * both observe a stale count.
 */
export function rateLimitWithDb(db: Db, key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const tx = db.transaction((): boolean => {
    const row = db
      .prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?")
      .get(key) as Bucket | undefined;

    if (!row || row.reset_at <= now) {
      db.prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`,
      ).run(key, now + windowMs);
      return true;
    }
    if (row.count >= limit) return false;
    db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").run(key);
    return true;
  });

  const allowed = tx();
  // Opportunistic cleanup so the table cannot grow without bound.
  if (Math.random() < 0.01) {
    db.prepare("DELETE FROM rate_limits WHERE reset_at < ?").run(now);
  }
  return allowed;
}
