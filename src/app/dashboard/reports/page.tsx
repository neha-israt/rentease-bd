import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, Download, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { propertyReport, reportTotals } from "@/lib/queries/reports";
import { paymentMethodTotals } from "@/lib/queries/dashboard";
import { currentMonth, monthOptionsFor } from "@/lib/dates";
import { formatBDTFor, methodLabel, monthLabelFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.reports.title") };
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  const month = params.month || currentMonth();
  const propertyId = params.property || undefined;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const rows = propertyReport(db, landlord.id, month, propertyId);
  const totals = reportTotals(rows);
  const methods = paymentMethodTotals(db, landlord.id, month, propertyId);
  const collectionRate = totals.expectedPaisa
    ? Math.round((totals.collectedPaisa / totals.expectedPaisa) * 100)
    : 0;
  const exportQuery = new URLSearchParams({ month });
  if (propertyId) exportQuery.set("property", propertyId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.reports.title")}
        description={t(locale, "ld.reports.description")}
        actions={
          <Link
            href={`/api/reports/export?${exportQuery.toString()}`}
            className={buttonClasses({ size: "sm" })}
            prefetch={false}
          >
            <Download className="h-4 w-4" /> {t(locale, "ld.reports.export")}
          </Link>
        }
      />

      <LandlordFilters
        basePath="/dashboard/reports"
        month={month}
        monthOptions={monthOptionsFor(18, locale)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
        locale={locale}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "ld.reports.expected")}
          value={formatBDTFor(totals.expectedPaisa, locale)}
          hint={t(locale, totals.billedTenants === 1 ? "ld.reports.billedTenants" : "ld.reports.billedTenantsMany", {
            count: toLocaleDigits(totals.billedTenants, locale),
          })}
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.reports.collected")}
          value={formatBDTFor(totals.collectedPaisa, locale)}
          hint={t(locale, "ld.reports.collectionRate", { percent: toLocaleDigits(collectionRate, locale) })}
          tone="success"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.outstanding")}
          value={formatBDTFor(totals.outstandingPaisa, locale)}
          hint={t(locale, "ld.reports.outstandingHint")}
          tone={totals.outstandingPaisa > 0 ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "ld.reports.utility")}
          value={formatBDTFor(totals.utilityPaisa, locale)}
          hint={monthLabelFor(month, locale)}
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-10 w-10" />}
          title={t(locale, "ld.reports.emptyTitle")}
          description={t(locale, "ld.reports.emptyDesc")}
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              {t(locale, "ld.reports.goToProperties")}
            </Link>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.reports.performance", { month: monthLabelFor(month, locale) })}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.reports.performanceDesc")}</p>
            </div>
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.property")}</Th>
                <Th>{t(locale, "ld.tenants")}</Th>
                <Th>{t(locale, "ld.reports.expected")}</Th>
                <Th>{t(locale, "ld.reports.collected")}</Th>
                <Th>{t(locale, "ld.outstanding")}</Th>
                <Th>{t(locale, "ld.reports.pending")}</Th>
                <Th>{t(locale, "ld.reports.utilities")}</Th>
                <Th className="text-right">{t(locale, "ld.reports.collection")}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const rate = row.expected_paisa
                  ? Math.round((row.collected_paisa / row.expected_paisa) * 100)
                  : 0;
                return (
                  <tr key={row.property_id}>
                    <Td>
                      <Link
                        href={`/dashboard/properties/${row.property_id}`}
                        className="font-medium text-navy-900 hover:underline"
                      >
                        {row.property_name}
                      </Link>
                    </Td>
                    <Td>{toLocaleDigits(row.billed_tenants, locale)}</Td>
                    <Td className="whitespace-nowrap">{formatBDTFor(row.expected_paisa, locale)}</Td>
                    <Td className="whitespace-nowrap text-emerald-700">{formatBDTFor(row.collected_paisa, locale)}</Td>
                    <Td className={`whitespace-nowrap ${row.outstanding_paisa > 0 ? "font-medium text-amber-700" : ""}`}>
                      {formatBDTFor(row.outstanding_paisa, locale)}
                    </Td>
                    <Td className="whitespace-nowrap text-violet-700">
                      {row.pending_paisa ? formatBDTFor(row.pending_paisa, locale) : "—"}
                    </Td>
                    <Td className="whitespace-nowrap">{formatBDTFor(row.utility_paisa, locale)}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-navy-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${Math.min(100, rate)}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-medium text-navy-700">
                          {toLocaleDigits(rate, locale)}%
                        </span>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td className="font-semibold text-navy-900">{t(locale, "ld.reports.allProperties")}</Td>
                <Td className="font-semibold">{toLocaleDigits(totals.billedTenants, locale)}</Td>
                <Td className="whitespace-nowrap font-semibold">{formatBDTFor(totals.expectedPaisa, locale)}</Td>
                <Td className="whitespace-nowrap font-semibold text-emerald-700">{formatBDTFor(totals.collectedPaisa, locale)}</Td>
                <Td className="whitespace-nowrap font-semibold text-amber-700">{formatBDTFor(totals.outstandingPaisa, locale)}</Td>
                <Td className="whitespace-nowrap font-semibold text-violet-700">
                  {totals.pendingPaisa ? formatBDTFor(totals.pendingPaisa, locale) : "—"}
                </Td>
                <Td className="whitespace-nowrap font-semibold">{formatBDTFor(totals.utilityPaisa, locale)}</Td>
                <Td className="text-right font-semibold">{toLocaleDigits(collectionRate, locale)}%</Td>
              </tr>
            </tfoot>
          </TableWrap>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.reports.byMethod")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.reports.byMethodDesc", { month: monthLabelFor(month, locale) })}</p>
            </div>
            <TrendingUp className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.method")}</Th>
                <Th>{t(locale, "ld.reports.payments")}</Th>
                <Th className="text-right">{t(locale, "ld.amount")}</Th>
              </tr>
            </thead>
            <tbody>
              {methods.length === 0 ? (
                <EmptyRow colSpan={3}>{t(locale, "ld.reports.noPayments")}</EmptyRow>
              ) : (
                methods.map((m) => (
                  <tr key={m.method}>
                    <Td className="font-medium text-navy-900">{methodLabel(locale, m.method)}</Td>
                    <Td>{toLocaleDigits(m.count, locale)}</Td>
                    <Td className="text-right font-medium text-emerald-700">{formatBDTFor(m.amountPaisa, locale)}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.reports.csv")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.reports.csvDesc")}</p>
            </div>
            <Download className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <div className="space-y-3 px-5 py-4 text-sm text-navy-600">
            <p>{t(locale, "ld.reports.csvBody")}</p>
            <Link
              href={`/api/reports/export?${exportQuery.toString()}`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
              prefetch={false}
            >
              <Download className="h-4 w-4" /> {t(locale, "ld.reports.download", { month: monthLabelFor(month, locale) })}
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
