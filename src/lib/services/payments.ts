import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import type { Bill, PaymentMethod, PaymentSubmission } from "@/lib/constants";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatBDT } from "@/lib/money";
import { monthLabel, todayDhaka } from "@/lib/dates";
import { allocateReceiptNo } from "@/lib/receipts";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import { notify, templateFor } from "@/lib/services/notifications";
import { recalculateBillStatus } from "@/lib/services/billing";

const METHOD_LABELS = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label])) as Record<
  PaymentMethod,
  string
>;

type BillContext = Bill & {
  tenant_name: string;
  tenant_user_id: string | null;
  tenant_email: string | null;
  property_name: string;
  landlord_user_id: string;
};

function getBillContext(db: Db, billId: string): BillContext {
  const row = db
    .prepare(
      `SELECT b.*, t.full_name AS tenant_name, t.user_id AS tenant_user_id, t.email AS tenant_email,
              p.name AS property_name, l.user_id AS landlord_user_id
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       JOIN landlords l ON l.id = b.landlord_id
       WHERE b.id = ?`,
    )
    .get(billId) as BillContext | undefined;
  if (!row) throw new ApiError("Bill not found", 404);
  return row;
}

export function billFinancials(db: Db, billId: string) {
  const bill = db.prepare("SELECT total_paisa FROM bills WHERE id = ?").get(billId) as
    | { total_paisa: number }
    | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);
  const paid = (
    db.prepare("SELECT COALESCE(SUM(amount_paisa),0) AS n FROM payments WHERE bill_id = ?").get(billId) as {
      n: number;
    }
  ).n;
  const pending = (
    db
      .prepare("SELECT COALESCE(SUM(amount_paisa),0) AS n FROM payment_submissions WHERE bill_id = ? AND status = 'pending'")
      .get(billId) as { n: number }
  ).n;
  return {
    total: bill.total_paisa,
    paid,
    pending,
    outstanding: Math.max(0, bill.total_paisa - paid),
    available: Math.max(0, bill.total_paisa - paid - pending),
  };
}

export async function submitPayment(
  db: Db,
  input: {
    userId: string;
    billId: string;
    amountPaisa: number;
    method: PaymentMethod;
    transactionId: string;
    paymentDate: string;
    screenshotPath: string | null;
    ip?: string | null;
  },
): Promise<{ submissionId: string; status: string; availablePaisa: number }> {
  const tenant = db
    .prepare("SELECT id, full_name FROM tenants WHERE user_id = ?")
    .get(input.userId) as { id: string; full_name: string } | undefined;
  if (!tenant) throw new ApiError("Tenant profile not found", 404);

  const bill = getBillContext(db, input.billId);
  if (bill.tenant_id !== tenant.id) throw new ApiError("You cannot submit a payment for this bill", 403);
  if (!bill.published_at) throw new ApiError("This bill has not been published yet", 409);

  const financials = billFinancials(db, bill.id);
  if (financials.available <= 0) {
    throw new ApiError("This bill has no remaining balance available for a new submission", 409);
  }
  if (input.amountPaisa <= 0) throw new ApiError("Payment amount must be greater than zero", 400);
  if (input.amountPaisa > financials.available) {
    throw new ApiError(
      `Amount exceeds the remaining balance of ${formatBDT(financials.available)}. Pending submissions are reserved until reviewed.`,
      400,
    );
  }
  if (input.paymentDate > todayDhaka()) {
    throw new ApiError("Payment date cannot be in the future", 400);
  }

  const submissionId = randomUUID();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO payment_submissions (
        id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date, screenshot_path, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    ).run(
      submissionId,
      bill.id,
      tenant.id,
      input.amountPaisa,
      input.method,
      input.transactionId,
      input.paymentDate,
      input.screenshotPath,
    );
    recalculateBillStatus(db, bill.id);
    logActivity(db, {
      actorUserId: input.userId,
      landlordId: bill.landlord_id,
      action: "payment.submitted",
      entityType: "payment_submission",
      entityId: submissionId,
      metadata: {
        billId: bill.id,
        amountPaisa: input.amountPaisa,
        method: input.method,
        transactionId: input.transactionId,
      },
      ip: input.ip,
    });
  });
  tx();

  await notify(db, {
    userId: bill.landlord_user_id,
    type: "payment_submitted",
    title: "New payment awaiting verification",
    message: `${tenant.full_name} submitted ${formatBDT(input.amountPaisa)} via ${METHOD_LABELS[input.method]} (TrxID ${input.transactionId}) for ${monthLabel(bill.month)} at ${bill.property_name}.`,
    link: `/dashboard/payments?status=pending`,
    dedupeKey: `payment_submitted:${submissionId}`,
    metadata: { submissionId, billId: bill.id },
    subject: `Payment verification needed — ${tenant.full_name}`,
  });

  return {
    submissionId,
    status: "pending",
    availablePaisa: Math.max(0, financials.available - input.amountPaisa),
  };
}

