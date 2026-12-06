import { getDb } from "@/lib/db";
import { handleApiError, enforceRateLimit } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/api";
import { readScreenshot } from "@/lib/uploads";
import { getTenantByUserId, getLandlordByUserId } from "@/lib/auth/session";

type Ctx = { params: Promise<{ filename: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { user } = await requireApiUser();
    enforceRateLimit(`upload-read:${user.id}`, 240, 60_000);
    const { filename } = await ctx.params;
    const db = getDb();
    const submission = db
      .prepare(
        `SELECT ps.tenant_id, b.landlord_id FROM payment_submissions ps
         JOIN bills b ON b.id = ps.bill_id WHERE ps.screenshot_path = ?`,
      )
      .get(filename) as { tenant_id: string; landlord_id: string } | undefined;
    if (!submission) return new Response("Not found", { status: 404 });

    const tenant = getTenantByUserId(user.id);
    const landlord = getLandlordByUserId(user.id);
    const allowed =
      (tenant && tenant.id === submission.tenant_id) ||
      (landlord && landlord.id === submission.landlord_id);
    if (!allowed) return new Response("Forbidden", { status: 403 });

    const file = await readScreenshot(filename);
    if (!file) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(file.data), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
