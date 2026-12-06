import type { Db } from "@/lib/db";
import type { BillStatus, PaymentMethod, PaymentStatus } from "@/lib/constants";

export type TenantProfile = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  monthly_rent_paisa: number;
  move_in_date: string;
  status: "active" | "inactive";
  landlord_id: string;
  landlord_name: string;
  landlord_phone: string | null;
  property_id: string | null;
  property_name: string | null;
  property_address: string | null;
  room_id: string | null;
  room_name: string | null;
};

export function tenantProfile(db: Db, tenantId: string): TenantProfile {
  return db
    .prepare(
      `SELECT t.id, t.full_name, t.phone, t.email, t.monthly_rent_paisa, t.move_in_date, t.status, t.landlord_id,
              u.name AS landlord_name, l.phone AS landlord_phone,
              p.id AS property_id, p.name AS property_name, p.address AS property_address,
              r.id AS room_id, r.name AS room_name
       FROM tenants t
       JOIN landlords l ON l.id = t.landlord_id
       JOIN users u ON u.id = l.user_id
       LEFT JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       LEFT JOIN rooms r ON r.id = a.room_id
       LEFT JOIN properties p ON p.id = r.property_id
       WHERE t.id = ?`,
    )
    .get(tenantId) as TenantProfile;
}

export type TenantBillRow = {
  id: string;
  month: string;
  total_paisa: number;
  paid_paisa: number;
  status: BillStatus;
  due_date: string;
  property_name: string;
  room_name: string | null;
  pending_paisa: number;
};

export function tenantBills(db: Db, tenantId: string): TenantBillRow[] {
  return db
    .prepare(
      `SELECT b.id, b.month, b.total_paisa, b.paid_paisa, b.status, b.due_date,
              p.name AS property_name, r.name AS room_name,
        (SELECT COALESCE(SUM(ps.amount_paisa),0) FROM payment_submissions ps
          WHERE ps.bill_id = b.id AND ps.status='pending') AS pending_paisa
       FROM bills b JOIN properties p ON p.id = b.property_id LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.tenant_id = ? AND b.published_at IS NOT NULL
       ORDER BY b.month DESC`,
    )
    .all(tenantId) as TenantBillRow[];
}

export type TenantPaymentRow = {
  id: string;
  bill_id: string;
  month: string;
  amount_paisa: number;
  method: PaymentMethod;
  transaction_id: string;
  payment_date: string;
  status: PaymentStatus;
  rejection_reason: string | null;
  screenshot_path: string | null;
  created_at: string;
  reviewed_at: string | null;
  property_name: string;
  payment_id: string | null;
  receipt_no: string | null;
};

export function tenantPaymentHistory(db: Db, tenantId: string): TenantPaymentRow[] {
  return db
    .prepare(
      `SELECT ps.id, ps.bill_id, b.month, ps.amount_paisa, ps.method, ps.transaction_id, ps.payment_date,
              ps.status, ps.rejection_reason, ps.screenshot_path, ps.created_at, ps.reviewed_at, p.name AS property_name,
              pay.id AS payment_id, pay.receipt_no
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN payments pay ON pay.submission_id = ps.id
       WHERE ps.tenant_id = ?
       ORDER BY ps.created_at DESC`,
    )
    .all(tenantId) as TenantPaymentRow[];
}

export type TenantSummary = {
  outstandingPaisa: number;
  paidThisMonthPaisa: number;
  currentBillId: string | null;
  currentBillTotalPaisa: number;
  currentBillPaidPaisa: number;
  currentBillDueDate: string | null;
  currentBillStatus: BillStatus | null;
  pendingPaisa: number;
};

export function tenantSummary(db: Db, tenantId: string, month: string): TenantSummary {
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN total_paisa > paid_paisa THEN total_paisa - paid_paisa ELSE 0 END),0) AS outstanding,
              COALESCE(SUM(CASE WHEN month = ? THEN paid_paisa ELSE 0 END),0) AS paid_this_month
       FROM bills WHERE tenant_id = ? AND published_at IS NOT NULL`,
    )
    .get(month, tenantId) as { outstanding: number; paid_this_month: number };

  const current = db
    .prepare(
      `SELECT id, total_paisa, paid_paisa, due_date, status,
        (SELECT COALESCE(SUM(amount_paisa),0) FROM payment_submissions ps WHERE ps.bill_id = bills.id AND ps.status='pending') AS pending
       FROM bills WHERE tenant_id = ? AND month = ? AND published_at IS NOT NULL`,
    )
    .get(tenantId, month) as
    | { id: string; total_paisa: number; paid_paisa: number; due_date: string; status: BillStatus; pending: number }
    | undefined;

  return {
    outstandingPaisa: totals.outstanding,
    paidThisMonthPaisa: totals.paid_this_month,
    currentBillId: current?.id ?? null,
    currentBillTotalPaisa: current?.total_paisa ?? 0,
    currentBillPaidPaisa: current?.paid_paisa ?? 0,
    currentBillDueDate: current?.due_date ?? null,
    currentBillStatus: current?.status ?? null,
    pendingPaisa: current?.pending ?? 0,
  };
}
