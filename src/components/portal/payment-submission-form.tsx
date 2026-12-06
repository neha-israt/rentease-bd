"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Upload } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { paisaToInput } from "@/lib/money";
import { formatBDTFor, methodLabel, t, type Locale } from "@/lib/i18n";

export function PaymentSubmissionForm({
  billId,
  availablePaisa,
  defaultAmountPaisa,
  today,
  locale = "en",
}: {
  billId: string;
  availablePaisa: number;
  defaultAmountPaisa: number;
  today: string;
  locale?: Locale;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    amount: paisaToInput(Math.min(availablePaisa, defaultAmountPaisa)),
    method: "bkash" as PaymentMethod,
    transactionId: "",
    paymentDate: today,
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  if (availablePaisa <= 0) {
    return (
      <Alert variant="success" title={t(locale, "pform.nothingToPay")}>
        {t(locale, "pform.nothingToPayDesc")}
      </Alert>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      const body = new FormData();
      body.set("billId", billId);
      body.set("amount", form.amount);
      body.set("method", form.method);
      body.set("transactionId", form.transactionId);
      body.set("paymentDate", form.paymentDate);
      if (file) body.set("screenshot", file);
      await apiFetch("/api/payments/submissions", { method: "POST", body });
      setOpen(false);
      setForm((prev) => ({ ...prev, transactionId: "" }));
      setFile(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {!open ? (
        <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
          <Upload className="h-4 w-4" /> {t(locale, "pform.submitProof")}
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/40 p-4">
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{t(locale, "pform.info")}</p>
          </div>
          {error ? <Alert variant="error">{error}</Alert> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="pay-method">{t(locale, "pform.method")}</Label>
              <Select
                id="pay-method"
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
              <Label htmlFor="pay-amount">{t(locale, "pform.amount")}</Label>
              <Input
                id="pay-amount"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
              <FieldError>{errors.amount}</FieldError>
              <p className="mt-1 text-xs text-navy-400">
                {t(locale, "pform.available", { amount: formatBDTFor(availablePaisa, locale) })}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="pay-trxid">{t(locale, "pform.trxid")}</Label>
              <Input
                id="pay-trxid"
                required
                value={form.transactionId}
                onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                placeholder={t(locale, "pform.trxidPlaceholder")}
                className="font-mono"
              />
              <FieldError>{errors.transactionId}</FieldError>
            </div>
            <div>
              <Label htmlFor="pay-date">{t(locale, "pform.date")}</Label>
              <Input
                id="pay-date"
                type="date"
                required
                max={today}
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              />
              <FieldError>{errors.paymentDate}</FieldError>
            </div>
          </div>

          <div>
            <Label htmlFor="pay-screenshot">{t(locale, "pform.screenshot")}</Label>
            <Input
              id="pay-screenshot"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-navy-100 file:px-3 file:py-1 file:text-xs file:font-medium file:text-navy-700"
            />
            <FieldError>{errors.screenshot}</FieldError>
            <p className="mt-1 text-xs text-navy-400">{t(locale, "pform.screenshotHint")}</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "pform.cancel")}
            </Button>
            <Button type="submit" loading={loading}>
              {t(locale, "pform.submit")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
