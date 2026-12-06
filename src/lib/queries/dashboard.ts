import type { Db } from "@/lib/db";
import { previousMonths } from "@/lib/dates";

export type DashboardStats = {
  billedPaisa: number;
  rentPaisa: number;
  collectedPaisa: number;
  outstandingPaisa: number;
  utilityPaisa: number;
  totalRooms: number;
  occupiedRooms: number;
  activeTenants: number;
  pendingApprovals: number;
  overdueBills: number;
  draftBills: number;
};

export function dashboardStats(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): DashboardStats {
  const prop = propertyId ? "AND b.property_id = ?" : "";
  const billParams = propertyId ? [landlordId, month, propertyId] : [landlordId, month];
  const bills = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN b.published_at IS NOT NULL THEN b.total_paisa ELSE 0 END),0) AS billed,
        COALESCE(SUM(CASE WHEN b.published_at IS NOT NULL THEN b.rent_paisa ELSE 0 END),0) AS rent,
        COALESCE(SUM(CASE WHEN b.published_at IS NOT NULL THEN b.paid_paisa ELSE 0 END),0) AS collected,
        COALESCE(SUM(CASE WHEN b.published_at IS NOT NULL AND b.total_paisa > b.paid_paisa
          THEN b.total_paisa - b.paid_paisa ELSE 0 END),0) AS outstanding,
        COALESCE(SUM(CASE WHEN b.status = 'draft' THEN 1 ELSE 0 END),0) AS drafts
       FROM bills b WHERE b.landlord_id = ? AND b.month = ? ${prop}`,
    )
    .get(...billParams) as { billed: number; rent: number; collected: number; outstanding: number; drafts: number };

  const utilityParams = propertyId ? [landlordId, month, propertyId] : [landlordId, month];
  const utility = db
    .prepare(
      `SELECT COALESCE(SUM(e.amount_paisa),0) AS n FROM monthly_expenses e
       JOIN properties p ON p.id = e.property_id
       WHERE p.landlord_id = ? AND e.month = ? ${propertyId ? "AND e.property_id = ?" : ""}`,
    )
    .get(...utilityParams) as { n: number };

  const roomsParams = propertyId ? [landlordId, propertyId] : [landlordId];
  const rooms = db
    .prepare(
      `SELECT COUNT(DISTINCT r.id) AS total_rooms,
        COUNT(DISTINCT CASE WHEN a.is_active = 1 AND t.status = 'active' THEN r.id END) AS occupied_rooms
       FROM rooms r JOIN properties p ON p.id = r.property_id
       LEFT JOIN tenant_assignments a ON a.room_id = r.id
       LEFT JOIN tenants t ON t.id = a.tenant_id
       WHERE p.landlord_id = ? AND p.archived = 0 ${propertyId ? "AND p.id = ?" : ""}`,
    )
    .get(...roomsParams) as { total_rooms: number; occupied_rooms: number };

  const tenants = db
    .prepare(
      `SELECT COUNT(DISTINCT t.id) AS n FROM tenants t
       JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       JOIN rooms r ON r.id = a.room_id
       WHERE t.landlord_id = ? AND t.status = 'active' ${propertyId ? "AND r.property_id = ?" : ""}`,
    )
    .get(...(propertyId ? [landlordId, propertyId] : [landlordId])) as { n: number };

  const pending = db
    .prepare(
      `SELECT COUNT(*) AS n FROM payment_submissions ps JOIN bills b ON b.id = ps.bill_id
       WHERE b.landlord_id = ? AND ps.status = 'pending' ${propertyId ? "AND b.property_id = ?" : ""}`,
    )
    .get(...(propertyId ? [landlordId, propertyId] : [landlordId])) as { n: number };

  const overdue = db
    .prepare(
      `SELECT COUNT(*) AS n FROM bills b
       WHERE b.landlord_id = ? AND b.status = 'overdue' ${propertyId ? "AND b.property_id = ?" : ""}`,
    )
    .get(...(propertyId ? [landlordId, propertyId] : [landlordId])) as { n: number };

  return {
    billedPaisa: bills.billed,
    rentPaisa: bills.rent,
    collectedPaisa: bills.collected,
    outstandingPaisa: bills.outstanding,
    utilityPaisa: utility.n,
    totalRooms: rooms.total_rooms,
    occupiedRooms: rooms.occupied_rooms,
    activeTenants: tenants.n,
    pendingApprovals: pending.n,
    overdueBills: overdue.n,
    draftBills: bills.drafts,
  };
}

export type ChartPoint = {
  month: string;
  billedPaisa: number;
  collectedPaisa: number;
  expensesPaisa: number;
};

export function collectionSeries(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): ChartPoint[] {
  const months = previousMonths(month, 6);
  const placeholders = months.map(() => "?").join(",");
  const prop = propertyId ? "AND b.property_id = ?" : "";
  const params = propertyId
    ? [landlordId, ...months, propertyId]
    : [landlordId, ...months];

  const bills = db
    .prepare(
      `SELECT b.month,
        COALESCE(SUM(b.total_paisa),0) AS billed,
        COALESCE(SUM(b.paid_paisa),0) AS collected
       FROM bills b
       WHERE b.landlord_id = ? AND b.published_at IS NOT NULL AND b.month IN (${placeholders}) ${prop}
       GROUP BY b.month`,
    )
    .all(...params) as { month: string; billed: number; collected: number }[];

  const expenses = db
    .prepare(
      `SELECT e.month, COALESCE(SUM(e.amount_paisa),0) AS total
       FROM monthly_expenses e JOIN properties p ON p.id = e.property_id
       WHERE p.landlord_id = ? AND e.month IN (${placeholders}) ${propertyId ? "AND e.property_id = ?" : ""}
       GROUP BY e.month`,
    )
    .all(...params) as { month: string; total: number }[];

  const payments = db
    .prepare(
      `SELECT substr(pay.paid_at,1,7) AS month, COALESCE(SUM(pay.amount_paisa),0) AS total
       FROM payments pay JOIN bills b ON b.id = pay.bill_id
       WHERE b.landlord_id = ? AND substr(pay.paid_at,1,7) IN (${placeholders}) ${prop}
       GROUP BY substr(pay.paid_at,1,7)`,
    )
    .all(...params) as { month: string; total: number }[];

  const billMap = new Map(bills.map((b) => [b.month, b]));
  const expenseMap = new Map(expenses.map((e) => [e.month, e.total]));
  const paymentMap = new Map(payments.map((p) => [p.month, p.total]));
  return months.map((m) => ({
    month: m,
    billedPaisa: billMap.get(m)?.billed ?? 0,
    collectedPaisa: paymentMap.get(m) ?? billMap.get(m)?.collected ?? 0,
    expensesPaisa: expenseMap.get(m) ?? 0,
  }));
}

export function statusBreakdown(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): Array<{ status: string; count: number; amountPaisa: number }> {
  return db
    .prepare(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_paisa),0) AS amountPaisa
       FROM bills WHERE landlord_id = ? AND month = ? ${propertyId ? "AND property_id = ?" : ""}
       GROUP BY status`,
    )
    .all(...(propertyId ? [landlordId, month, propertyId] : [landlordId, month])) as Array<{
    status: string;
    count: number;
    amountPaisa: number;
  }>;
}

