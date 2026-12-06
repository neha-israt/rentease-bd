import { describe, expect, it } from "vitest";
import { BillingError, calculateBills, type ExpenseInput, type BillTenantInput } from "@/lib/billing/engine";
import { splitEqually } from "@/lib/money";
import { addExpense, createFixture, generateAndPublish } from "./helpers";

const tenants: BillTenantInput[] = [
  { id: "tenant-a", name: "Tenant A", roomId: "room-1", roomName: "101", rentPaisa: 500_000 },
  { id: "tenant-b", name: "Tenant B", roomId: "room-1", roomName: "101", rentPaisa: 600_000 },
];

const equalElectricity: ExpenseInput = {
  id: "expense-1",
  category: "electricity",
  label: "Electricity",
  amountPaisa: 400_000,
  allocationMethod: "equal",
  customAllocations: [],
};

describe("splitEqually", () => {
  it("distributes the paisa remainder deterministically and preserves the total", () => {
    const shares = splitEqually(100, ["c", "a", "b"]);
    expect(shares.a).toBe(34);
    expect(shares.b).toBe(33);
    expect(shares.c).toBe(33);
    expect(shares.a + shares.b + shares.c).toBe(100);
  });

  it("returns no shares when there are no tenants", () => {
    expect(splitEqually(500, [])).toEqual({});
  });

  it("rejects negative or non-integer amounts", () => {
    expect(() => splitEqually(-1, ["a"])).toThrow();
    expect(() => splitEqually(1.5, ["a"])).toThrow();
  });
});

describe("calculateBills", () => {
  it("adds rent and equal-split utilities without losing paisa", () => {
    const result = calculateBills({ month: "2026-11", tenants, expenses: [equalElectricity] });
    const a = result.tenants.find((t) => t.tenant.id === "tenant-a")!;
    const b = result.tenants.find((t) => t.tenant.id === "tenant-b")!;

    expect(a.rentPaisa).toBe(500_000);
    expect(a.categoryTotals.electricity).toBe(200_000);
    expect(a.totalPaisa).toBe(700_000);
    expect(b.totalPaisa).toBe(800_000);
    expect(result.snapshot.totals.totalPaisa).toBe(1_500_000);
    expect(result.snapshot.totals.utilitiesPaisa).toBe(400_000);
  });

  it("carries a previous outstanding balance into the new bill", () => {
    const result = calculateBills({
      month: "2026-11",
      tenants,
      expenses: [equalElectricity],
      previousDueByTenant: { "tenant-a": 380_000 },
    });
    const a = result.tenants.find((t) => t.tenant.id === "tenant-a")!;

    expect(a.previousDuePaisa).toBe(380_000);
    expect(a.totalPaisa).toBe(1_080_000);
    expect(a.items.some((item) => item.category === "previous_due")).toBe(true);
    expect(result.snapshot.totals.previousDuePaisa).toBe(380_000);
  });

  it("rejects custom allocations that do not add up to the expense total", () => {
    const custom: ExpenseInput = {
      ...equalElectricity,
      allocationMethod: "custom",
      customAllocations: [{ tenantId: "tenant-a", amountPaisa: 100_000 }],
    };
    expect(() => calculateBills({ month: "2026-11", tenants, expenses: [custom] })).toThrow(BillingError);
  });

  it("rejects a custom allocation for a tenant outside the property", () => {
    const custom: ExpenseInput = {
      ...equalElectricity,
      allocationMethod: "custom",
      customAllocations: [{ tenantId: "outsider", amountPaisa: 400_000 }],
    };
    expect(() => calculateBills({ month: "2026-11", tenants, expenses: [custom] })).toThrow(BillingError);
  });

  it("rejects duplicate tenants in one billing run", () => {
    expect(() =>
      calculateBills({
        month: "2026-11",
        tenants: [tenants[0], { ...tenants[0], name: "Duplicate" }],
        expenses: [],
      }),
    ).toThrow(BillingError);
  });
});

describe("bill generation", () => {
  it("prevents duplicate bills for the same tenant and month", async () => {
    const fixture = createFixture();
    const month = "2030-01";
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month,
      amountPaisa: 400_000,
    });

    const first = await generateAndPublish(fixture, month);
    expect(first).toHaveLength(2);

    const { generateBillsForProperty } = await import("@/lib/services/billing");
    const second = await generateBillsForProperty(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      propertyId: fixture.propertyId,
      month,
      notifyLandlord: false,
    });
    expect(second.created).toBe(0);
    expect(second.skipped).toBe(2);

    const count = fixture.db.prepare("SELECT COUNT(*) AS n FROM bills WHERE month = ?").get(month) as { n: number };
    expect(count.n).toBe(2);

    const bill = fixture.db
      .prepare("SELECT total_paisa, status, published_at FROM bills WHERE month = ? AND tenant_id = ?")
      .get(month, fixture.tenants[0].id) as {
      total_paisa: number;
      status: string;
      published_at: string | null;
    };
    expect(bill.published_at).not.toBeNull();
    expect(bill.status).toBe("unpaid");
    expect(bill.total_paisa).toBe(700_000);

    const totals = fixture.db
      .prepare("SELECT COALESCE(SUM(total_paisa), 0) AS total FROM bills WHERE month = ?")
      .get(month) as { total: number };
    expect(totals.total).toBe(1_500_000);
  });

  it("does not create a bill for a tenant who moved in after the month", async () => {
    const fixture = createFixture();
    fixture.db
      .prepare("UPDATE tenants SET move_in_date = '2030-02-15' WHERE id = ?")
      .run(fixture.tenants[0].id);
    const month = "2030-01";
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month,
      amountPaisa: 200_000,
    });

    const billIds = await generateAndPublish(fixture, month);
    expect(billIds).toHaveLength(1);
  });
});
