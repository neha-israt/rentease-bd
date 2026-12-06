import type { Db } from "@/lib/db";
import type { PaymentMethod } from "@/lib/constants";
import { ApiError } from "@/lib/api";

export type ReceiptDetail = {
  payment: {
    id: string;
    receipt_no: string | null;
    amount_paisa: number;
    method: PaymentMethod;
    transaction_id: string;
    paid_at: string;
    created_at: string;
    approved_by_name: string;
    remaining_after_paisa: number;
  };
  bill: {
    id: string;
    month: string;
    total_paisa: number;
    paid_paisa: number;
    due_date: string;
    landlord_id: string;
    tenant_id: string;
  };
  tenant: { name: string; phone: string; email: string | null };
  property: { name: string; address: string };
  room: { name: string } | null;
  landlord: { business_name: string | null; name: string; phone: string | null; email: string };
};

type Row = {
  id: string;
  receipt_no: string | null;
  amount_paisa: number;
  method: PaymentMethod;
  transaction_id: string;
  paid_at: string;
  created_at: string;
  approved_by_name: string;
  bill_id: string;
  month: string;
  total_paisa: number;
  paid_paisa: number;
  due_date: string;
  landlord_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_email: string | null;
  property_name: string;
  property_address: string;
  room_name: string | null;
  landlord_business: string | null;
  landlord_name: string;
  landlord_phone: string | null;
  landlord_email: string;
};

export function getReceipt(
  db: Db,
  paymentId: string,
  access: { landlordId?: string; tenantId?: string },
): ReceiptDetail {
  const row = db
    .prepare(
      `SELECT pay.id, pay.receipt_no, pay.amount_paisa, pay.method, pay.transaction_id, pay.paid_at, pay.created_at,
              au.name AS approved_by_name,
              b.id AS bill_id, b.month, b.total_paisa, b.paid_paisa, b.due_date, b.landlord_id, b.tenant_id,
              t.full_name AS tenant_name, t.phone AS tenant_phone, t.email AS tenant_email,
              p.name AS property_name, p.address AS property_address, r.name AS room_name,
              l.business_name AS landlord_business,
              lu.name AS landlord_name, lu.phone AS landlord_phone, lu.email AS landlord_email
       FROM payments pay
       JOIN bills b ON b.id = pay.bill_id
       JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       JOIN landlords l ON l.id = b.landlord_id
       JOIN users lu ON lu.id = l.user_id
       JOIN users au ON au.id = pay.approved_by_user_id
       WHERE pay.id = ?`,
    )
    .get(paymentId) as Row | undefined;

  if (!row) throw new ApiError("Receipt not found", 404);
  if (access.landlordId && row.landlord_id !== access.landlordId) {
    throw new ApiError("You cannot access this receipt", 403);
  }
  if (access.tenantId && row.tenant_id !== access.tenantId) {
    throw new ApiError("You cannot access this receipt", 403);
  }
  if (!access.landlordId && !access.tenantId) throw new ApiError("Access denied", 403);

  // Balance immediately after this payment, using ledger order rather than the
  // current balance (which may include later payments).
  const paidThroughThis = (
    db
      .prepare(
        `SELECT COALESCE(SUM(amount_paisa), 0) AS n FROM payments
         WHERE bill_id = ? AND (created_at < ? OR (created_at = ? AND id <= ?))`,
      )
      .get(row.bill_id, row.created_at, row.created_at, row.id) as { n: number }
  ).n;

  return {
    payment: {
      id: row.id,
      receipt_no: row.receipt_no,
      amount_paisa: row.amount_paisa,
      method: row.method,
      transaction_id: row.transaction_id,
      paid_at: row.paid_at,
      created_at: row.created_at,
      approved_by_name: row.approved_by_name,
      remaining_after_paisa: Math.max(0, row.total_paisa - paidThroughThis),
    },
    bill: {
      id: row.bill_id,
      month: row.month,
      total_paisa: row.total_paisa,
      paid_paisa: row.paid_paisa,
      due_date: row.due_date,
      landlord_id: row.landlord_id,
      tenant_id: row.tenant_id,
    },
    tenant: { name: row.tenant_name, phone: row.tenant_phone, email: row.tenant_email },
    property: { name: row.property_name, address: row.property_address },
    room: row.room_name ? { name: row.room_name } : null,
    landlord: {
      business_name: row.landlord_business,
      name: row.landlord_name,
      phone: row.landlord_phone,
      email: row.landlord_email,
    },
  };
}
