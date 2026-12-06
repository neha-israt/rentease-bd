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
import { formatBDTFor, formatDateFor, formatDateTimeFor, methodLabel, monthLabelFor, t, type Locale } from "@/lib/i18n";
import { PageHeader, StatCard } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, PaymentStatusBadge, DemoBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";
import { InviteTenantButton } from "@/components/tenants/invite-tenant-button";
import { DeleteButton } from "@/components/ui/delete-button";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.tenant") };
}

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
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
          <ArrowLeft className="h-4 w-4" /> {t(locale, "ld.tenant.all")}
        </Link>
        <PageHeader
          title={tenant.full_name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {row?.property_name ?? t(locale, "ld.tenant.noProperty")} · {row?.room_name ?? t(locale, "ld.tenant.noRoom")} ·{" "}
              {t(locale, "ld.tenant.moveIn", { date: formatDateFor(tenant.move_in_date, locale) })}
              {tenant.is_demo ? <DemoBadge locale={locale} /> : null}
            </span>
          }
          actions={
            <>
              <TenantFormDialog properties={properties} tenant={editValue} />
              <InviteTenantButton tenantId={tenant.id} initialEmail={tenant.email} activated={Boolean(tenant.user_id)} />
              <DeleteButton
                url={`/api/tenants/${tenant.id}`}
                confirmText={t(locale, "ld.tenant.deleteConfirm", { name: tenant.full_name })}
                label={t(locale, "ld.delete")}
                redirectTo="/dashboard/tenants"
              />
            </>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t(locale, "ld.tenant.monthlyRent")} value={formatBDTFor(tenant.monthly_rent_paisa, locale)} />
        <StatCard label={t(locale, "ld.outstanding")} value={formatBDTFor(outstanding, locale)} tone={outstanding > 0 ? "warning" : "default"} />
        <StatCard
          label={t(locale, "ld.tenant.pendingVerification")}
          value={formatBDTFor(pending, locale)}
          tone={pending > 0 ? "warning" : "default"}
        />
        <StatCard label={t(locale, "ld.tenant.approvedPayments")} value={formatBDTFor(paidTotal, locale)} tone="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "ld.tenant.profile")}</CardTitle>
            <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
              {tenant.status === "active" ? t(locale, "ld.active") : t(locale, "ld.inactive")}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">{t(locale, "ld.phone")}</p>
                <p className="text-navy-900">{tenant.phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">{t(locale, "ld.email")}</p>
                <p className="text-navy-900">{tenant.email ?? t(locale, "ld.tenant.notProvided")}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-navy-400" />
              <div>
                <p className="text-xs text-navy-400">{t(locale, "ld.tenant.portal")}</p>
                <p className="text-navy-900">
                  {tenant.user_id ? t(locale, "ld.tenant.portalActive") : t(locale, "ld.tenant.portalInactive")}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-navy-50 pt-3">
              <div>
                <p className="text-xs text-navy-400">{t(locale, "ld.tenant.moveInDate")}</p>
                <p className="font-medium text-navy-900">{formatDateFor(tenant.move_in_date, locale)}</p>
              </div>
              <div>
                <p className="text-xs text-navy-400">{t(locale, "ld.tenant.monthlyRent")}</p>
                <p className="font-medium text-navy-900">{formatBDTFor(tenant.monthly_rent_paisa, locale)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "ld.tenant.currentAssignment")}</CardTitle>
            <TenantFormDialog properties={properties} tenant={editValue} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-4">
              <p className="text-xs uppercase tracking-wide text-navy-400">{t(locale, "ld.property")}</p>
              <p className="mt-1 text-base font-semibold text-navy-900">
                {row?.property_name ?? t(locale, "ld.tenant.noActiveProperty")}
              </p>
              <p className="mt-0.5 text-sm text-navy-500">{row?.room_name ?? t(locale, "ld.tenant.noRoom")}</p>
            </div>
            <p className="text-xs text-navy-400">{t(locale, "ld.tenant.assignmentNote")}</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/dashboard/bills?property=${row?.property_id ?? ""}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t(locale, "ld.tenant.viewPropertyBills")}
              </Link>
              {row?.property_id ? (
                <Link href={`/dashboard/properties/${row.property_id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                  {t(locale, "ld.tenant.manageProperty")}
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "ld.tenant.bills")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.tenant.billsDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.month")}</Th>
              <Th>{t(locale, "ld.total")}</Th>
              <Th>{t(locale, "ld.paid")}</Th>
              <Th>{t(locale, "ld.pending")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th>{t(locale, "ld.due")}</Th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <EmptyRow colSpan={6}>{t(locale, "ld.tenant.noBills")}</EmptyRow>
            ) : (
              bills.map((bill) => (
                <tr key={bill.id}>
                  <Td>
                    <Link href={`/dashboard/bills/${bill.id}`} className="font-medium text-navy-900 hover:underline">
                      {monthLabelFor(bill.month, locale)}
                    </Link>
                  </Td>
                  <Td>{formatBDTFor(bill.total_paisa, locale)}</Td>
                  <Td>{formatBDTFor(bill.paid_paisa, locale)}</Td>
                  <Td>{bill.pending_paisa ? formatBDTFor(bill.pending_paisa, locale) : "—"}</Td>
                  <Td><BillStatusBadge status={bill.status} locale={locale} /></Td>
                  <Td>{formatDateFor(bill.due_date, locale)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "ld.tenant.submissions")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.tenant.submissionsDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.submitted")}</Th>
              <Th>{t(locale, "ld.bill")}</Th>
              <Th>{t(locale, "ld.amount")}</Th>
              <Th>{t(locale, "ld.methodTrx")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th>{t(locale, "ld.reviewed")}</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={6}>{t(locale, "ld.tenant.noSubmissions")}</EmptyRow>
            ) : (
              payments.map((payment) => (
                <tr key={payment.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTimeFor(payment.created_at, locale)}</Td>
                  <Td>
                    <Link href={`/dashboard/bills/${payment.bill_id}`} className="hover:underline">
                      {monthLabelFor(payment.month, locale)}
                    </Link>
                  </Td>
                  <Td>{formatBDTFor(payment.amount_paisa, locale)}</Td>
                  <Td>
                    <p>{methodLabel(locale, payment.method)}</p>
                    <p className="font-mono text-xs text-navy-400">{payment.transaction_id}</p>
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={payment.status} locale={locale} />
                    {payment.rejection_reason ? <p className="mt-1 max-w-[220px] text-xs text-red-600">{payment.rejection_reason}</p> : null}
                  </Td>
                  <Td className="text-xs text-navy-400">{payment.reviewed_at ? formatDateTimeFor(payment.reviewed_at, locale) : "—"}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  );
}
