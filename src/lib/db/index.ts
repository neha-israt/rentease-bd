import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL, PAYMENTS_IMMUTABLE_UPDATE_TRIGGER } from "./schema";
import { allocateReceiptNo } from "@/lib/receipts";

const globalForDb = globalThis as unknown as { __renteaseDb?: Database.Database };

/**
 * Bump when a new additive migration is added below. `user_version` is stored
 * inside the database file, so existing installs upgrade in place without a
 * destructive reset. Every statement in SCHEMA_SQL is `IF NOT EXISTS`, which
 * keeps the baseline safe to re-run.
 */
export const SCHEMA_VERSION = 4;

export function databasePath(): string {
  return path.resolve(process.cwd(), process.env.DATABASE_PATH || "./data/rentease.db");
}

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some(
    (row) => row.name === column,
  );
}

function backfillReceiptNumbers(db: Database.Database): void {
  const rows = db
    .prepare("SELECT id, paid_at FROM payments WHERE receipt_no IS NULL ORDER BY created_at, id")
    .all() as { id: string; paid_at: string }[];
  const update = db.prepare("UPDATE payments SET receipt_no = ? WHERE id = ?");
  for (const row of rows) update.run(allocateReceiptNo(db, row.paid_at), row.id);
}

function migrate(db: Database.Database): void {
  db.exec(SCHEMA_SQL);
  const current = db.pragma("user_version", { simple: true }) as number;

  // v2 — receipt numbers for the immutable payment ledger.
  if (current < 2) {
    db.transaction(() => {
      if (!hasColumn(db, "payments", "receipt_no")) {
        db.exec("ALTER TABLE payments ADD COLUMN receipt_no TEXT");
      }
      db.exec(
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_receipt_no ON payments(receipt_no) WHERE receipt_no IS NOT NULL",
      );
      // Backfilling needs to UPDATE old rows, which the immutability trigger
      // normally blocks. Drop it inside the transaction and recreate it after.
      db.exec("DROP TRIGGER IF EXISTS payments_immutable_update");
      backfillReceiptNumbers(db);
      db.exec(PAYMENTS_IMMUTABLE_UPDATE_TRIGGER);
      db.pragma("user_version = 2");
    })();
  }

  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_receipt_no ON payments(receipt_no) WHERE receipt_no IS NOT NULL",
  );

  // v3 — track whether each user has completed the guided tour. Existing users
  // start unset so they see the tour once after this release.
  if (current < 3) {
    db.transaction(() => {
      if (!hasColumn(db, "users", "onboarding_completed_at")) {
        db.exec("ALTER TABLE users ADD COLUMN onboarding_completed_at TEXT");
      }
      db.pragma("user_version = 3");
    })();
  }

  // v4 — per-user interface language. Landlord screens remain English; the
  // tenant portal uses this to render Bangla or English.
  if (current < 4) {
    db.transaction(() => {
      if (!hasColumn(db, "users", "locale")) {
        db.exec("ALTER TABLE users ADD COLUMN locale TEXT NOT NULL DEFAULT 'en'");
      }
      db.pragma("user_version = 4");
    })();
  }

  if (current < SCHEMA_VERSION) {
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  }
}

export function createDatabase(filePath = databasePath()): Database.Database {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new Database(filePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  // Keep the database readable only by the application user.
  if (filePath !== ":memory:") {
    try {
      fs.chmodSync(filePath, 0o600);
    } catch {
      // Best effort (e.g. filesystems that do not support chmod).
    }
  }
  return db;
}

export function getDb(): Database.Database {
  if (!globalForDb.__renteaseDb) {
    globalForDb.__renteaseDb = createDatabase();
  }
  return globalForDb.__renteaseDb;
}

export function closeDb(): void {
  if (globalForDb.__renteaseDb) {
    globalForDb.__renteaseDb.close();
    globalForDb.__renteaseDb = undefined;
  }
}

/** Used by tests and scripts to start from a clean database. */
export function resetDatabase(filePath: string): Database.Database {
  closeDb();
  for (const suffix of ["", "-wal", "-shm"]) {
    const f = `${filePath}${suffix}`;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  const db = createDatabase(filePath);
  globalForDb.__renteaseDb = db;
  return db;
}

export type Db = Database.Database;
