import type { Db } from "@/lib/db";
import type { BillItem, BillStatus, PaymentMethod, PaymentStatus } from "@/lib/constants";
import { ApiError } from "@/lib/api";

export type BillListItem = {
  id: string;
  month: string;
  total_paisa: number;
  paid_paisa: number;
  status: BillStatus;
  due_date: string;
  published_at: string | null;
  created_at: string;
  tenant_id: string;
  tenant_name: string;
  tenant_user_id: string | null;
  property_id: string;
  property_name: string;
  room_name: string | null;
  pending_paisa: number;
};

export function listBills(
  db: Db,
  landlordId: string,
  opts: {
    month?: string;
    propertyId?: string;
    status?: string;
    search?: string;
    tenantId?: string;
    limit?: number;
  } = {},
): BillListItem[] {
  const clauses = ["b.landlord_id = ?"];
  const params: unknown[] = [landlordId];
  if (opts.month) {
    clauses.push("b.month = ?");
    params.push(opts.month);
  }
  if (opts.propertyId) {
    clauses.push("b.property_id = ?");
    params.push(opts.propertyId);
  }
  if (opts.status) {
    clauses.push("b.status = ?");
    params.push(opts.status);
  }
  if (opts.tenantId) {
    clauses.push("b.tenant_id = ?");
    params.push(opts.tenantId);
  }
  if (opts.search) {
    clauses.push("(t.full_name LIKE ? OR p.name LIKE ?)");
    const like = `%${opts.search}%`;
    params.push(like, like);
  }
  params.push(opts.limit ?? 500);
  return db
    .prepare(
      `SELECT b.id, b.month, b.total_paisa, b.paid_paisa, b.status, b.due_date, b.published_at, b.created_at,
              t.id AS tenant_id, t.full_name AS tenant_name, t.user_id AS tenant_user_id,
              p.id AS property_id, p.name AS property_name, r.name AS room_name,
        (SELECT COALESCE(SUM(ps.amount_paisa),0) FROM payment_submissions ps
          WHERE ps.bill_id = b.id AND ps.status = 'pending') AS pending_paisa
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY b.month DESC, b.status = 'draft' DESC, t.full_name
       LIMIT ?`,
    )
    .all(...params) as BillListItem[];
}

export type SubmissionRow = {
  id: string;
  bill_id: string;
  amount_paisa: number;
  method: PaymentMethod;
  transaction_id: string;
  payment_date: string;
  screenshot_path: string | null;
  status: PaymentStatus;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_email: string | null;
  property_name: string;
  room_name: string | null;
  bill_month: string;
  bill_total_paisa: number;
};

export function listSubmissions(
  db: Db,
  landlordId: string,
  opts: { status?: string; month?: string; propertyId?: string; limit?: number } = {},
): SubmissionRow[] {
  const clauses = ["b.landlord_id = ?"];
  const params: unknown[] = [landlordId];
  if (opts.status) {
    clauses.push("ps.status = ?");
    params.push(opts.status);
  }
  if (opts.month) {
    clauses.push("b.month = ?");
    params.push(opts.month);
  }
  if (opts.propertyId) {
    clauses.push("b.property_id = ?");
    params.push(opts.propertyId);
  }
  params.push(opts.limit ?? 300);
  return db
    .prepare(
      `SELECT ps.id, ps.bill_id, ps.amount_paisa, ps.method, ps.transaction_id, ps.payment_date,
              ps.screenshot_path, ps.status, ps.rejection_reason, ps.reviewed_at, ps.created_at,
              t.id AS tenant_id, t.full_name AS tenant_name, t.phone AS tenant_phone, t.email AS tenant_email,
              p.name AS property_name, r.name AS room_name, b.month AS bill_month, b.total_paisa AS bill_total_paisa
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN tenants t ON t.id = ps.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY CASE ps.status WHEN 'pending' THEN 0 ELSE 1 END, ps.created_at DESC
       LIMIT ?`,
    )
    .all(...params) as SubmissionRow[];
}

