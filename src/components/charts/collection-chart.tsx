"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBDTNumber } from "@/lib/money";
import { monthShortLabel } from "@/lib/dates";
import { useLocale } from "@/components/i18n/locale-context";
import { formatBDTFor, monthLabelFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";

export type CollectionPoint = {
  month: string;
  billedPaisa: number;
  collectedPaisa: number;
  expensesPaisa: number;
};

function currency(value: number, locale: Locale) {
  return formatBDTFor(Math.round(value * 100), locale);
}

export function CollectionChart({ data }: { data: CollectionPoint[] }) {
  const locale = useLocale();
  const billed = t(locale, "ld.chart.billed");
  const collected = t(locale, "ld.chart.collected");
  const expenses = t(locale, "ld.chart.expenses");
  const chartData = data.map((d) => ({
    name: locale === "bn" ? monthLabelFor(d.month, locale) : monthShortLabel(d.month),
    [billed]: d.billedPaisa / 100,
    [collected]: d.collectedPaisa / 100,
    [expenses]: d.expensesPaisa / 100,
  }));
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => toLocaleDigits(formatBDTNumber(Number(v) * 100), locale)}
          />
          <Tooltip
            formatter={(value) => currency(Number(value), locale)}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid var(--chart-tooltip-border)",
              background: "var(--chart-tooltip-bg)",
              color: "var(--foreground)",
              fontSize: 12,
              boxShadow: "0 8px 24px -12px rgba(11,27,51,.35)",
            }}
            labelStyle={{ color: "var(--foreground)" }}
            itemStyle={{ color: "var(--foreground)" }}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "var(--chart-axis)" }} />
          <Bar dataKey={billed} fill="var(--chart-billed)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey={collected} fill="#0e9f6e" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey={expenses} fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
