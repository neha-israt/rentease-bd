import { getDb } from "@/lib/db";
import { handleApiError, jsonOk } from "@/lib/api";
import { verifyCronSecret } from "@/lib/cron-auth";
import { runMonthlyBillGeneration } from "@/lib/services/reminders";
import { currentMonth, isValidMonth } from "@/lib/dates";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  try {
    verifyCronSecret(req);
    const url = new URL(req.url);
    const month = url.searchParams.get("month") || currentMonth();
    if (!isValidMonth(month)) return jsonOk({ error: "Invalid month" }, 400);
    const result = await runMonthlyBillGeneration(getDb(), month);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: Request) {
  return run(req);
}

export async function POST(req: Request) {
  return run(req);
}
