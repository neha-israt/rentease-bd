import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getBillDetail } from "@/lib/queries/bills";
import { billItemLabel, billItemNote, parseBillSnapshot } from "@/lib/bill-text";
import { todayDhaka } from "@/lib/dates";
import {
  categoryLabel,
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  methodLabel,
  monthLabelFor,
  t,
} from "@/lib/i18n";
import { PageHeader, StatCard, Alert, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { PaymentSubmissionForm } from "@/components/portal/payment-submission-form";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "meta.billDetail") };
}

export default async function PortalBillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, tenant } = await requireTenant();
  const locale = user.locale;
  const { id } = await params;
  let detail;
  try {
    detail = getBillDetail(getDb(), id, { tenantId: tenant.id });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    if (error instanceof ApiError && error.status === 403) notFound();
    throw error;
  }
  const { bill, property, room, items, submissions, payments, pending_paisa } = detail;
  const snapshot = parseBillSnapshot(bill.calculation_snapshot);
  const billTenantName = detail.tenant.full_name;
  const billRoomName = room?.name ?? null;
  const outstanding = Math.max(0, bill.total_paisa - bill.paid_paisa);
  const available = Math.max(0, bill.total_paisa - bill.paid_paisa - pending_paisa);
  const rejected = submissions.filter((s) => s.status === "rejected");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/portal/bills"
          className="mb-3 inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800"
        >
          <ArrowLeft className="h-4 w-4" /> {t(locale, "bill.back")}
        </Link>
        <PageHeader
          title={t(locale, "bill.title", { month: monthLabelFor(bill.month, locale) })}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {property.name}
              {room ? ` · ${room.name}` : ""} ·{" "}
              {t(locale, "common.due", { date: formatDateFor(bill.due_date, locale) })} ·{" "}
              <BillStatusBadge status={bill.status} locale={locale} />
            </span>
          }
        />
      </div>

      {rejected.length > 0 ? (
        <Alert variant="error" title={t(locale, "bill.rejectedTitle")}>
          {rejected[0].rejection_reason ?? t(locale, "bill.rejectedDefault")}{" "}
          {t(locale, "bill.rejectedHint")}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t(locale, "bill.totalPayable")} value={formatBDTFor(bill.total_paisa, locale)} />
        <StatCard
          label={t(locale, "bill.approvedPaid")}
          value={formatBDTFor(bill.paid_paisa, locale)}
          tone="success"
        />
        <StatCard
          label={t(locale, "common.pendingVerification")}
          value={formatBDTFor(pending_paisa, locale)}
          tone={pending_paisa ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "common.outstanding")}
          value={formatBDTFor(outstanding, locale)}
          tone={outstanding ? "warning" : "success"}
        />
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "bill.breakdown")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "bill.breakdownDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "bill.item")}</Th>
              <Th>{t(locale, "common.method")}</Th>
              <Th className="hidden sm:table-cell">{t(locale, "bill.calculation")}</Th>
              <Th className="text-right">{t(locale, "common.amount")}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const label = billItemLabel(locale, item);
              const note = billItemNote(locale, item, {
                snapshot,
                tenantName: billTenantName,
                roomName: billRoomName,
              });
              return (
                <tr key={item.id}>
                  <Td>
                    <p className="font-medium text-navy-900">{label}</p>
                    <p className="text-[11px] uppercase tracking-wide text-navy-400">
                      {categoryLabel(locale, item.category)}
                    </p>
                    <p className="mt-1 text-xs text-navy-500 sm:hidden">{note}</p>
                  </Td>
                  <Td>
                    {item.allocation_method ? (
                      <Badge variant={item.allocation_method === "equal" ? "info" : "purple"}>
                        {item.allocation_method === "equal"
                          ? t(locale, "bill.equalSplit")
                          : t(locale, "bill.customAllocation")}
                      </Badge>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </Td>
                  <Td className="hidden max-w-[360px] text-xs leading-relaxed text-navy-500 sm:table-cell">
                    {note}
                  </Td>
                  <Td className="whitespace-nowrap text-right font-medium">
                    {formatBDTFor(item.amount_paisa, locale)}
                  </Td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-navy-50/60">
              <Td colSpan={3} className="font-semibold text-navy-900">
                {t(locale, "bill.totalPayable")}
              </Td>
              <Td className="whitespace-nowrap text-right text-base font-semibold text-navy-900">
                {formatBDTFor(bill.total_paisa, locale)}
              </Td>
            </tr>
          </tfoot>
        </TableWrap>
        <CardContent className="border-t border-navy-100 text-xs text-navy-400">
          {t(locale, "bill.publishedNotice", {
            datetime: bill.published_at
              ? formatDateTimeFor(bill.published_at, locale)
              : t(locale, "common.noData"),
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "bill.submitPayment")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "bill.submitDesc")}</p>
          </div>
          <ShieldCheck className="h-4 w-4 text-brand-600" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-navy-100 bg-navy-50/40 px-3 py-2 text-xs text-navy-600">
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span>{t(locale, "bill.remainingAvailable")}</span>
              <span className="font-semibold text-navy-900">{formatBDTFor(available, locale)}</span>
            </p>
            {pending_paisa > 0 ? (
              <p className="mt-1 text-navy-500">
                {t(locale, "bill.pendingReserved", {
                  amount: formatBDTFor(pending_paisa, locale),
                })}
              </p>
            ) : null}
          </div>
          <PaymentSubmissionForm
            billId={bill.id}
            availablePaisa={available}
            defaultAmountPaisa={outstanding}
            today={todayDhaka()}
            locale={locale}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "bill.submissions")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "bill.submissionsDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "bill.submitted")}</Th>
              <Th>{t(locale, "common.amount")}</Th>
              <Th>{t(locale, "bill.methodTrx")}</Th>
              <Th>{t(locale, "common.status")}</Th>
              <Th>{t(locale, "bill.proof")}</Th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <EmptyRow colSpan={5}>{t(locale, "bill.noSubmissions")}</EmptyRow>
            ) : (
              submissions.map((s) => (
                <tr key={s.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">
                    {formatDateTimeFor(s.created_at, locale)}
                  </Td>
                  <Td className="whitespace-nowrap font-medium">
                    {formatBDTFor(s.amount_paisa, locale)}
                  </Td>
                  <Td>
                    <p>{methodLabel(locale, s.method)}</p>
                    <p className="font-mono text-xs text-navy-500">{s.transaction_id}</p>
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={s.status} locale={locale} />
                    {s.rejection_reason ? (
                      <p className="mt-1 max-w-[220px] text-xs text-red-600">{s.rejection_reason}</p>
                    ) : null}
                  </Td>
                  <Td>
                    {s.screenshot_path ? (
                      <a
                        href={`/api/uploads/${s.screenshot_path}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                      >
                        {t(locale, "common.view")} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">{t(locale, "common.none")}</span>
                    )}
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "bill.approvedPayments")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "bill.approvedPaymentsDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "common.approved")}</Th>
              <Th>{t(locale, "common.amount")}</Th>
              <Th>{t(locale, "common.method")}</Th>
              <Th>{t(locale, "common.trxId")}</Th>
              <Th>{t(locale, "bill.paymentDate")}</Th>
              <Th>{t(locale, "common.receipt")}</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={6}>{t(locale, "bill.noApproved")}</EmptyRow>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">
                    {formatDateTimeFor(p.created_at, locale)}
                  </Td>
                  <Td className="font-medium text-emerald-700">
                    {formatBDTFor(p.amount_paisa, locale)}
                  </Td>
                  <Td>{methodLabel(locale, p.method)}</Td>
                  <Td className="font-mono text-xs">{p.transaction_id}</Td>
                  <Td className="whitespace-nowrap">{formatDateFor(p.paid_at, locale)}</Td>
                  <Td>
                    <Link
                      href={`/receipts/${p.id}`}
                      className="font-mono text-xs font-semibold text-brand-700 hover:underline"
                    >
                      {p.receipt_no ?? t(locale, "common.view")}
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      {bill.paid_paisa >= bill.total_paisa ? (
        <EmptyState
          title={t(locale, "bill.fullyPaidTitle")}
          description={t(locale, "bill.fullyPaidDesc")}
        />
      ) : null}
    </div>
  );
}
