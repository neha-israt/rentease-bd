import { describe, expect, it } from "vitest";
import { getTenant, updateTenant } from "@/lib/services/properties";
import { createTestDb, seedLandlord } from "./helpers";

function updateStatus(
  db: ReturnType<typeof createTestDb>,
  fixture: ReturnType<typeof seedLandlord>,
  tenantId: string,
  status: "active" | "inactive",
  roomId: string,
) {
  updateTenant(db, {
    landlordId: fixture.landlordId,
    actorUserId: fixture.landlordUserId,
    tenantId,
    fullName: "Status Tenant",
    phone: "+8801711000000",
    email: null,
    roomId,
    monthlyRentPaisa: 500_000,
    moveInDate: "2020-01-01",
    status,
  });
}

describe("tenant status", () => {
  it("marks a tenant inactive and closes the active room assignment", () => {
    const db = createTestDb();
    const fixture = seedLandlord(db, { name: "Status" });
    const tenant = fixture.tenants[0];

    updateStatus(db, fixture, tenant.id, "inactive", fixture.roomId);

    expect(getTenant(db, fixture.landlordId, tenant.id).status).toBe("inactive");
    const assignments = db
      .prepare("SELECT room_id, is_active FROM tenant_assignments WHERE tenant_id = ?")
      .all(tenant.id) as { room_id: string; is_active: number }[];
    expect(assignments.every((a) => a.is_active === 0)).toBe(true);
  });

  it("re-activates a tenant and starts a new assignment", () => {
    const db = createTestDb();
    const fixture = seedLandlord(db, { name: "Status" });
    const tenant = fixture.tenants[0];

    updateStatus(db, fixture, tenant.id, "inactive", fixture.roomId);
    updateStatus(db, fixture, tenant.id, "active", fixture.roomId);

    expect(getTenant(db, fixture.landlordId, tenant.id).status).toBe("active");
    const active = db
      .prepare("SELECT room_id FROM tenant_assignments WHERE tenant_id = ? AND is_active = 1")
      .get(tenant.id) as { room_id: string } | undefined;
    expect(active?.room_id).toBe(fixture.roomId);
  });

  it("blocks another landlord from changing a tenant's status", () => {
    const db = createTestDb();
    const owner = seedLandlord(db, { name: "Owner" });
    const other = seedLandlord(db, { name: "Other" });
    const tenant = owner.tenants[0];

    expect(() =>
      updateTenant(db, {
        landlordId: other.landlordId,
        actorUserId: other.landlordUserId,
        tenantId: tenant.id,
        fullName: "Hijack",
        phone: "+8801711000000",
        email: null,
        roomId: other.roomId,
        monthlyRentPaisa: 500_000,
        moveInDate: "2020-01-01",
        status: "inactive",
      }),
    ).toThrow(/not found/i);

    expect(getTenant(db, owner.landlordId, tenant.id).status).toBe("active");
  });
});