/**
 * Record a payment the landlord received outside the tenant portal (cash,
 * bKash/Nagad received directly, bank transfer). It is written straight to the
 * immutable ledger with a receipt number, in one transaction.
 */
export async function recordManualPayment(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    billId: string;
    amountPaisa: number;
    method: PaymentMethod;
    transactionId?: string | null;
    paymentDate: string;
    ip?: string | null;
  },
): Promise<{ paymentId: string; submissionId: string; receiptNo: string; billStatus: string }> {
  const bill = getBillContext(db, input.billId);
  if (bill.landlord_id !== input.landlordId) {
    throw new ApiError("You cannot record a payment for this bill", 403);
  }
  if (!bill.published_at) throw new ApiError("Publish the bill before recording a payment", 409);

  const financials = billFinancials(db, bill.id);
  if (financials.available <= 0) {
    throw new ApiError("This bill has no remaining balance available", 409);
  }
  if (input.amountPaisa <= 0) throw new ApiError("Payment amount must be greater than zero", 400);
  if (input.amountPaisa > financials.available) {
    throw new ApiError(
      `Amount exceeds the available balance of ${formatBDT(financials.available)}. Pending submissions are reserved until reviewed.`,
      400,
    );
  }
  if (input.paymentDate > todayDhaka()) {
    throw new ApiError("Payment date cannot be in the future", 400);
  }

  const provided = input.transactionId?.trim() || "";
  const transactionId =
    provided ||
    `${input.method.toUpperCase()}-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;

  const duplicate = db
    .prepare("SELECT id FROM payment_submissions WHERE method = ? AND transaction_id = ?")
    .get(input.method, transactionId) as { id: string } | undefined;
  if (duplicate) {
    throw new ApiError("This transaction reference has already been recorded", 409);
  }

  const submissionId = randomUUID();
  const paymentId = randomUUID();
  let receiptNo = "";
  let billStatus = "";

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO payment_submissions (
        id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date,
        screenshot_path, status, reviewed_by_user_id, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'approved', ?,
        strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
    ).run(
      submissionId,
      bill.id,
      bill.tenant_id,
      input.amountPaisa,
      input.method,
      transactionId,
      input.paymentDate,
      input.actorUserId,
    );

    receiptNo = allocateReceiptNo(db, input.paymentDate);
    db.prepare(
      `INSERT INTO payments (
        id, bill_id, submission_id, tenant_id, amount_paisa, method, transaction_id,
        paid_at, receipt_no, approved_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      paymentId,
      bill.id,
      submissionId,
      bill.tenant_id,
      input.amountPaisa,
      input.method,
      transactionId,
      input.paymentDate,
      receiptNo,
      input.actorUserId,
    );

    billStatus = recalculateBillStatus(db, bill.id);
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "payment.recorded",
      entityType: "payment",
      entityId: paymentId,
      metadata: {
        submissionId,
        billId: bill.id,
        amountPaisa: input.amountPaisa,
        method: input.method,
        transactionId,
        receiptNo,
      },
      ip: input.ip,
    });
  });
  tx();

  if (bill.tenant_user_id) {
    await notify(db, {
      userId: bill.tenant_user_id,
      type: "payment_recorded",
      title: "Payment recorded by your landlord",
      message: `${formatBDT(input.amountPaisa)} was recorded as ${METHOD_LABELS[input.method]} for ${monthLabel(bill.month)} at ${bill.property_name}. Receipt ${receiptNo}.`,
      link: `/portal/bills/${bill.id}`,
      dedupeKey: `payment_recorded:${paymentId}`,
      metadata: {
        paymentId,
        submissionId,
        billId: bill.id,
        receiptNo,
        amountPaisa: input.amountPaisa,
        method: input.method,
        month: bill.month,
        propertyName: bill.property_name,
        dueDate: bill.due_date,
      },
    });
  }

  return { paymentId, submissionId, receiptNo, billStatus };
}

