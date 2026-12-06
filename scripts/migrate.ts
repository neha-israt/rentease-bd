/**
 * Create or reset the SQLite database.
 *
 *   npm run db:migrate          # create tables if missing (safe)
 *   npm run db:migrate -- --reset   # delete the database file and recreate
 */
import { createDatabase, databasePath, resetDatabase } from "@/lib/db";

const reset = process.argv.includes("--reset");
const file = databasePath();

const db = reset ? resetDatabase(file) : createDatabase(file);

const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all() as { name: string }[];

console.log(`Database ready at ${file}`);
console.log(`Tables (${tables.length}): ${tables.map((t) => t.name).join(", ")}`);
if (reset) console.log("Existing data was removed (--reset). Run `npm run db:seed` to load demo data.");
db.close();
