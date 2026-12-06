import { describe, expect, it } from "vitest";
import { getBillDetail, listBills } from "@/lib/queries/bills";
import { dashboardStats } from "@/lib/queries/dashboard";
import { listProperties } from "@/lib/services/properties";
import { reviewSubmission, submitPayment } from "@/lib/services/payments";
import { todayDhaka } from "@/lib/dates";
import { addExpense, billIdFor, createTestDb, generateAndPublish, seedLandlord, type Fixture } from "./helpers";

const MONTH = "2030-01";

async function twoLandlords(): Promise<{ db: ReturnType<typeof createTestDb>; a: Fixture; b: Fixture }> {
  const db = createTestDb();
  const a = { db, ...seedLandlord(db, { name: "Alpha" }) };
  const b = { db, ...seedLandlord(db, { name: "Beta" }) };
  addExpense(db, {
    propertyId: a.propertyId,
    createdBy: a.landlordUserId,
    month: MONTH,
    amountPaisa: 400_000,
  });
  await generateAndPublish(a, MONTH);
  return { db, a, b };
}

describe("tenant isolation", () => {
  it("allows a tenant to read only their own bill", async () => {
    const { db, a } = await twoLandlords();
    const billA = billIdFor(db, a.tenants[0].id, MONTH);

    const own = getBillDetail(db, billA, { tenantId: a.tenants[0].id });
    expect(own.bill.id).toBe(billA);
    expect(own.payments).toHaveLength(0);

    expect(() => getBillDetail(db, billA, { tenantId: a.tenants[1].id })).toThrow(/cannot access/i);
  });

  it("requires an explicit landlord or tenant scope to read a bill", async () => {
    const { db, a } = await twoLandlords();
    const billA = billIdFor(db, a.tenants[0].id, MONTH);
    expect(() => getBillDetail(db, billA, {})).toThrow(/access denied/i);
  });

  it("blocks another tenant from submitting proof for someone else's bill", async () => {
    const { db, a } = await twoLandlords();
    const billA = billIdFor(db, a.tenants[0].id, MONTH);

    await expect(
      submitPayment(db, {
        userId: a.tenants[1].userId,
        billId: billA,
        amountPaisa: 100_000,
        method: "bkash",
        transactionId: "TRX-CROSS-TENANT",
        paymentDate: todayDhaka(),
        screenshotPath: null,
      }),
    ).rejects.toThrow(/cannot submit/i);
  });
});

describe("dashboard stats", () => {
  it("counts distinct rooms, not assignment rows, when a room holds multiple tenants", () => {
    const db = createTestDb();
    const fixture = seedLandlord(db, { name: "Stats" });

    // The fixture has one room with two active tenants.
    const stats = dashboardStats(db, fixture.landlordId, MONTH);
    expect(stats.activeTenants).toBe(2);
    expect(stats.totalRooms).toBe(1);
    expect(stats.occupiedRooms).toBe(1);
  });
});

describe("landlord isolation", () => {
  it("scopes bill lists and property lists to the owning landlord", async () => {
    const { db, a, b } = await twoLandlords();

    expect(listBills(db, a.landlordId)).toHaveLength(2);
    expect(listBills(db, b.landlordId)).toHaveLength(0);

    const propertiesA = listProperties(db, a.landlordId);
    const propertiesB = listProperties(db, b.landlordId);
    expect(propertiesA).toHaveLength(1);
    expect(propertiesB).toHaveLength(1);
    expect(propertiesB[0].id).not.toBe(propertiesA[0].id);
    expect(propertiesB[0].id).toBe(b.propertyId);
  });

  it("blocks another landlord from reading or reviewing a bill", async () => {
    const { db, a, b } = await twoLandlords();
    const billA = billIdFor(db, a.tenants[0].id, MONTH);

    expect(() => getBillDetail(db, billA, { landlordId: b.landlordId })).toThrow(/cannot access/i);

    const submitted = await submitPayment(db, {
      userId: a.tenants[0].userId,
      billId: billA,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "TRX-CROSS-LANDLORD",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });

    await expect(
      reviewSubmission(db, {
        landlordId: b.landlordId,
        actorUserId: b.landlordUserId,
        submissionId: submitted.submissionId,
        action: "approve",
      }),
    ).rejects.toThrow(/cannot review/i);

    // The legitimate landlord can still review it.
    const approved = await reviewSubmission(db, {
      landlordId: a.landlordId,
      actorUserId: a.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });
    expect(approved.status).toBe("approved");
  });
});