export type RecentSubmission = {
  id: string;
  amount_paisa: number;
  method: string;
  transaction_id: string;
  status: string;
  created_at: string;
  bill_id: string;
  month: string;
  tenant_name: string;
  property_name: string;
};

export function recentSubmissions(
  db: Db,
  landlordId: string,
  opts: { limit?: number; propertyId?: string; status?: string; month?: string } = {},
): RecentSubmission[] {
  const clauses = ["b.landlord_id = ?"];
  const params: unknown[] = [landlordId];
  if (opts.propertyId) {
    clauses.push("b.property_id = ?");
    params.push(opts.propertyId);
  }
  if (opts.status) {
    clauses.push("ps.status = ?");
    params.push(opts.status);
  }
  if (opts.month) {
    clauses.push("b.month = ?");
    params.push(opts.month);
  }
  params.push(opts.limit ?? 8);
  return db
    .prepare(
      `SELECT ps.id, ps.amount_paisa, ps.method, ps.transaction_id, ps.status, ps.created_at,
              b.id AS bill_id, b.month, t.full_name AS tenant_name, p.name AS property_name
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN tenants t ON t.id = ps.tenant_id
       JOIN properties p ON p.id = b.property_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY ps.created_at DESC LIMIT ?`,
    )
    .all(...params) as RecentSubmission[];
}

export type ActivityRow = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: string | null;
  created_at: string;
  actor_name: string | null;
};

export function recentActivity(db: Db, landlordId: string, limit = 10): ActivityRow[] {
  return db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.metadata, a.created_at, u.name AS actor_name
       FROM activity_logs a LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.landlord_id = ? ORDER BY a.created_at DESC LIMIT ?`,
    )
    .all(landlordId, limit) as ActivityRow[];
}

export type OutstandingTenant = {
  tenant_id: string;
  tenant_name: string;
  property_name: string;
  room_name: string | null;
  outstanding_paisa: number;
  oldest_due_date: string;
};

export function outstandingTenants(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): OutstandingTenant[] {
  return db
    .prepare(
      `SELECT t.id AS tenant_id, t.full_name AS tenant_name, p.name AS property_name, r.name AS room_name,
              SUM(b.total_paisa - b.paid_paisa) AS outstanding_paisa,
              MIN(b.due_date) AS oldest_due_date
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.landlord_id = ? AND b.month = ? AND b.published_at IS NOT NULL AND b.total_paisa > b.paid_paisa
         ${propertyId ? "AND b.property_id = ?" : ""}
       GROUP BY t.id, p.name, r.name
       ORDER BY outstanding_paisa DESC LIMIT 8`,
    )
    .all(...(propertyId ? [landlordId, month, propertyId] : [landlordId, month])) as OutstandingTenant[];
}

export type PaymentMethodTotal = { method: string; count: number; amountPaisa: number };

export function paymentMethodTotals(
  db: Db,
  landlordId: string,
  month: string,
  propertyId?: string,
): PaymentMethodTotal[] {
  return db
    .prepare(
      `SELECT pay.method, COUNT(*) AS count, COALESCE(SUM(pay.amount_paisa),0) AS amountPaisa
       FROM payments pay JOIN bills b ON b.id = pay.bill_id
       WHERE b.landlord_id = ? AND b.month = ? ${propertyId ? "AND b.property_id = ?" : ""}
       GROUP BY pay.method ORDER BY amountPaisa DESC`,
    )
    .all(...(propertyId ? [landlordId, month, propertyId] : [landlordId, month])) as PaymentMethodTotal[];
}
