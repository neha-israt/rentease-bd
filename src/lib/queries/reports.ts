import type { Db } from "@/lib/db";
import { listBills } from "@/lib/queries/bills";
import { PAYMENT_METHODS } from "@/lib/constants";

const METHOD_LABELS = Object.fromEntries(
  PAYMENT_METHODS.map((method) => [method.value, method.label]),
) as Record<string, string>;

export type PropertyReportRow = {
  property_id: string;
  property_name: string;
  billed_tenants: number;
  expected_paisa: number;
  collected_paisa: number;
  outstanding_paisa: number;
  utility_paisa: number;
  pending_paisa: number;
};

export function propertyReport(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): PropertyReportRow[] {
  const properties = db
    .prepare(
      `SELECT id, name FROM properties WHERE landlord_id = ? ${propertyId ? "AND id = ?" : ""} ORDER BY name`,
    )
    .all(...(propertyId ? [landlordId, propertyId] : [landlordId])) as { id: string; name: string }[];

  return properties.map((p) => {
    const bills = db
      .prepare(
        `SELECT COUNT(*) AS tenants,
                COALESCE(SUM(total_paisa),0) AS expected,
                COALESCE(SUM(paid_paisa),0) AS collected,
                COALESCE(SUM(CASE WHEN total_paisa > paid_paisa THEN total_paisa - paid_paisa ELSE 0 END),0) AS outstanding
         FROM bills WHERE property_id = ? AND month = ? AND published_at IS NOT NULL`,
      )
      .get(p.id, month) as { tenants: number; expected: number; collected: number; outstanding: number };
    const utility = db
      .prepare("SELECT COALESCE(SUM(amount_paisa),0) AS n FROM monthly_expenses WHERE property_id = ? AND month = ?")
      .get(p.id, month) as { n: number };
    const pending = db
      .prepare(
        `SELECT COALESCE(SUM(ps.amount_paisa),0) AS n FROM payment_submissions ps
         JOIN bills b ON b.id = ps.bill_id WHERE b.property_id = ? AND b.month = ? AND ps.status='pending'`,
      )
      .get(p.id, month) as { n: number };
    return {
      property_id: p.id,
      property_name: p.name,
      billed_tenants: bills.tenants,
      expected_paisa: bills.expected,
      collected_paisa: bills.collected,
      outstanding_paisa: bills.outstanding,
      utility_paisa: utility.n,
      pending_paisa: pending.n,
    };
  });
}

export function reportTotals(rows: PropertyReportRow[]) {
  return rows.reduce(
    (acc, r) => ({
      billedTenants: acc.billedTenants + r.billed_tenants,
      expectedPaisa: acc.expectedPaisa + r.expected_paisa,
      collectedPaisa: acc.collectedPaisa + r.collected_paisa,
      outstandingPaisa: acc.outstandingPaisa + r.outstanding_paisa,
      utilityPaisa: acc.utilityPaisa + r.utility_paisa,
      pendingPaisa: acc.pendingPaisa + r.pending_paisa,
    }),
    {
      billedTenants: 0,
      expectedPaisa: 0,
      collectedPaisa: 0,
      outstandingPaisa: 0,
      utilityPaisa: 0,
      pendingPaisa: 0,
    },
  );
}

function csvEscape(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Prevent spreadsheet formula injection from user-controlled names.
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export type PaymentReportRow = {
  payment_id: string;
  receipt_no: string | null;
  bill_id: string;
  tenant_name: string;
  property_name: string;
  room_name: string | null;
  month: string;
  amount_paisa: number;
  method: string;
  transaction_id: string;
  paid_at: string;
  approved_at: string;
  approved_by_name: string;
};

/**
 * Every approved payment for a month, joined to the bill/tenant/property so the
 * export can be reconciled against the bill and property summaries.
 */
export function paymentTransactions(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): PaymentReportRow[] {
  return db
    .prepare(
      `SELECT pay.id AS payment_id, pay.receipt_no, b.id AS bill_id,
              t.full_name AS tenant_name, p.name AS property_name, r.name AS room_name,
              b.month, pay.amount_paisa, pay.method, pay.transaction_id,
              pay.paid_at, pay.created_at AS approved_at, au.name AS approved_by_name
       FROM payments pay
       JOIN bills b ON b.id = pay.bill_id
       JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       JOIN users au ON au.id = pay.approved_by_user_id
       WHERE b.landlord_id = ? AND b.month = ? ${propertyId ? "AND b.property_id = ?" : ""}
       ORDER BY pay.created_at, pay.id`,
    )
    .all(...(propertyId ? [landlordId, month, propertyId] : [landlordId, month])) as PaymentReportRow[];
}

/** Build a CSV report (BDT values converted from paisa). */
export function buildMonthlyCsv(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): string {
  const rows = propertyReport(db, landlordId, month, propertyId);
  const bills = listBills(db, landlordId, { month, propertyId });
  const payments = paymentTransactions(db, landlordId, month, propertyId);
  const lines: string[] = [];
  lines.push(`RentEase BD monthly report,${month}`);
  lines.push("");
  lines.push("Property,Tenants billed,Expected (BDT),Collected (BDT),Outstanding (BDT),Utility expenses (BDT),Pending verification (BDT)");
  for (const r of rows) {
    lines.push(
      [
        csvEscape(r.property_name),
        r.billed_tenants,
        (r.expected_paisa / 100).toFixed(2),
        (r.collected_paisa / 100).toFixed(2),
        (r.outstanding_paisa / 100).toFixed(2),
        (r.utility_paisa / 100).toFixed(2),
        (r.pending_paisa / 100).toFixed(2),
      ].join(","),
    );
  }
  lines.push("");
  lines.push("Tenant,Property,Room,Month,Total (BDT),Paid (BDT),Outstanding (BDT),Status,Due date");
  for (const b of bills) {
    if (b.status === "draft") continue;
    lines.push(
      [
        csvEscape(b.tenant_name),
        csvEscape(b.property_name),
        csvEscape(b.room_name ?? ""),
        b.month,
        (b.total_paisa / 100).toFixed(2),
        (b.paid_paisa / 100).toFixed(2),
        ((b.total_paisa - b.paid_paisa) / 100).toFixed(2),
        b.status,
        b.due_date,
      ].join(","),
    );
  }
  lines.push("");
  lines.push("Payment transactions");
  lines.push(
    "Payment ID,Receipt no.,Bill ID,Tenant,Property,Room,Month,Amount (BDT),Method,TrxID,Paid date,Approved at,Approved by",
  );
  for (const p of payments) {
    lines.push(
      [
        p.payment_id,
        csvEscape(p.receipt_no ?? ""),
        p.bill_id,
        csvEscape(p.tenant_name),
        csvEscape(p.property_name),
        csvEscape(p.room_name ?? ""),
        p.month,
        (p.amount_paisa / 100).toFixed(2),
        csvEscape(METHOD_LABELS[p.method] ?? p.method),
        csvEscape(p.transaction_id),
        p.paid_at,
        p.approved_at,
        csvEscape(p.approved_by_name),
      ].join(","),
    );
  }
  const paymentTotal = payments.reduce((total, p) => total + p.amount_paisa, 0);
  lines.push("");
  lines.push("Payment rows,Approved total (BDT)");
  lines.push(`${payments.length},${(paymentTotal / 100).toFixed(2)}`);
  return `\uFEFF${lines.join("\n")}`;
}
