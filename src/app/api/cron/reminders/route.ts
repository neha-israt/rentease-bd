import { getDb } from "@/lib/db";
import { handleApiError, jsonOk } from "@/lib/api";
import { verifyCronSecret } from "@/lib/cron-auth";
import { runReminders } from "@/lib/services/reminders";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  try {
    verifyCronSecret(req);
    const result = await runReminders(getDb());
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