export type PaymentRow = {
  id: string;
  receipt_no: string | null;
  amount_paisa: number;
  method: PaymentMethod;
  transaction_id: string;
  paid_at: string;
  created_at: string;
  tenant_name: string;
  property_name: string;
  month: string;
  bill_id: string;
};

export function listPayments(
  db: Db,
  landlordId: string,
  opts: { month?: string; propertyId?: string; limit?: number } = {},
): PaymentRow[] {
  const clauses = ["b.landlord_id = ?"];
  const params: unknown[] = [landlordId];
  if (opts.month) {
    clauses.push("b.month = ?");
    params.push(opts.month);
  }
  if (opts.propertyId) {
    clauses.push("b.property_id = ?");
    params.push(opts.propertyId);
  }
  params.push(opts.limit ?? 300);
  return db
    .prepare(
      `SELECT pay.id, pay.receipt_no, pay.amount_paisa, pay.method, pay.transaction_id, pay.paid_at, pay.created_at,
              t.full_name AS tenant_name, p.name AS property_name, b.month, b.id AS bill_id
       FROM payments pay
       JOIN bills b ON b.id = pay.bill_id
       JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = b.property_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY pay.created_at DESC LIMIT ?`,
    )
    .all(...params) as PaymentRow[];
}

export type BillDetail = {
  bill: {
    id: string;
    landlord_id: string;
    property_id: string;
    tenant_id: string;
    room_id: string | null;
    month: string;
    rent_paisa: number;
    electricity_paisa: number;
    gas_paisa: number;
    water_paisa: number;
    wifi_paisa: number;
    maid_paisa: number;
    other_paisa: number;
    previous_due_paisa: number;
    total_paisa: number;
    paid_paisa: number;
    status: BillStatus;
    due_date: string;
    published_at: string | null;
    calculation_snapshot: string | null;
    created_at: string;
    updated_at: string;
  };
  tenant: {
    id: string;
    full_name: string;
    phone: string;
    email: string | null;
    user_id: string | null;
  };
  property: { id: string; name: string; address: string };
  room: { id: string; name: string } | null;
  landlord: { id: string; user_id: string; name: string; email: string };
  items: BillItem[];
  submissions: SubmissionRow[];
  payments: PaymentRow[];
  pending_paisa: number;
};

