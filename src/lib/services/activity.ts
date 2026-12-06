import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";

export function logActivity(
  db: Db,
  input: {
    actorUserId?: string | null;
    landlordId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
    ip?: string | null;
  },
): void {
  db.prepare(
    `INSERT INTO activity_logs (id, actor_user_id, landlord_id, action, entity_type, entity_id, metadata, ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    input.actorUserId ?? null,
    input.landlordId ?? null,
    input.action,
    input.entityType,
    input.entityId ?? null,
    input.metadata ? JSON.stringify(input.metadata) : null,
    input.ip ?? null,
  );
}
