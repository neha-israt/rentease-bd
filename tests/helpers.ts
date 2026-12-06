import { randomUUID } from "node:crypto";
import { createDatabase, type Db } from "@/lib/db";
import { generateBillsForProperty, publishBillsForProperty } from "@/lib/services/billing";
import type { ExpenseCategory } from "@/lib/constants";

export type TestTenant = {
  id: string;
  userId: string;
  name: string;
  rentPaisa: number;
  roomId: string;
};

export type LandlordFixture = {
  landlordId: string;
  landlordUserId: string;
  propertyId: string;
  roomId: string;
  tenants: [TestTenant, TestTenant];
};

export type Fixture = LandlordFixture & { db: Db };

export function createTestDb(): Db {
  return createDatabase(":memory:");
}

/**
 * Create one landlord with a single property, one room and two tenants.
 * Notification channels are disabled so tests never attempt outbound delivery.
 */
export function seedLandlord(
  db: Db,
  opts: { name?: string; rentA?: number; rentB?: number } = {},
): LandlordFixture {
  const suffix = randomUUID().slice(0, 8);
  const landlordUserId = randomUUID();
  const landlordId = randomUUID();
  const propertyId = randomUUID();
  const roomId = randomUUID();
  const rentA = opts.rentA ?? 500_000;
  const rentB = opts.rentB ?? 600_000;
  const label = opts.name ?? "Test";

  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, phone, role, is_demo)
     VALUES (?, ?, 'x', ?, ?, 'landlord', 0)`,
  ).run(landlordUserId, `landlord-${suffix}@test.local`, `${label} Landlord`, "+8801700000000");

  db.prepare(
    `INSERT INTO landlords (id, user_id, business_name, phone, is_demo)
     VALUES (?, ?, ?, ?, 0)`,
  ).run(landlordId, landlordUserId, `${label} Properties`, "+8801700000000");

  db.prepare(
    `INSERT INTO landlord_settings
       (landlord_id, due_day, reminder_days_before, auto_generate_bills, auto_publish_bills,
        email_enabled, sms_enabled, whatsapp_enabled, templates_json)
     VALUES (?, 10, 3, 0, 0, 0, 0, 0, '{}')`,
  ).run(landlordId);

  db.prepare(
    `INSERT INTO properties
       (id, landlord_id, name, address, floors, property_type, description, is_demo, archived)
     VALUES (?, ?, ?, 'Dhaka', 1, 'apartment', NULL, 0, 0)`,
  ).run(propertyId, landlordId, `${label} House`);

  db.prepare(
    `INSERT INTO rooms (id, property_id, name, monthly_rent_paisa, description)
     VALUES (?, ?, '101', ?, NULL)`,
  ).run(roomId, propertyId, rentA + rentB);

  function addTenant(name: string, rentPaisa: number): TestTenant {
    const userId = randomUUID();
    const tenantId = randomUUID();
    db.prepare(
      `INSERT INTO users (id, email, password_hash, name, phone, role, is_demo)
       VALUES (?, ?, 'x', ?, ?, 'tenant', 0)`,
    ).run(userId, `tenant-${randomUUID().slice(0, 8)}@test.local`, name, "+8801711000000");
    db.prepare(
      `INSERT INTO tenants
         (id, landlord_id, user_id, full_name, phone, email, monthly_rent_paisa, move_in_date, status, is_demo)
       VALUES (?, ?, ?, ?, '+8801711000000', ?, ?, '2020-01-01', 'active', 0)`,
    ).run(tenantId, landlordId, userId, name, `${name.toLowerCase().replace(/\s+/g, ".")}@test.local`, rentPaisa);
    db.prepare(
      `INSERT INTO tenant_assignments (id, tenant_id, room_id, start_date, end_date, is_active)
       VALUES (?, ?, ?, '2020-01-01', NULL, 1)`,
    ).run(randomUUID(), tenantId, roomId);
    return { id: tenantId, userId, name, rentPaisa, roomId };
  }

  return {
    landlordId,
    landlordUserId,
    propertyId,
    roomId,
    tenants: [addTenant(`${label} Tenant A`, rentA), addTenant(`${label} Tenant B`, rentB)],
  };
}

export function createFixture(opts: { name?: string; rentA?: number; rentB?: number } = {}): Fixture {
  const db = createTestDb();
  return { db, ...seedLandlord(db, opts) };
}

export function addExpense(
  db: Db,
  input: {
    propertyId: string;
    createdBy: string;
    month: string;
    category?: ExpenseCategory;
    label?: string;
    amountPaisa: number;
    allocationMethod?: "equal" | "custom";
    allocations?: Array<{ tenantId: string; amountPaisa: number }>;
  },
): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO monthly_expenses
       (id, property_id, month, category, label, amount_paisa, allocation_method, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(
    id,
    input.propertyId,
    input.month,
    input.category ?? "electricity",
    input.label ?? "Electricity bill",
    input.amountPaisa,
    input.allocationMethod ?? "equal",
    input.createdBy,
  );
  if (input.allocationMethod === "custom") {
    const stmt = db.prepare(
      "INSERT INTO expense_allocations (id, expense_id, tenant_id, amount_paisa) VALUES (?, ?, ?, ?)",
    );
    for (const allocation of input.allocations ?? []) {
      stmt.run(randomUUID(), id, allocation.tenantId, allocation.amountPaisa);
    }
  }
  return id;
}

export async function generateAndPublish(fixture: Fixture, month: string): Promise<string[]> {
  const generated = await generateBillsForProperty(fixture.db, {
    landlordId: fixture.landlordId,
    actorUserId: fixture.landlordUserId,
    propertyId: fixture.propertyId,
    month,
    notifyLandlord: false,
  });
  await publishBillsForProperty(fixture.db, {
    landlordId: fixture.landlordId,
    actorUserId: fixture.landlordUserId,
    propertyId: fixture.propertyId,
    month,
  });
  return generated.billIds;
}

export function billIdFor(db: Db, tenantId: string, month: string): string {
  const row = db.prepare("SELECT id FROM bills WHERE tenant_id = ? AND month = ?").get(tenantId, month) as
    | { id: string }
    | undefined;
  if (!row) throw new Error(`No bill for tenant ${tenantId} in ${month}`);
  return row.id;
}

export function getBill(
  db: Db,
  billId: string,
): {
  id: string;
  total_paisa: number;
  paid_paisa: number;
  status: string;
  due_date: string;
  published_at: string | null;
} {
  return db
    .prepare("SELECT id, total_paisa, paid_paisa, status, due_date, published_at FROM bills WHERE id = ?")
    .get(billId) as {
    id: string;
    total_paisa: number;
    paid_paisa: number;
    status: string;
    due_date: string;
    published_at: string | null;
  };
}
