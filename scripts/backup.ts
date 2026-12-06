/**
 * Online SQLite backup.
 *
 *   npm run db:backup                 # -> data/backups/rentease-YYYYMMDD-HHmmss.db
 *   npm run db:backup -- --keep=14    # prune older backups, keeping the newest 14
 *
 * Uses SQLite's online backup API, so it is safe while the app is running and
 * produces a consistent snapshot including the WAL contents.
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { databasePath } from "@/lib/db";

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function keepCount(): number {
  const arg = process.argv.find((a) => a.startsWith("--keep="));
  if (!arg) return 0;
  const n = Number(arg.slice("--keep=".length));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

async function main() {
  const source = databasePath();
  if (!fs.existsSync(source)) {
    console.error(`Database not found at ${source}`);
    process.exitCode = 1;
    return;
  }

  const backupDir = path.resolve(process.cwd(), process.env.BACKUP_DIR || "./data/backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const destination = path.join(backupDir, `rentease-${timestamp()}.db`);

  const db = new Database(source, { readonly: true, fileMustExist: true });
  try {
    await db.backup(destination);
  } finally {
    db.close();
  }

  const size = fs.statSync(destination).size;
  console.log(`Backup written: ${destination} (${(size / 1024).toFixed(1)} KB)`);
  console.log("Uploads are separate; back up UPLOAD_DIR as well (default ./data/uploads).");

  const keep = keepCount();
  if (keep > 0) {
    const backups = fs
      .readdirSync(backupDir)
      .filter((f) => /^rentease-\d{8}-\d{6}\.db$/.test(f))
      .sort()
      .reverse();
    for (const old of backups.slice(keep)) {
      fs.unlinkSync(path.join(backupDir, old));
      console.log(`Pruned old backup: ${old}`);
    }
  }
}

main().catch((error) => {
  console.error("Backup failed:", error);
  process.exitCode = 1;
});
