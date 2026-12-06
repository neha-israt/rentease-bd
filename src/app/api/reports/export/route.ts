import { getDb } from "@/lib/db";
import { ApiError, enforceRateLimit, handleApiError } from "@/lib/api";
import { requireApiLandlord } from "@/lib/auth/api";
import { buildMonthlyCsv } from "@/lib/queries/reports";
import { currentMonth, isValidMonth, monthLabel } from "@/lib/dates";

export async function GET(req: Request) {
  try {
    const { landlord } = await requireApiLandlord();
    enforceRateLimit(`report-export:${landlord.id}`, 30, 60_000);
    const url = new URL(req.url);
    const month = url.searchParams.get("month") || currentMonth();
    if (!isValidMonth(month)) throw new ApiError("Invalid month", 400);
    const propertyId = url.searchParams.get("property") || undefined;
    const csv = buildMonthlyCsv(getDb(), landlord.id, month, propertyId);
    const filename = `rentease-report-${month}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Report-Month": monthLabel(month),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
