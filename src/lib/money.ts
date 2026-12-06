/**
 * Money helpers. All monetary values inside the app are integer paisa.
 * 1 BDT = 100 paisa. Never use floating point for arithmetic.
 */

export const PAISA_PER_BDT = 100;

const bdtFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Format integer paisa as BDT, e.g. 500000 -> "৳5,000". */
export function formatBDT(paisa: number, opts: { alwaysDecimals?: boolean } = {}): string {
  const safe = Number.isFinite(paisa) ? Math.round(paisa) : 0;
  const value = safe / PAISA_PER_BDT;
  const text = opts.alwaysDecimals
    ? new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
    : bdtFormatter.format(value);
  return `৳${text}`;
}

/** Format a number of BDT (not paisa) — used for chart axes / labels. */
export function formatBDTNumber(paisa: number): string {
  return bdtFormatter.format(Math.round(paisa) / PAISA_PER_BDT);
}

/**
 * Parse user-entered BDT ("5,000.50", "5000", 5000.5) into paisa.
 * Returns null when invalid or negative.
 */
export function parseBDT(input: unknown): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    return Math.round(input * PAISA_PER_BDT);
  }
  if (typeof input !== "string") return null;
  const cleaned = input.replace(/[৳,\s]/g, "").trim();
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const paisa = Number(whole) * PAISA_PER_BDT + Number((fraction + "00").slice(0, 2));
  return Number.isSafeInteger(paisa) ? paisa : null;
}

export function paisaToInput(paisa: number): string {
  const whole = Math.floor(paisa / PAISA_PER_BDT);
  const fraction = paisa % PAISA_PER_BDT;
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, "0")}`;
}

/**
 * Split an integer amount equally. The remainder (in paisa) is distributed
 * one paisa at a time to the first tenants in deterministic id order, so the
 * sum of shares always equals the total exactly.
 */
export function splitEqually(totalPaisa: number, tenantIds: string[]): Record<string, number> {
  if (!Number.isSafeInteger(totalPaisa) || totalPaisa < 0) {
    throw new Error("Amount must be a non-negative integer in paisa");
  }
  const ids = [...new Set(tenantIds)].sort();
  const result: Record<string, number> = {};
  if (ids.length === 0) return result;
  const base = Math.floor(totalPaisa / ids.length);
  let remainder = totalPaisa - base * ids.length;
  for (const id of ids) {
    result[id] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
  }
  return result;
}

export function sum(values: number[]): number {
  return values.reduce((acc, n) => acc + n, 0);
}
