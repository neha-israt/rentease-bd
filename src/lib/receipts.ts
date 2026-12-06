import type { Db } from "@/lib/db";

/**
 * Allocate the next receipt number.
 *
 * The counter row is updated inside the caller's transaction, so two concurrent
 * approvals cannot receive the same number. Numbers are global and monotonic:
 * `RE-<year>-000123`. A rolled-back transaction also rolls back the counter, so
 * gaps only occur if rows are removed manually (which the ledger trigger blocks).
 */
export function allocateReceiptNo(db: Db, paidAt: string): string {
  const year = /^\d{4}/.test(paidAt) ? paidAt.slice(0, 4) : new Date().toISOString().slice(0, 4);
  const row = db
    .prepare(
      `INSERT INTO counters (name, value) VALUES ('receipt_no', 1)
       ON CONFLICT(name) DO UPDATE SET value = value + 1
       RETURNING value`,
    )
    .get() as { value: number };
  return `RE-${year}-${String(row.value).padStart(6, "0")}`;
}
