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
import { formatBDT, formatBDTNumber } from "@/lib/money";
import { monthShortLabel } from "@/lib/dates";

export type CollectionPoint = {
  month: string;
  billedPaisa: number;
  collectedPaisa: number;
  expensesPaisa: number;
};

function currency(value: number) {
  return formatBDT(Math.round(value * 100));
}

export function CollectionChart({ data }: { data: CollectionPoint[] }) {
  const chartData = data.map((d) => ({
    name: monthShortLabel(d.month),
    Billed: d.billedPaisa / 100,
    Collected: d.collectedPaisa / 100,
    Expenses: d.expensesPaisa / 100,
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
            tickFormatter={(v) => formatBDTNumber(Number(v) * 100)}
          />
          <Tooltip
            formatter={(value) => currency(Number(value))}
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
          <Bar dataKey="Billed" fill="var(--chart-billed)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="Collected" fill="#0e9f6e" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
