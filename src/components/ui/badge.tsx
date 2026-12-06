import { cn } from "@/lib/utils";
import type { BillStatus, PaymentStatus } from "@/lib/constants";
import { billStatusLabel, paymentStatusLabel, t, type Locale } from "@/lib/i18n";

type Variant = "neutral" | "success" | "warning" | "danger" | "info" | "purple" | "outline";

const variants: Record<Variant, string> = {
  neutral: "bg-navy-100 text-navy-700 border-navy-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  info: "bg-sky-50 text-sky-700 border-sky-200",
  purple: "bg-violet-50 text-violet-700 border-violet-200",
  outline: "bg-white text-navy-600 border-navy-200",
};

export function Badge({
  variant = "neutral",
  className,
  children,
}: {
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const BILL_STATUS_LABELS: Record<BillStatus, string> = {
  draft: "Draft",
  unpaid: "Unpaid",
  partially_paid: "Partially Paid",
  pending_verification: "Pending Verification",
  paid: "Paid",
  overdue: "Overdue",
};

const billVariants: Record<BillStatus, Variant> = {
  draft: "outline",
  unpaid: "warning",
  partially_paid: "info",
  pending_verification: "purple",
  paid: "success",
  overdue: "danger",
};

export function BillStatusBadge({
  status,
  locale = "en",
}: {
  status: BillStatus;
  locale?: Locale;
}) {
  return (
    <Badge variant={billVariants[status] ?? "neutral"}>
      {billStatusLabel(locale, status)}
    </Badge>
  );
}

export function PaymentStatusBadge({
  status,
  locale = "en",
}: {
  status: PaymentStatus;
  locale?: Locale;
}) {
  if (status === "approved") return <Badge variant="success">{paymentStatusLabel(locale, status)}</Badge>;
  if (status === "rejected") return <Badge variant="danger">{paymentStatusLabel(locale, status)}</Badge>;
  return <Badge variant="warning">{paymentStatusLabel(locale, status)}</Badge>;
}

export function DemoBadge({ locale = "en" }: { locale?: Locale }) {
  return <Badge variant="purple">{t(locale, "ld.demo")}</Badge>;
}
