"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, CheckCircle2, ReceiptText } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { paisaToInput } from "@/lib/money";
import { useLocale } from "@/components/i18n/locale-context";
import { formatBDTFor, methodLabel, t } from "@/lib/i18n";

export function RecordPaymentForm({
  billId,
  availablePaisa,
  defaultAmountPaisa,
  today,
}: {
  billId: string;
  availablePaisa: number;
  defaultAmountPaisa: number;
  today: string;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    amount: paisaToInput(Math.min(availablePaisa, defaultAmountPaisa)),
    method: "cash" as PaymentMethod,
    transactionId: "",
    paymentDate: today,
  });
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [recorded, setRecorded] = useState<{ paymentId: string; receiptNo: string } | null>(null);

  if (availablePaisa <= 0) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      const result = await apiFetch<{ paymentId: string; receiptNo: string }>(
        `/api/bills/${billId}/payments`,
        {
          method: "POST",
          body: JSON.stringify({
            amount: form.amount,
            method: form.method,
            transactionId: form.transactionId,
            paymentDate: form.paymentDate,
          }),
        },
      );
      setRecorded(result);
      setOpen(false);
      setForm((prev) => ({ ...prev, transactionId: "" }));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  if (recorded) {
    return (
      <Alert variant="success" title={t(locale, "ld.record.recorded", { receipt: recorded.receiptNo })}>
        <p>
          {t(locale, "ld.record.recordedDesc")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/receipts/${recorded.paymentId}`} className="inline-flex items-center gap-1 text-sm font-semibold underline">
            <ReceiptText className="h-4 w-4" /> {t(locale, "ld.record.viewReceipt")}
          </Link>
          <button type="button" className="text-sm underline" onClick={() => setRecorded(null)}>
            {t(locale, "ld.record.another")}
          </button>
        </div>
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {!open ? (
        <Button onClick={() => setOpen(true)} variant="outline">
          <Banknote className="h-4 w-4" /> {t(locale, "ld.record.button")}
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/40 p-4">
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {t(locale, "ld.record.info")}
            </p>
          </div>
          {error ? <Alert variant="error">{error}</Alert> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="record-method">{t(locale, "ld.record.method")}</Label>
              <Select
                id="record-method"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {methodLabel(locale, m.value)}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.method}</FieldError>
            </div>
            <div>
              <Label htmlFor="record-amount">{t(locale, "ld.record.amount")}</Label>
              <Input
                id="record-amount"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
              <FieldError>{errors.amount}</FieldError>
              <p className="mt-1 text-xs text-navy-400">{t(locale, "ld.record.available", { amount: formatBDTFor(availablePaisa, locale) })}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="record-ref">{t(locale, "ld.record.ref")}</Label>
              <Input
                id="record-ref"
                value={form.transactionId}
                onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                placeholder={t(locale, "ld.record.refPlaceholder")}
                className="font-mono"
              />
              <FieldError>{errors.transactionId}</FieldError>
              <p className="mt-1 text-xs text-navy-400">{t(locale, "ld.record.refHint")}</p>
            </div>
            <div>
              <Label htmlFor="record-date">{t(locale, "ld.record.date")}</Label>
              <Input
                id="record-date"
                type="date"
                required
                max={today}
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              />
              <FieldError>{errors.paymentDate}</FieldError>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.cancel")}
            </Button>
            <Button type="submit" loading={loading}>
              {t(locale, "ld.record.submit")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
