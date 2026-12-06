import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordManualPayment, reviewSubmission, submitPayment } from "@/lib/services/payments";
import { getReceipt } from "@/lib/queries/receipts";
import { todayDhaka } from "@/lib/dates";
import { addExpense, billIdFor, createFixture, generateAndPublish, getBill } from "./helpers";

const MONTH = "2030-01";

async function setup() {
  const fixture = createFixture();
  addExpense(fixture.db, {
    propertyId: fixture.propertyId,
    createdBy: fixture.landlordUserId,
    month: MONTH,
    amountPaisa: 400_000,
  });
  await generateAndPublish(fixture, MONTH);
  const billId = billIdFor(fixture.db, fixture.tenants[0].id, MONTH);
  return { fixture, billId };
}

describe("payment workflow", () => {
  it("keeps a submitted payment pending until the landlord approves it", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 300_000,
      method: "bkash",
      transactionId: "TRX-PENDING-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    expect(submitted.status).toBe("pending");

    let bill = getBill(fixture.db, billId);
    expect(bill.paid_paisa).toBe(0);
    expect(bill.status).toBe("pending_verification");

    const reviewed = await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });
    expect(reviewed.status).toBe("approved");

    bill = getBill(fixture.db, billId);
    expect(bill.paid_paisa).toBe(300_000);
    expect(bill.status).toBe("partially_paid");

    const payments = fixture.db.prepare("SELECT COUNT(*) AS n FROM payments WHERE bill_id = ?").get(billId) as {
      n: number;
    };
    expect(payments.n).toBe(1);
  });

  it("supports partial payments until the bill is fully paid", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    const first = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 300_000,
      method: "bkash",
      transactionId: "TRX-PART-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: first.submissionId,
      action: "approve",
    });

    let bill = getBill(fixture.db, billId);
    expect(bill.total_paisa).toBe(700_000);
    expect(bill.paid_paisa).toBe(300_000);
    expect(bill.status).toBe("partially_paid");

    const remaining = bill.total_paisa - bill.paid_paisa;
    const second = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: remaining,
      method: "nagad",
      transactionId: "TRX-PART-2",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: second.submissionId,
      action: "approve",
    });

    bill = getBill(fixture.db, billId);
    expect(bill.paid_paisa).toBe(bill.total_paisa);
    expect(bill.status).toBe("paid");
  });

  it("reserves pending amounts so the same balance cannot be submitted twice", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 300_000,
      method: "bkash",
      transactionId: "TRX-RESERVE-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });

    await expect(
      submitPayment(fixture.db, {
        userId: tenant.userId,
        billId,
        amountPaisa: 500_000,
        method: "bkash",
        transactionId: "TRX-RESERVE-2",
        paymentDate: todayDhaka(),
        screenshotPath: null,
      }),
    ).rejects.toThrow(/remaining balance/i);
  });

  it("rejects a submission with a reason and never marks it paid", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 200_000,
      method: "nagad",
      transactionId: "TRX-REJECT-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });

    await expect(
      reviewSubmission(fixture.db, {
        landlordId: fixture.landlordId,
        actorUserId: fixture.landlordUserId,
        submissionId: submitted.submissionId,
        action: "reject",
      }),
    ).rejects.toThrow(/reason/i);

    const reviewed = await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "reject",
      reason: "TrxID not found in the statement",
    });
    expect(reviewed.status).toBe("rejected");

    const bill = getBill(fixture.db, billId);
    expect(bill.paid_paisa).toBe(0);
    expect(bill.status).toBe("unpaid");

    const submission = fixture.db
      .prepare("SELECT status, rejection_reason FROM payment_submissions WHERE id = ?")
      .get(submitted.submissionId) as { status: string; rejection_reason: string | null };
    expect(submission.status).toBe("rejected");
    expect(submission.rejection_reason).toMatch(/TrxID/);

    const paymentCount = fixture.db.prepare("SELECT COUNT(*) AS n FROM payments WHERE bill_id = ?").get(billId) as {
      n: number;
    };
    expect(paymentCount.n).toBe(0);
  });

  it("cannot review the same submission twice", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];
    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "TRX-DOUBLE-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });

    await expect(
      reviewSubmission(fixture.db, {
        landlordId: fixture.landlordId,
        actorUserId: fixture.landlordUserId,
        submissionId: submitted.submissionId,
        action: "approve",
      }),
    ).rejects.toThrow(/already been reviewed/i);
  });

  it("blocks approval that would push a bill above its total", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];
    const submissionId = randomUUID();

    // Simulate a stale/duplicate submission that bypassed the submission guard.
    fixture.db
      .prepare(
        `INSERT INTO payment_submissions
           (id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date, status)
         VALUES (?, ?, ?, 900000, 'bkash', 'TRX-OVER-1', ?, 'pending')`,
      )
      .run(submissionId, billId, tenant.id, todayDhaka());

    await expect(
      reviewSubmission(fixture.db, {
        landlordId: fixture.landlordId,
        actorUserId: fixture.landlordUserId,
        submissionId,
        action: "approve",
      }),
    ).rejects.toThrow(/exceed/i);
  });

  it("keeps approved payments immutable at the database level", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];
    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "TRX-IMMUTABLE-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });

    const payment = fixture.db.prepare("SELECT id FROM payments WHERE bill_id = ?").get(billId) as { id: string };
    expect(() =>
      fixture.db.prepare("UPDATE payments SET amount_paisa = 1 WHERE id = ?").run(payment.id),
    ).toThrow(/immutable/i);
    expect(() => fixture.db.prepare("DELETE FROM payments WHERE id = ?").run(payment.id)).toThrow(/immutable/i);
  });

  it("rejects a duplicate TrxID across submissions", async () => {
    const { fixture, billId } = await setup();
    const [tenantA, tenantB] = fixture.tenants;
    const billB = billIdFor(fixture.db, tenantB.id, MONTH);

    await submitPayment(fixture.db, {
      userId: tenantA.userId,
      billId,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "TRX-DUPLICATE-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });

    await expect(
      submitPayment(fixture.db, {
        userId: tenantB.userId,
        billId: billB,
        amountPaisa: 100_000,
        method: "bkash",
        transactionId: "TRX-DUPLICATE-1",
        paymentDate: todayDhaka(),
        screenshotPath: null,
      }),
    ).rejects.toThrow();
  });
});

