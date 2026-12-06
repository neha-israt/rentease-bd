import { timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api";

export function verifyCronSecret(req: Request): void {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    throw new ApiError("Cron is not configured. Set CRON_SECRET to enable scheduled jobs.", 503);
  }
  const auth = req.headers.get("authorization");
  const header = req.headers.get("x-cron-secret");
  const provided = auth?.startsWith("Bearer ") ? auth.slice(7) : header;
  if (!provided) throw new ApiError("Missing cron credentials", 401);
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ApiError("Invalid cron credentials", 401);
  }
}
