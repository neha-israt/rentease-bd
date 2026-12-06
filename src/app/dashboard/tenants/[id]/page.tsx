import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Mail, Phone, ShieldCheck } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getTenant, listTenants } from "@/lib/services/properties";
import { listBills } from "@/lib/queries/bills";
import { tenantPaymentHistory } from "@/lib/queries/tenant";
import { tenantPropertyOptions } from "@/lib/queries/forms";
import { formatDate, formatDateTime, monthLabel } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, PaymentStatusBadge, DemoBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";
import { InviteTenantButton } from "@/components/tenants/invite-tenant-button";
import { DeleteButton } from "@/components/ui/delete-button";

export const metadata: Metadata = { title: "Tenant" };

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { landlord } = await requireLandlord();
  const { id } = await params;
  const db = getDb();
  let tenant;
  try {
    tenant = getTenant(db, landlord.id, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const all = listTenants(db, landlord.id);
  const row = all.find((t) => t.id === tenant.id);
  const bills = listBills(db, landlord.id, { tenantId: tenant.id });
  const payments = tenantPaymentHistory(db, tenant.id);
  const properties = tenantPropertyOptions(db, landlord.id);
  const outstanding = bills
    .filter((b) => b.status !== "draft")
    .reduce((acc, b) => acc + Math.max(0, b.total_paisa - b.paid_paisa), 0);
  const pending = bills.reduce((acc, b) => acc + b.pending_paisa, 0);
  const paidTotal = bills
    .filter((b) => b.status !== "draft")
    .reduce((acc, b) => acc + b.paid_paisa, 0);

  const editValue = {
    id: tenant.id,
    full_name: tenant.full_name,
    phone: tenant.phone,
    email: tenant.email,
    monthly_rent_paisa: tenant.monthly_rent_paisa,
    move_in_date: tenant.move_in_date,
    status: tenant.status,
    property_id: row?.property_id ?? null,
    room_id: row?.room_id ?? null,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/tenants" className="mb-3 inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" /> All tenants
        </Link>
        <PageHeader
          title={tenant.full_name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {row?.property_name ?? "No property"} · {row?.room_name ?? "No active room"} · Move-in {formatDate(tenant.move_in_date)}
              {tenant.is_demo ? <DemoBadge /> : null}
            </span>
          }
          actions={
            <>
              <TenantFormDialog properties={properties} tenant={editValue} />
              <InviteTenantButton tenantId={tenant.id} initialEmail={tenant.email} activated={Boolean(tenant.user_id)} />
              <DeleteButton
                url={`/api/tenants/${tenant.id}`}
                confirmText={`Delete ${tenant.full_name}? This is only possible when there is no billing history.`}
                label="Delete"
                redirectTo="/dashboard/tenants"
              />
            </>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Monthly rent" value={formatBDT(tenant.monthly_rent_paisa)} />
        <StatCard label="Outstanding" value={formatBDT(outstanding)} tone={outstanding > 0 ? "warning" : "default"} />
        <StatCard label="Pending verification" value={formatBDT(pending)} tone={pending > 0 ? "warning" : "default"} />
        <StatCard label="Approved payments" value={formatBDT(paidTotal)} tone="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Tenant profile</CardTitle>
            <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
              {tenant.status === "active" ? "Active" : "Inactive"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">Phone</p>
                <p className="text-navy-900">{tenant.phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">Email</p>
                <p className="text-navy-900">{tenant.email ?? "Not provided"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">Tenant portal</p>
                <p className="text-navy-900">
                  {tenant.user_id ? "Account activated — tenant can log in and submit payments." : "Not activated. Send an invitation to give portal access."}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-navy-50 pt-3">
              <div>
                <p className="text-xs text-navy-400">Move-in date</p>
                <p className="font-medium text-navy-900">{formatDate(tenant.move_in_date)}</p>
              </div>
              <div>
                <p className="text-xs text-navy-400">Monthly rent</p>
                <p className="font-medium text-navy-900">{formatBDT(tenant.monthly_rent_paisa)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Current assignment</CardTitle>
            <TenantFormDialog properties={properties} tenant={editValue} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-4">
              <p className="text-xs uppercase tracking-wide text-navy-400">Property</p>
              <p className="mt-1 text-base font-semibold text-navy-900">{row?.property_name ?? "No active property"}</p>
              <p className="mt-0.5 text-sm text-navy-500">{row?.room_name ?? "No active room"}</p>
            </div>
            <p className="text-xs text-navy-400">
              Changing the room ends the current assignment and starts a new one from today. Published bills keep the original room and amounts.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/dashboard/bills?property=${row?.property_id ?? ""}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                View property bills
              </Link>
              {row?.property_id ? (
                <Link href={`/dashboard/properties/${row.property_id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                  Manage property
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Bills</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Every bill is preserved with its original calculation snapshot.</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Month</Th>
              <Th>Total</Th>
              <Th>Paid</Th>
              <Th>Pending</Th>
              <Th>Status</Th>
              <Th>Due date</Th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <EmptyRow colSpan={6}>No bills yet.</EmptyRow>
            ) : (
              bills.map((bill) => (
                <tr key={bill.id}>
                  <Td>
                    <Link href={`/dashboard/bills/${bill.id}`} className="font-medium text-navy-900 hover:underline">
                      {monthLabel(bill.month)}
                    </Link>
                  </Td>
                  <Td>{formatBDT(bill.total_paisa)}</Td>
                  <Td>{formatBDT(bill.paid_paisa)}</Td>
                  <Td>{bill.pending_paisa ? formatBDT(bill.pending_paisa) : "—"}</Td>
                  <Td><BillStatusBadge status={bill.status} /></Td>
                  <Td>{formatDate(bill.due_date)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Payment submissions</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Tenant-submitted TrxIDs, including rejected attempts. Approved payments are immutable.</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Submitted</Th>
              <Th>Bill</Th>
              <Th>Amount</Th>
              <Th>Method / TrxID</Th>
              <Th>Status</Th>
              <Th>Reviewed</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={6}>No payment submissions yet.</EmptyRow>
            ) : (
              payments.map((payment) => (
                <tr key={payment.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTime(payment.created_at)}</Td>
                  <Td>
                    <Link href={`/dashboard/bills/${payment.bill_id}`} className="hover:underline">
                      {monthLabel(payment.month)}
                    </Link>
                  </Td>
                  <Td>{formatBDT(payment.amount_paisa)}</Td>
                  <Td>
                    <p className="capitalize">{payment.method.replace("_", " ")}</p>
                    <p className="font-mono text-xs text-navy-400">{payment.transaction_id}</p>
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={payment.status} />
                    {payment.rejection_reason ? <p className="mt-1 max-w-[220px] text-xs text-red-600">{payment.rejection_reason}</p> : null}
                  </Td>
                  <Td className="text-xs text-navy-400">{payment.reviewed_at ? formatDateTime(payment.reviewed_at) : "—"}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  );
}
