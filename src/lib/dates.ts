import { format, parseISO } from "date-fns";
import { monthLabelFor, type Locale } from "@/lib/i18n";

export const DHAKA_TZ = "Asia/Dhaka";

/** Today's date in Asia/Dhaka as YYYY-MM-DD. */
export function todayDhaka(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Current month key (YYYY-MM) in Asia/Dhaka. */
export function currentMonth(now = new Date()): string {
  return todayDhaka(now).slice(0, 7);
}

export function isValidMonth(month: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return false;
  const year = Number(month.slice(0, 4));
  return year >= 2000 && year <= 2100;
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  try {
    return format(parseISO(date.length > 10 ? date.slice(0, 10) : date), "dd MMM yyyy");
  } catch {
    return date;
  }
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: DHAKA_TZ,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function monthLabel(month: string): string {
  if (!isValidMonth(month)) return month;
  const [year, m] = month.split("-").map(Number);
  return format(new Date(Date.UTC(year, m - 1, 1)), "MMMM yyyy");
}

export function monthShortLabel(month: string): string {
  if (!isValidMonth(month)) return month;
  const [year, m] = month.split("-").map(Number);
  return format(new Date(Date.UTC(year, m - 1, 1)), "MMM yy");
}

export function addMonths(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function previousMonths(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(month, -(count - 1 - i)));
}

export function monthEnd(month: string): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m, 0));
  return date.toISOString().slice(0, 10);
}

export function monthStart(month: string): string {
  return `${month}-01`;
}

/** Due date for a billing month, clamped to a valid day of that month. */
export function dueDateForMonth(month: string, dueDay: number): string {
  const lastDay = Number(monthEnd(month).slice(8, 10));
  const day = Math.min(Math.max(1, dueDay), lastDay);
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** Whole days from a to b (positive when b is after a). */
export function daysBetween(a: string, b: string): number {
  const start = Date.parse(`${a}T00:00:00Z`);
  const end = Date.parse(`${b}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function daysOverdue(dueDate: string, today = todayDhaka()): number {
  return Math.max(0, daysBetween(dueDate, today));
}

export function isPast(date: string, today = todayDhaka()): boolean {
  return date < today;
}

/** Month options for filters, newest first. */
export function monthOptions(count = 15, includeFuture = 1): Array<{ value: string; label: string }> {
  const base = currentMonth();
  return Array.from({ length: count + includeFuture }, (_, i) => {
    const month = addMonths(base, includeFuture - i);
    return { value: month, label: monthLabel(month) };
  });
}

/** Locale-aware month options for dashboard filters. */
export function monthOptionsFor(
  count: number,
  locale: Locale,
  includeFuture = 1,
): Array<{ value: string; label: string }> {
  return monthOptions(count, includeFuture).map((option) => ({
    value: option.value,
    label: monthLabelFor(option.value, locale),
  }));
}