describe("manual payments and receipts", () => {
  it("records a cash payment immediately, updates the bill and creates a receipt", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    const result = await recordManualPayment(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      billId,
      amountPaisa: 250_000,
      method: "cash",
      transactionId: null,
      paymentDate: todayDhaka(),
    });

    expect(result.receiptNo).toMatch(/^RE-\d{4}-\d{6}$/);
    const bill = getBill(fixture.db, billId);
    expect(bill.paid_paisa).toBe(250_000);
    expect(bill.status).toBe("partially_paid");

    const submission = fixture.db
      .prepare("SELECT status FROM payment_submissions WHERE id = ?")
      .get(result.submissionId) as { status: string };
    expect(submission.status).toBe("approved");

    // The generated internal reference is stored when none is supplied.
    const payment = fixture.db
      .prepare("SELECT transaction_id, receipt_no FROM payments WHERE id = ?")
      .get(result.paymentId) as { transaction_id: string; receipt_no: string };
    expect(payment.transaction_id).toMatch(/^CASH-/);
    expect(payment.receipt_no).toBe(result.receiptNo);

    const receipt = getReceipt(fixture.db, result.paymentId, { landlordId: fixture.landlordId });
    expect(receipt.payment.amount_paisa).toBe(250_000);
    expect(receipt.tenant.name).toBe(tenant.name);
    expect(receipt.payment.remaining_after_paisa).toBe(bill.total_paisa - 250_000);
  });

  it("rejects a duplicate manual reference", async () => {
    const { fixture, billId } = await setup();
    await recordManualPayment(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      billId,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "CASH-DUP-1",
      paymentDate: todayDhaka(),
    });

    await expect(
      recordManualPayment(fixture.db, {
        landlordId: fixture.landlordId,
        actorUserId: fixture.landlordUserId,
        billId,
        amountPaisa: 100_000,
        method: "bkash",
        transactionId: "CASH-DUP-1",
        paymentDate: todayDhaka(),
      }),
    ).rejects.toThrow(/already been recorded/i);
  });

  it("rejects a manual payment above the available balance", async () => {
    const { fixture, billId } = await setup();
    const bill = getBill(fixture.db, billId);
    await expect(
      recordManualPayment(fixture.db, {
        landlordId: fixture.landlordId,
        actorUserId: fixture.landlordUserId,
        billId,
        amountPaisa: bill.total_paisa + 1,
        method: "cash",
        transactionId: null,
        paymentDate: todayDhaka(),
      }),
    ).rejects.toThrow(/exceed/i);
  });

  it("rejects a manual payment recorded against another landlord's bill", async () => {
    const { fixture, billId } = await setup();
    const other = createFixture({ name: "Other" });
    await expect(
      recordManualPayment(fixture.db, {
        landlordId: other.landlordId,
        actorUserId: other.landlordUserId,
        billId,
        amountPaisa: 100_000,
        method: "cash",
        transactionId: null,
        paymentDate: todayDhaka(),
      }),
    ).rejects.toThrow(/cannot record/i);
  });

  it("allocates sequential unique receipt numbers for digital approvals and manual payments", async () => {
    const { fixture, billId } = await setup();
    const tenant = fixture.tenants[0];

    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 100_000,
      method: "bkash",
      transactionId: "TRX-RECEIPT-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });

    const manual = await recordManualPayment(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      billId,
      amountPaisa: 100_000,
      method: "cash",
      transactionId: null,
      paymentDate: todayDhaka(),
    });

    const rows = fixture.db
      .prepare("SELECT receipt_no FROM payments WHERE bill_id = ? ORDER BY created_at, rowid")
      .all(billId) as { receipt_no: string }[];
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.receipt_no)).size).toBe(2);
    expect(rows[1].receipt_no).toBe(manual.receiptNo);
    expect(rows[0].receipt_no).toMatch(/^RE-\d{4}-\d{6}$/);
    expect(Number(rows[1].receipt_no.slice(-6))).toBe(Number(rows[0].receipt_no.slice(-6)) + 1);
  });

  it("limits receipts to the owning landlord or tenant", async () => {
    const { fixture, billId } = await setup();
    const [tenantA, tenantB] = fixture.tenants;
    const result = await recordManualPayment(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      billId,
      amountPaisa: 100_000,
      method: "cash",
      transactionId: null,
      paymentDate: todayDhaka(),
    });

    expect(() => getReceipt(fixture.db, result.paymentId, { tenantId: tenantA.id })).not.toThrow();
    expect(() => getReceipt(fixture.db, result.paymentId, { tenantId: tenantB.id })).toThrow(/cannot access/i);
    expect(() => getReceipt(fixture.db, result.paymentId, { landlordId: fixture.landlordId })).not.toThrow();
    expect(() => getReceipt(fixture.db, result.paymentId, {})).toThrow(/access denied/i);
    expect(() => getReceipt(fixture.db, randomUUID(), { landlordId: fixture.landlordId })).toThrow(/not found/i);
  });
});
