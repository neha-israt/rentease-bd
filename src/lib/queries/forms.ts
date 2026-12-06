import type { Db } from "@/lib/db";
import type { TenantPropertyOption } from "@/components/tenants/tenant-form-dialog";

/** Properties + rooms shaped for the tenant form. */
export function tenantPropertyOptions(db: Db, landlordId: string): TenantPropertyOption[] {
  const properties = db
    .prepare("SELECT id, name FROM properties WHERE landlord_id = ? AND archived = 0 ORDER BY name")
    .all(landlordId) as { id: string; name: string }[];
  const roomsStmt = db.prepare(
    "SELECT id, name, monthly_rent_paisa FROM rooms WHERE property_id = ? ORDER BY name",
  );
  return properties.map((p) => ({
    ...p,
    rooms: roomsStmt.all(p.id) as { id: string; name: string; monthly_rent_paisa: number }[],
  }));
}
