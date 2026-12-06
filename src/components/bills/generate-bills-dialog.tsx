"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Label, Select, Checkbox } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { currentMonth, monthOptionsFor } from "@/lib/dates";
import { formatBDTFor, monthLabelFor, t } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-context";

type Result = {
  created: number;
  skipped: number;
  totalPaisa: number;
  propertyName: string;
  month: string;
};

export function GenerateBillsDialog({
  properties,
  defaultMonth = currentMonth(),
  defaultPropertyId,
  label,
}: {
  properties: Array<{ id: string; name: string }>;
  defaultMonth?: string;
  defaultPropertyId?: string;
  label?: string;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [propertyId, setPropertyId] = useState(defaultPropertyId ?? properties[0]?.id ?? "");
  const [month, setMonth] = useState(defaultMonth);
  const [regenerate, setRegenerate] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const data = await apiFetch<Result>("/api/bills/generate", {
        method: "POST",
        body: JSON.stringify({ propertyId, month, regenerateDrafts: regenerate }),
      });
      setResult(data);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={properties.length === 0}>
        <FilePlus2 className="h-4 w-4" /> {label ?? t(locale, "ld.expenses.generateBills")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t(locale, "ld.generate.title")}
        description={t(locale, "ld.generate.desc")}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          {result ? (
            <Alert variant={result.created > 0 ? "success" : "info"}>
              {t(locale, result.created === 1 ? "ld.generate.created" : "ld.generate.createdMany", {
                count: result.created,
                property: result.propertyName,
                amount: formatBDTFor(result.totalPaisa, locale),
              })}
              {result.skipped > 0
                ? ` ${t(locale, result.skipped === 1 ? "ld.generate.skipped" : "ld.generate.skippedMany", { count: result.skipped })}`
                : ""}
              <div className="mt-3">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    router.push(`/dashboard/bills?month=${result.month}&property=${propertyId}&status=draft`);
                  }}
                >
                  {t(locale, "ld.generate.review")}
                </Button>
              </div>
            </Alert>
          ) : null}
          <div>
            <Label htmlFor="generate-property">{t(locale, "ld.property")}</Label>
            <Select id="generate-property" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} required>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="generate-month">{t(locale, "ld.generate.month")}</Label>
            <Select id="generate-month" value={month} onChange={(e) => setMonth(e.target.value)}>
              {monthOptionsFor(15, locale).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
            <label className="flex items-start gap-2 text-sm text-navy-700">
              <Checkbox checked={regenerate} onChange={(e) => setRegenerate(e.target.checked)} className="mt-0.5" />
              <span>
                {t(locale, "ld.generate.regenerate")}
                <span className="mt-0.5 block text-xs text-navy-400">
                  {t(locale, "ld.generate.regenerateDesc")}
                </span>
              </span>
            </label>
          </div>
          <div className="rounded-xl border border-navy-100 p-3 text-xs text-navy-500">
            {t(locale, "ld.generate.eligible")}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.close")}
            </Button>
            <Button type="submit" loading={loading} disabled={!propertyId}>
              {t(locale, "ld.generate.submit")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
