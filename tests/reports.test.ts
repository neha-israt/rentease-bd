import { describe, expect, it } from "vitest";
import { buildMonthlyCsv, paymentTransactions } from "@/lib/queries/reports";
import { reviewSubmission, submitPayment } from "@/lib/services/payments";
import { todayDhaka } from "@/lib/dates";
import type { Db } from "@/lib/db";
import type { Fixture } from "./helpers";
import {
  addExpense,
  billIdFor,
  createFixture,
  createTestDb,
  generateAndPublish,
  seedLandlord,
} from "./helpers";

const MONTH = "2030-01";

async function approvePayment(
  fixture: Fixture,
  billId: string,
  tenantIndex: 0 | 1,
  amountPaisa: number,
  transactionId: string,
  method: "bkash" | "nagad" = "bkash",
) {
  const tenant = fixture.tenants[tenantIndex];
  const submitted = await submitPayment(fixture.db, {
    userId: tenant.userId,
    billId,
    amountPaisa,
    method,
    transactionId,
    paymentDate: todayDhaka(),
    screenshotPath: null,
  });
  return reviewSubmission(fixture.db, {
    landlordId: fixture.landlordId,
    actorUserId: fixture.landlordUserId,
    submissionId: submitted.submissionId,
    action: "approve",
  });
}

async function fixtureWithBill(db?: Db): Promise<Fixture> {
  const fixture: Fixture = db ? { db, ...seedLandlord(db, { name: "Alpha" }) } : createFixture({ name: "Alpha" });
  addExpense(fixture.db, {
    propertyId: fixture.propertyId,
    createdBy: fixture.landlordUserId,
    month: MONTH,
    amountPaisa: 400_000,
  });
  await generateAndPublish(fixture, MONTH);
  return fixture;
}

describe("monthly CSV export", () => {
  it("appends payment-level rows with receipt, TrxID and reconciliation totals", async () => {
    const fixture = await fixtureWithBill();
    const billId = billIdFor(fixture.db, fixture.tenants[0].id, MONTH);
    await approvePayment(fixture, billId, 0, 300_000, "TRX-CSV-1");

    const csv = buildMonthlyCsv(fixture.db, fixture.landlordId, MONTH);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Payment transactions");
    expect(csv).toContain(
      "Payment ID,Receipt no.,Bill ID,Tenant,Property,Room,Month,Amount (BDT),Method,TrxID,Paid date,Approved at,Approved by",
    );
    expect(csv).toContain("Alpha Tenant A");
    expect(csv).toContain("Alpha House");
    expect(csv).toContain("101");
    expect(csv).toContain("3000.00");
    expect(csv).toContain("bKash");
    expect(csv).toContain("TRX-CSV-1");
    expect(csv).toContain("Alpha Landlord");
    expect(csv).toContain("Payment rows,Approved total (BDT)");
    expect(csv).toContain("1,3000.00");
  });

  it("only includes approved payments for the selected month", async () => {
    const fixture = await fixtureWithBill();
    const janBill = billIdFor(fixture.db, fixture.tenants[0].id, MONTH);
    await approvePayment(fixture, janBill, 0, 300_000, "TRX-JAN");

    const february = "2030-02";
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month: february,
      amountPaisa: 400_000,
    });
    await generateAndPublish(fixture, february);
    const febBill = billIdFor(fixture.db, fixture.tenants[0].id, february);
    await approvePayment(fixture, febBill, 0, 100_000, "TRX-FEB");

    const csv = buildMonthlyCsv(fixture.db, fixture.landlordId, MONTH);
    expect(csv).toContain("TRX-JAN");
    expect(csv).not.toContain("TRX-FEB");
    expect(csv).toContain("1,3000.00");

    const payments = paymentTransactions(fixture.db, fixture.landlordId, MONTH);
    expect(payments).toHaveLength(1);
    expect(payments[0]?.transaction_id).toBe("TRX-JAN");
  });

  it("filters payments to a single property", async () => {
    const db = createTestDb();
    const alpha = await fixtureWithBill(db);
    const alphaBill = billIdFor(db, alpha.tenants[0].id, MONTH);
    await approvePayment(alpha, alphaBill, 0, 300_000, "TRX-ALPHA");

    const beta: Fixture = { db, ...seedLandlord(db, { name: "Beta" }) };
    addExpense(db, {
      propertyId: beta.propertyId,
      createdBy: beta.landlordUserId,
      month: MONTH,
      amountPaisa: 400_000,
    });
    await generateAndPublish(beta, MONTH);
    const betaBill = billIdFor(db, beta.tenants[0].id, MONTH);
    await approvePayment(beta, betaBill, 0, 250_000, "TRX-BETA");

    const csv = buildMonthlyCsv(db, alpha.landlordId, MONTH, alpha.propertyId);
    expect(csv).toContain("TRX-ALPHA");
    expect(csv).not.toContain("TRX-BETA");
    expect(csv).not.toContain("Beta Tenant A");
    expect(csv).toContain("1,3000.00");
  });

  it("escapes user-controlled CSV values and blocks formula injection", async () => {
    const fixture = await fixtureWithBill();
    fixture.db
      .prepare("UPDATE properties SET name = ? WHERE id = ?")
      .run('=SUM(1,2), "Bangla"', fixture.propertyId);

    const csv = buildMonthlyCsv(fixture.db, fixture.landlordId, MONTH);
    expect(csv).toContain('"\'=SUM(1,2), ""Bangla"""');
  });

  it("still writes the payment section when there are no approved payments", async () => {
    const fixture = await fixtureWithBill();
    const csv = buildMonthlyCsv(fixture.db, fixture.landlordId, MONTH);
    expect(csv).toContain("Payment transactions");
    expect(csv).toContain("0,0.00");
    expect(paymentTransactions(fixture.db, fixture.landlordId, MONTH)).toHaveLength(0);
  });
});