export function getBillDetail(
  db: Db,
  billId: string,
  access: { landlordId?: string; tenantId?: string },
): BillDetail {
  const bill = db
    .prepare(
      `SELECT b.*, t.full_name AS tenant_name, t.phone AS tenant_phone, t.email AS tenant_email, t.user_id AS tenant_user_id,
              p.name AS property_name, p.address AS property_address,
              r.name AS room_name, l.user_id AS landlord_user_id, u.name AS landlord_name, u.email AS landlord_email
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       JOIN landlords l ON l.id = b.landlord_id
       JOIN users u ON u.id = l.user_id
       WHERE b.id = ?`,
    )
    .get(billId) as
    | (BillDetail["bill"] & {
        tenant_name: string;
        tenant_phone: string;
        tenant_email: string | null;
        tenant_user_id: string | null;
        property_name: string;
        property_address: string;
        room_name: string | null;
        landlord_user_id: string;
        landlord_name: string;
        landlord_email: string;
      })
    | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);
  if (access.landlordId && bill.landlord_id !== access.landlordId) {
    throw new ApiError("You cannot access this bill", 403);
  }
  if (access.tenantId && bill.tenant_id !== access.tenantId) {
    throw new ApiError("You cannot access this bill", 403);
  }
  if (!access.landlordId && !access.tenantId) throw new ApiError("Access denied", 403);

  const items = db
    .prepare("SELECT * FROM bill_items WHERE bill_id = ? ORDER BY sort_order, label")
    .all(billId) as BillItem[];

  const submissions = db
    .prepare(
      `SELECT ps.id, ps.bill_id, ps.amount_paisa, ps.method, ps.transaction_id, ps.payment_date, ps.screenshot_path,
              ps.status, ps.rejection_reason, ps.reviewed_at, ps.created_at,
              t.id AS tenant_id, t.full_name AS tenant_name, t.phone AS tenant_phone, t.email AS tenant_email,
              p.name AS property_name, r.name AS room_name, b.month AS bill_month, b.total_paisa AS bill_total_paisa
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN tenants t ON t.id = ps.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE ps.bill_id = ? ORDER BY ps.created_at DESC`,
    )
    .all(billId) as SubmissionRow[];

  const payments = db
    .prepare(
      `SELECT pay.id, pay.receipt_no, pay.amount_paisa, pay.method, pay.transaction_id, pay.paid_at, pay.created_at,
              t.full_name AS tenant_name, p.name AS property_name, b.month, b.id AS bill_id
       FROM payments pay JOIN bills b ON b.id = pay.bill_id JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = b.property_id
       WHERE pay.bill_id = ? ORDER BY pay.created_at DESC`,
    )
    .all(billId) as PaymentRow[];

  const pending = (
    db
      .prepare("SELECT COALESCE(SUM(amount_paisa),0) AS n FROM payment_submissions WHERE bill_id = ? AND status = 'pending'")
      .get(billId) as { n: number }
  ).n;

  return {
    bill: {
      id: bill.id,
      landlord_id: bill.landlord_id,
      property_id: bill.property_id,
      tenant_id: bill.tenant_id,
      room_id: bill.room_id,
      month: bill.month,
      rent_paisa: bill.rent_paisa,
      electricity_paisa: bill.electricity_paisa,
      gas_paisa: bill.gas_paisa,
      water_paisa: bill.water_paisa,
      wifi_paisa: bill.wifi_paisa,
      maid_paisa: bill.maid_paisa,
      other_paisa: bill.other_paisa,
      previous_due_paisa: bill.previous_due_paisa,
      total_paisa: bill.total_paisa,
      paid_paisa: bill.paid_paisa,
      status: bill.status,
      due_date: bill.due_date,
      published_at: bill.published_at,
      calculation_snapshot: bill.calculation_snapshot,
      created_at: bill.created_at,
      updated_at: bill.updated_at,
    },
    tenant: {
      id: bill.tenant_id,
      full_name: bill.tenant_name,
      phone: bill.tenant_phone,
      email: bill.tenant_email,
      user_id: bill.tenant_user_id,
    },
    property: { id: bill.property_id, name: bill.property_name, address: bill.property_address },
    room: bill.room_id ? { id: bill.room_id, name: bill.room_name ?? "" } : null,
    landlord: {
      id: bill.landlord_id,
      user_id: bill.landlord_user_id,
      name: bill.landlord_name,
      email: bill.landlord_email,
    },
    items,
    submissions,
    payments,
    pending_paisa: pending,
  };
}

export function tenantCurrentBill(db: Db, tenantId: string, month: string) {
  return db
    .prepare(
      `SELECT b.*, p.name AS property_name, r.name AS room_name
       FROM bills b JOIN properties p ON p.id = b.property_id LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.tenant_id = ? AND b.month = ? AND b.published_at IS NOT NULL`,
    )
    .get(tenantId, month) as
    | (BillDetail["bill"] & { property_name: string; room_name: string | null })
    | undefined;
}

export function tenantLatestBill(db: Db, tenantId: string) {
  return db
    .prepare(
      `SELECT b.*, p.name AS property_name, r.name AS room_name
       FROM bills b JOIN properties p ON p.id = b.property_id LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.tenant_id = ? AND b.published_at IS NOT NULL
       ORDER BY CASE WHEN b.total_paisa > b.paid_paisa THEN 0 ELSE 1 END, b.month DESC LIMIT 1`,
    )
    .get(tenantId) as
    | (BillDetail["bill"] & { property_name: string; room_name: string | null })
    | undefined;
}
