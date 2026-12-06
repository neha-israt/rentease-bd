import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, Download, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { propertyReport, reportTotals } from "@/lib/queries/reports";
import { paymentMethodTotals } from "@/lib/queries/dashboard";
import { currentMonth, monthLabel, monthOptions } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { PAYMENT_METHODS } from "@/lib/constants";

export const metadata: Metadata = { title: "Reports" };

const METHOD_LABELS = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label])) as Record<
  string,
  string
>;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string }>;
}) {
  const { landlord } = await requireLandlord();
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
        title="Reports"
        description="Monthly collection performance per property, with a CSV export of bills and every approved payment."
        actions={
          <Link
            href={`/api/reports/export?${exportQuery.toString()}`}
            className={buttonClasses({ size: "sm" })}
            prefetch={false}
          >
            <Download className="h-4 w-4" /> Export CSV
          </Link>
        }
      />

      <LandlordFilters
        basePath="/dashboard/reports"
        month={month}
        monthOptions={monthOptions(18)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Expected"
          value={formatBDT(totals.expectedPaisa)}
          hint={`${totals.billedTenants} billed tenant${totals.billedTenants === 1 ? "" : "s"}`}
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Collected"
          value={formatBDT(totals.collectedPaisa)}
          hint={`${collectionRate}% collection rate`}
          tone="success"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Outstanding"
          value={formatBDT(totals.outstandingPaisa)}
          hint="Published bills still unpaid"
          tone={totals.outstandingPaisa > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Utility expenses"
          value={formatBDT(totals.utilityPaisa)}
          hint={monthLabel(month)}
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-10 w-10" />}
          title="No properties to report on"
          description="Create a property and generate bills to see monthly reporting."
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              Go to properties
            </Link>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Property performance · {monthLabel(month)}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">
                Only published bills are included. Pending verification is shown separately.
              </p>
            </div>
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>Property</Th>
                <Th>Tenants</Th>
                <Th>Expected</Th>
                <Th>Collected</Th>
                <Th>Outstanding</Th>
                <Th>Pending</Th>
                <Th>Utilities</Th>
                <Th className="text-right">Collection</Th>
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
                    <Td>{row.billed_tenants}</Td>
                    <Td className="whitespace-nowrap">{formatBDT(row.expected_paisa)}</Td>
                    <Td className="whitespace-nowrap text-emerald-700">{formatBDT(row.collected_paisa)}</Td>
                    <Td className={`whitespace-nowrap ${row.outstanding_paisa > 0 ? "font-medium text-amber-700" : ""}`}>
                      {formatBDT(row.outstanding_paisa)}
                    </Td>
                    <Td className="whitespace-nowrap text-violet-700">
                      {row.pending_paisa ? formatBDT(row.pending_paisa) : "—"}
                    </Td>
                    <Td className="whitespace-nowrap">{formatBDT(row.utility_paisa)}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-navy-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${Math.min(100, rate)}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-medium text-navy-700">{rate}%</span>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td className="font-semibold text-navy-900">All properties</Td>
                <Td className="font-semibold">{totals.billedTenants}</Td>
                <Td className="whitespace-nowrap font-semibold">{formatBDT(totals.expectedPaisa)}</Td>
                <Td className="whitespace-nowrap font-semibold text-emerald-700">{formatBDT(totals.collectedPaisa)}</Td>
                <Td className="whitespace-nowrap font-semibold text-amber-700">{formatBDT(totals.outstandingPaisa)}</Td>
                <Td className="whitespace-nowrap font-semibold text-violet-700">
                  {totals.pendingPaisa ? formatBDT(totals.pendingPaisa) : "—"}
                </Td>
                <Td className="whitespace-nowrap font-semibold">{formatBDT(totals.utilityPaisa)}</Td>
                <Td className="text-right font-semibold">{collectionRate}%</Td>
              </tr>
            </tfoot>
          </TableWrap>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Collections by method</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">Approved payments for {monthLabel(month)}</p>
            </div>
            <TrendingUp className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>Method</Th>
                <Th>Payments</Th>
                <Th className="text-right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {methods.length === 0 ? (
                <EmptyRow colSpan={3}>No approved payments yet this month.</EmptyRow>
              ) : (
                methods.map((m) => (
                  <tr key={m.method}>
                    <Td className="font-medium text-navy-900">{METHOD_LABELS[m.method] ?? m.method}</Td>
                    <Td>{m.count}</Td>
                    <Td className="text-right font-medium text-emerald-700">{formatBDT(m.amountPaisa)}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>CSV export</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">
                One file with a property summary, every non-draft bill, and each approved payment.
              </p>
            </div>
            <Download className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <div className="space-y-3 px-5 py-4 text-sm text-navy-600">
            <p>
              The payment section includes the payment ID, receipt no., bill ID, tenant, property, room, amount,
              method, TrxID, paid date, approved date and approver, followed by reconciliation totals. Amounts are in
              BDT, the file includes a UTF-8 BOM so Excel opens Bangla text correctly, and it respects the current
              month and property filter.
            </p>
            <Link
              href={`/api/reports/export?${exportQuery.toString()}`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
              prefetch={false}
            >
              <Download className="h-4 w-4" /> Download {monthLabel(month)} report
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
