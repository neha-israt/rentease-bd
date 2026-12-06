import Link from "next/link";
import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { tenantPaymentHistory } from "@/lib/queries/tenant";
import {
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  methodLabel,
  monthLabelFor,
  t,
  toLocaleDigits,
} from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "nav.payments") };
}

export default async function PortalPaymentsPage() {
  const { user, tenant } = await requireTenant();
  const locale = user.locale;
  const db = getDb();
  const history = tenantPaymentHistory(db, tenant.id);
  const approved = history.filter((p) => p.status === "approved");
  const pending = history.filter((p) => p.status === "pending");
  const rejected = history.filter((p) => p.status === "rejected");
  const approvedTotal = approved.reduce((a, b) => a + b.amount_paisa, 0);
  const pendingTotal = pending.reduce((a, b) => a + b.amount_paisa, 0);

  return (
    <div className="space-y-6">
      <PageHeader title={t(locale, "pay.title")} description={t(locale, "pay.description")} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "pay.approvedTotal")}
          value={formatBDTFor(approvedTotal, locale)}
          tone="success"
        />
        <StatCard
          label={t(locale, "common.pendingVerification")}
          value={formatBDTFor(pendingTotal, locale)}
          tone={pendingTotal ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "pay.approved")}
          value={toLocaleDigits(approved.length, locale)}
          hint={t(locale, "common.immutableEntries")}
        />
        <StatCard
          label={t(locale, "pay.rejected")}
          value={toLocaleDigits(rejected.length, locale)}
          hint={t(locale, "common.resubmitHint")}
          tone={rejected.length ? "danger" : "default"}
        />
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-10 w-10" />}
          title={t(locale, "pay.emptyTitle")}
          description={t(locale, "pay.emptyDesc")}
        />
      ) : (
        <Card>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "bill.submitted")}</Th>
                <Th>{t(locale, "pay.bill")}</Th>
                <Th>{t(locale, "common.amount")}</Th>
                <Th>{t(locale, "bill.methodTrx")}</Th>
                <Th>{t(locale, "bill.paymentDate")}</Th>
                <Th>{t(locale, "common.status")}</Th>
                <Th>{t(locale, "common.receipt")}</Th>
                <Th>{t(locale, "pay.reviewed")}</Th>
              </tr>
            </thead>
            <tbody>
              {history.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">
                    {formatDateTimeFor(p.created_at, locale)}
                  </Td>
                  <Td>
                    <Link
                      href={`/portal/bills/${p.bill_id}`}
                      className="font-medium text-navy-900 hover:underline"
                    >
                      {monthLabelFor(p.month, locale)}
                    </Link>
                    <p className="text-xs text-navy-400">{p.property_name}</p>
                  </Td>
                  <Td className="whitespace-nowrap font-medium">
                    {formatBDTFor(p.amount_paisa, locale)}
                  </Td>
                  <Td>
                    <p>{methodLabel(locale, p.method)}</p>
                    <p className="font-mono text-xs text-navy-500">{p.transaction_id}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">
                    {formatDateFor(p.payment_date, locale)}
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={p.status} locale={locale} />
                    {p.rejection_reason ? (
                      <p className="mt-1 max-w-[220px] text-xs text-red-600">{p.rejection_reason}</p>
                    ) : null}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {p.payment_id && p.status === "approved" ? (
                      <Link
                        href={`/receipts/${p.payment_id}`}
                        className="font-mono text-xs font-semibold text-brand-700 hover:underline"
                      >
                        {p.receipt_no ?? t(locale, "common.view")}
                      </Link>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-navy-400">
                    {p.reviewed_at ? formatDateTimeFor(p.reviewed_at, locale) : "—"}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}