export async function reviewSubmission(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    submissionId: string;
    action: "approve" | "reject";
    reason?: string | null;
    ip?: string | null;
  },
): Promise<{ status: "approved" | "rejected"; billStatus: string }> {
  const submission = db
    .prepare(
      `SELECT ps.*, b.landlord_id, b.month, b.total_paisa, b.id AS bill_id, b.property_id,
              t.full_name AS tenant_name, t.user_id AS tenant_user_id, t.email AS tenant_email,
              p.name AS property_name
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN tenants t ON t.id = ps.tenant_id
       JOIN properties p ON p.id = b.property_id
       WHERE ps.id = ?`,
    )
    .get(input.submissionId) as
    | (PaymentSubmission & {
        landlord_id: string;
        month: string;
        total_paisa: number;
        tenant_name: string;
        tenant_user_id: string | null;
        tenant_email: string | null;
        property_name: string;
      })
    | undefined;
  if (!submission) throw new ApiError("Payment submission not found", 404);
  if (submission.landlord_id !== input.landlordId) {
    throw new ApiError("You cannot review this payment", 403);
  }
  if (submission.status !== "pending") throw new ApiError("This submission has already been reviewed", 409);

  const financials = billFinancials(db, submission.bill_id);
  let billStatus = "";

  if (input.action === "approve") {
    if (financials.paid + submission.amount_paisa > financials.total) {
      throw new ApiError("Approving this payment would exceed the bill total", 409);
    }
    const paymentId = randomUUID();
    let receiptNo = "";
    const tx = db.transaction(() => {
      receiptNo = allocateReceiptNo(db, submission.payment_date);
      db.prepare(
        `INSERT INTO payments (id, bill_id, submission_id, tenant_id, amount_paisa, method, transaction_id, paid_at, receipt_no, approved_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        paymentId,
        submission.bill_id,
        submission.id,
        submission.tenant_id,
        submission.amount_paisa,
        submission.method,
        submission.transaction_id,
        submission.payment_date,
        receiptNo,
        input.actorUserId,
      );
      db.prepare(
        `UPDATE payment_submissions SET status = 'approved', reviewed_by_user_id = ?, reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
      ).run(input.actorUserId, submission.id);
      billStatus = recalculateBillStatus(db, submission.bill_id);
      logActivity(db, {
        actorUserId: input.actorUserId,
        landlordId: input.landlordId,
        action: "payment.approved",
        entityType: "payment",
        entityId: paymentId,
        metadata: {
          submissionId: submission.id,
          billId: submission.bill_id,
          amountPaisa: submission.amount_paisa,
          transactionId: submission.transaction_id,
        },
        ip: input.ip,
      });
    });
    tx();

    if (submission.tenant_user_id) {
      const message = templateFor(db, input.landlordId, "payment_approved", {
        tenant_name: submission.tenant_name,
        month: monthLabel(submission.month),
        amount: formatBDT(submission.amount_paisa),
        property: submission.property_name,
        due_date: "",
        reason: "",
      });
      await notify(db, {
        userId: submission.tenant_user_id,
        type: "payment_approved",
        title: "Payment approved",
        message,
        link: `/portal/bills/${submission.bill_id}`,
        dedupeKey: `payment_approved:${submission.id}`,
        metadata: {
          submissionId: submission.id,
          billId: submission.bill_id,
          amountPaisa: submission.amount_paisa,
          month: submission.month,
          propertyName: submission.property_name,
        },
      });
    }
    return { status: "approved", billStatus };
  }

  const reason = input.reason?.trim();
  if (!reason) throw new ApiError("Please provide a reason for rejecting this payment", 400);
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE payment_submissions SET status = 'rejected', rejection_reason = ?, reviewed_by_user_id = ?,
        reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = ?`,
    ).run(reason, input.actorUserId, submission.id);
    billStatus = recalculateBillStatus(db, submission.bill_id);
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "payment.rejected",
      entityType: "payment_submission",
      entityId: submission.id,
      metadata: {
        billId: submission.bill_id,
        amountPaisa: submission.amount_paisa,
        reason,
      },
      ip: input.ip,
    });
  });
  tx();

  if (submission.tenant_user_id) {
    const message = templateFor(db, input.landlordId, "payment_rejected", {
      tenant_name: submission.tenant_name,
      month: monthLabel(submission.month),
      amount: formatBDT(submission.amount_paisa),
      property: submission.property_name,
      due_date: "",
      reason,
    });
    await notify(db, {
      userId: submission.tenant_user_id,
      type: "payment_rejected",
      title: "Payment submission rejected",
      message,
      link: `/portal/bills/${submission.bill_id}`,
      dedupeKey: `payment_rejected:${submission.id}`,
      metadata: {
        submissionId: submission.id,
        billId: submission.bill_id,
        reason,
        amountPaisa: submission.amount_paisa,
        month: submission.month,
        propertyName: submission.property_name,
      },
    });
  }

  return { status: "rejected", billStatus };
}
