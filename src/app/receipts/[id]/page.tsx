import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { requireUser, getLandlordByUserId, getTenantByUserId } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getReceipt } from "@/lib/queries/receipts";
import {
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  methodLabel,
  monthLabelFor,
  t,
} from "@/lib/i18n";
import { PrintButton } from "@/components/receipts/print-button";
import { LocaleSync } from "@/components/i18n/locale-switcher";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const user = await requireUser();
  const locale = user.role === "tenant" ? user.locale : "en";
  return { title: t(locale, "receipt.title") };
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const locale = user.role === "tenant" ? user.locale : "en";
  const { id } = await params;
  const landlord = user.role === "landlord" ? getLandlordByUserId(user.id) : null;
  const tenant = user.role === "tenant" ? getTenantByUserId(user.id) : null;

  let receipt;
  try {
    receipt = getReceipt(getDb(), id, {
      landlordId: landlord?.id,
      tenantId: tenant?.id,
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }

  const { payment, bill, property, room } = receipt;
  const backHref = landlord ? `/dashboard/bills/${bill.id}` : `/portal/bills/${bill.id}`;

  return (
    <main
      lang={locale}
      className={cn("mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10", locale === "bn" && "font-bangla")}
    >
      <LocaleSync locale={locale} />
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800"
        >
          <ArrowLeft className="h-4 w-4" /> {t(locale, "common.backToBill")}
        </Link>
        <PrintButton label={t(locale, "receipt.print")} />
      </div>

      <article className="receipt-sheet rounded-2xl border border-navy-100 p-6 shadow-card sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b receipt-line pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-base font-bold text-white">
              R
            </div>
            <div>
              <p className="text-base font-semibold">RentEase BD</p>
              <p className="text-xs receipt-muted">{t(locale, "receipt.title")}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide receipt-muted">
              {t(locale, "receipt.no")}
            </p>
            <p className="font-mono text-sm font-semibold">{payment.receipt_no ?? "—"}</p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
              <CheckCircle2 className="h-3 w-3" /> {t(locale, "receipt.paid")}
            </span>
          </div>
        </header>

        <section className="grid gap-5 border-b receipt-line py-5 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide receipt-muted">
              {t(locale, "receipt.receivedFrom")}
            </p>
            <p className="mt-1 font-semibold">{receipt.tenant.name}</p>
            <p className="text-sm receipt-muted">{receipt.tenant.phone}</p>
            {receipt.tenant.email ? <p className="text-sm receipt-muted">{receipt.tenant.email}</p> : null}
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide receipt-muted">
              {t(locale, "receipt.receivedBy")}
            </p>
            <p className="mt-1 font-semibold">
              {receipt.landlord.business_name || receipt.landlord.name}
            </p>
            <p className="text-sm receipt-muted">{receipt.landlord.phone ?? receipt.landlord.email}</p>
            <p className="text-sm receipt-muted">
              {property.name}
              {room ? ` · ${t(locale, "common.room")} ${room.name}` : ""}
            </p>
          </div>
        </section>

        <section className="grid gap-4 border-b receipt-line py-5 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide receipt-muted">
              {t(locale, "receipt.billReference")}
            </p>
            <p className="mt-1 font-semibold">{monthLabelFor(bill.month, locale)}</p>
            <p className="font-mono text-xs receipt-muted">#{bill.id.slice(0, 8).toUpperCase()}</p>
            <p className="mt-1 text-xs receipt-muted">
              {t(locale, "common.due", { date: formatDateFor(bill.due_date, locale) })}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide receipt-muted">
              {t(locale, "receipt.amountPaid")}
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight">
              {formatBDTFor(payment.amount_paisa, locale)}
            </p>
            <p className="text-sm receipt-muted">
              {methodLabel(locale, payment.method)}
              {payment.transaction_id ? ` · ${payment.transaction_id}` : ""}
            </p>
          </div>
        </section>

        <section className="grid gap-3 py-5 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3 sm:block">
            <span className="receipt-muted">{t(locale, "receipt.paymentDate")}</span>
            <p className="font-medium sm:mt-0.5">{formatDateFor(payment.paid_at, locale)}</p>
          </div>
          <div className="flex justify-between gap-3 sm:block sm:text-right">
            <span className="receipt-muted">{t(locale, "receipt.recordedBy")}</span>
            <p className="font-medium sm:mt-0.5">{payment.approved_by_name}</p>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <span className="receipt-muted">{t(locale, "receipt.recordedAt")}</span>
            <p className="font-medium sm:mt-0.5">{formatDateTimeFor(payment.created_at, locale)}</p>
          </div>
          <div className="flex justify-between gap-3 sm:block sm:text-right">
            <span className="receipt-muted">{t(locale, "receipt.remainingAfter")}</span>
            <p className="font-medium sm:mt-0.5">
              {formatBDTFor(payment.remaining_after_paisa, locale)}
            </p>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <span className="receipt-muted">{t(locale, "receipt.billTotal")}</span>
            <p className="font-medium sm:mt-0.5">{formatBDTFor(bill.total_paisa, locale)}</p>
          </div>
          <div className="flex justify-between gap-3 sm:block sm:text-right">
            <span className="receipt-muted">{t(locale, "receipt.approvedPaidToDate")}</span>
            <p className="font-medium sm:mt-0.5">{formatBDTFor(bill.paid_paisa, locale)}</p>
          </div>
        </section>

        <footer className="flex items-start gap-2 border-t receipt-line pt-4 text-xs receipt-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{t(locale, "receipt.footer")}</p>
        </footer>
      </article>
    </main>
  );
}
