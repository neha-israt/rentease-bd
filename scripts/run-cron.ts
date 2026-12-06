/**
 * Run the server-side scheduled jobs from a local cron daemon, systemd timer
 * or container scheduler.
 *
 *   npm run cron:monthly              # generate this month's draft bills
 *   npm run cron:monthly -- 2026-12    # generate a specific month
 *   npm run cron:reminders            # due-soon + overdue reminders
 *
 * In production you can call the equivalent HTTP endpoints instead:
 *   GET /api/cron/monthly-bills
 *   GET /api/cron/reminders
 * Both require `Authorization: Bearer $CRON_SECRET`.
 */
import { getDb } from "@/lib/db";
import { currentMonth, isValidMonth } from "@/lib/dates";
import { runMonthlyBillGeneration, runReminders } from "@/lib/services/reminders";

async function main(): Promise<void> {
  const job = process.argv[2];
  const db = getDb();

  try {
    if (job === "monthly") {
      const month = process.argv[3] || currentMonth();
      if (!isValidMonth(month)) {
        throw new Error(`Invalid month "${month}". Expected YYYY-MM.`);
      }
      const result = await runMonthlyBillGeneration(db, month);
      console.log(JSON.stringify(result, null, 2));
      if (result.errors.length > 0) process.exitCode = 1;
      return;
    }

    if (job === "reminders") {
      const result = await runReminders(db);
      console.log(JSON.stringify(result, null, 2));
      if (result.errors.length > 0) process.exitCode = 1;
      return;
    }

    console.error("Usage: tsx scripts/run-cron.ts <monthly|reminders> [YYYY-MM]");
    process.exitCode = 1;
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
