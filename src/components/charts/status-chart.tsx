"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { BillStatus } from "@/lib/constants";
import { formatBDTFor, billStatusLabel, t, toLocaleDigits } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-context";

const COLORS: Record<string, string> = {
  paid: "#0e9f6e",
  pending_verification: "#8b5cf6",
  partially_paid: "#0ea5e9",
  unpaid: "#f59e0b",
  overdue: "#dc2626",
  draft: "#9fb5d1",
};

export function StatusChart({ data }: { data: Array<{ status: string; count: number; amountPaisa: number }> }) {
  const locale = useLocale();
  const filtered = data.filter((d) => d.count > 0);
  const chartData = filtered.map((d) => ({
    name: billStatusLabel(locale, d.status),
    value: d.count,
    amount: d.amountPaisa,
    status: d.status,
  }));
  if (chartData.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-navy-400">
        {t(locale, "ld.chart.noBills")}
      </div>
    );
  }
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[1fr_1.1fr]">
      <div className="h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
              {chartData.map((entry) => (
                <Cell key={entry.status} fill={COLORS[entry.status] ?? "#9fb5d1"} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name, item) => [
                t(locale, Number(value) === 1 ? "ld.chart.billCount" : "ld.chart.billCountMany", {
                  count: toLocaleDigits(Number(value), locale),
                  amount: formatBDTFor(item.payload.amount, locale),
                }),
                name,
              ]}
              contentStyle={{
                borderRadius: 10,
                border: "1px solid var(--chart-tooltip-border)",
                background: "var(--chart-tooltip-bg)",
                color: "var(--foreground)",
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--foreground)" }}
              itemStyle={{ color: "var(--foreground)" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1.5">
        {chartData.map((d) => (
          <li key={d.status} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-navy-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[d.status] ?? "#9fb5d1" }} />
              {d.name}
            </span>
            <span className="font-medium text-navy-800">
              {toLocaleDigits(d.value, locale)} · {formatBDTFor(d.amount, locale)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
