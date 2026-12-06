"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { Badge } from "@/components/ui/badge";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";
import { parseBDT, paisaToInput, splitEqually } from "@/lib/money";
import { useLocale } from "@/components/i18n/locale-context";
import { categoryLabel, formatBDTFor, t } from "@/lib/i18n";

export type ExpenseItem = {
  id: string;
  category: ExpenseCategory;
  label: string | null;
  amount_paisa: number;
  allocation_method: "equal" | "custom";
  notes: string | null;
  allocations: { tenant_id: string; amount_paisa: number }[];
};

type TenantLite = { id: string; name: string; roomName: string | null };

export function ExpenseManager({
  propertyId,
  month,
  expenses,
  tenants,
  locked,
}: {
  propertyId: string;
  month: string;
  expenses: ExpenseItem[];
  tenants: TenantLite[];
  locked: boolean;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseItem | null>(null);
  const [form, setForm] = useState({
    category: "electricity" as ExpenseCategory,
    label: "",
    amount: "",
    allocationMethod: "equal" as "equal" | "custom",
    notes: "",
  });
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const allocationTotal = useMemo(
    () => Object.values(allocations).reduce((acc, value) => acc + (parseBDT(value) ?? 0), 0),
    [allocations],
  );
  const amountPaisa = parseBDT(form.amount) ?? 0;
  const remaining = amountPaisa - allocationTotal;

  function reset() {
    setEditing(null);
    setForm({ category: "electricity", label: "", amount: "", allocationMethod: "equal", notes: "" });
    setAllocations({});
    setError("");
    setErrors({});
  }

  function openCreate() {
    reset();
    setOpen(true);
  }

  function openEdit(expense: ExpenseItem) {
    setEditing(expense);
    setForm({
      category: expense.category,
      label: expense.label ?? "",
      amount: paisaToInput(expense.amount_paisa),
      allocationMethod: expense.allocation_method,
      notes: expense.notes ?? "",
    });
    setAllocations(
      Object.fromEntries(expense.allocations.map((a) => [a.tenant_id, paisaToInput(a.amount_paisa)])),
    );
    setError("");
    setErrors({});
    setOpen(true);
  }

  function fillEqual() {
    const shares = splitEqually(amountPaisa, tenants.map((t) => t.id));
    setAllocations(Object.fromEntries(tenants.map((t) => [t.id, paisaToInput(shares[t.id] ?? 0)])));
  }

  function onMethodChange(method: "equal" | "custom") {
    setForm((prev) => ({ ...prev, allocationMethod: method }));
    if (method === "custom" && Object.keys(allocations).length === 0) fillEqual();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      const payload = {
        propertyId,
        month,
        category: form.category,
        label: form.label,
        amount: form.amount,
        allocationMethod: form.allocationMethod,
        notes: form.notes,
        allocations:
          form.allocationMethod === "custom"
            ? tenants.map((t) => ({ tenantId: t.id, amount: allocations[t.id] || "0" }))
            : [],
      };
      await apiFetch(editing ? `/api/expenses/${editing.id}` : "/api/expenses", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setOpen(false);
      reset();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  async function onDelete(expense: ExpenseItem) {
    if (!window.confirm(t(locale, "ld.expense.deleteConfirm", { category: categoryLabel(locale, expense.category) }))) return;
    setDeleting(expense.id);
    setError("");
    try {
      await apiFetch(`/api/expenses/${expense.id}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-navy-900">{t(locale, "ld.expense.title")}</h2>
          <p className="text-sm text-navy-500">
            {t(locale, tenants.length === 1 ? "ld.expense.eligible" : "ld.expense.eligibleMany", { count: tenants.length })}
          </p>
        </div>
        <Button onClick={openCreate} disabled={locked || tenants.length === 0}>
          <Plus className="h-4 w-4" /> {t(locale, "ld.expense.add")}
        </Button>
      </div>

      {locked ? (
        <Alert variant="warning" title={t(locale, "ld.expense.lockedTitle")}>
          {t(locale, "ld.expense.lockedBody")}
        </Alert>
      ) : null}
      {error && !open ? <Alert variant="error">{error}</Alert> : null}

      {expenses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-navy-200 bg-white px-6 py-10 text-center">
          <p className="text-sm font-semibold text-navy-800">{t(locale, "ld.expense.emptyTitle")}</p>
          <p className="mt-1 text-sm text-navy-400">{t(locale, "ld.expense.emptyDesc")}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-card">
          <div className="w-full overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t(locale, "ld.expense.category")}</th>
                  <th>{t(locale, "ld.amount")}</th>
                  <th>{t(locale, "ld.expense.splitMethod")}</th>
                  <th>{t(locale, "ld.expense.allocation")}</th>
                  <th className="text-right">{t(locale, "ld.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <p className="font-medium text-navy-900">{expense.label || categoryLabel(locale, expense.category)}</p>
                      <p className="text-xs text-navy-400">{categoryLabel(locale, expense.category)}</p>
                      {expense.notes ? <p className="mt-1 max-w-xs text-xs text-navy-400">{expense.notes}</p> : null}
                    </td>
                    <td className="whitespace-nowrap font-medium">{formatBDTFor(expense.amount_paisa, locale)}</td>
                    <td>
                      <Badge variant={expense.allocation_method === "equal" ? "info" : "purple"}>
                        {expense.allocation_method === "equal" ? t(locale, "ld.expense.equal") : t(locale, "ld.expense.custom")}
                      </Badge>
                    </td>
                    <td className="max-w-[280px] text-xs text-navy-500">
                      {expense.allocation_method === "equal"
                        ? t(locale, tenants.length === 1 ? "ld.expense.splitAmong" : "ld.expense.splitAmongMany", { count: tenants.length })
                        : expense.allocations
                            .map((a) => {
                              const tenant = tenants.find((x) => x.id === a.tenant_id);
                              return `${tenant?.name ?? t(locale, "ld.tenant")}: ${formatBDTFor(a.amount_paisa, locale)}`;
                            })
                            .join(" · ") || t(locale, "ld.expense.noAllocations")}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(expense)} disabled={locked}>
                          <Pencil className="h-4 w-4" /> {t(locale, "ld.edit")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(expense)}
                          loading={deleting === expense.id}
                          disabled={locked}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t(locale, "ld.expense.edit") : t(locale, "ld.expense.addTitle")}
        description={t(locale, "ld.expense.modalDesc")}
        className="sm:max-w-xl"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="expense-category">{t(locale, "ld.expense.category")}</Label>
              <Select
                id="expense-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {categoryLabel(locale, c.value)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="expense-amount">{t(locale, "ld.expense.amount")}</Label>
              <Input
                id="expense-amount"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="4000"
              />
              <FieldError>{errors.amount}</FieldError>
            </div>
          </div>
          <div>
            <Label htmlFor="expense-label">{t(locale, "ld.expense.label")}</Label>
            <Input
              id="expense-label"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder={t(locale, "ld.expense.labelPlaceholder")}
            />
          </div>
          <div>
            <Label>{t(locale, "ld.expense.method")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["equal", "custom"] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => onMethodChange(method)}
                  className={`rounded-lg border px-3 py-2.5 text-left text-sm ${
                    form.allocationMethod === method
                      ? "border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-brand-500"
                      : "border-navy-200 bg-white text-navy-600 hover:bg-navy-50"
                  }`}
                >
                  <span className="block font-medium">{method === "equal" ? t(locale, "ld.expense.equal") : t(locale, "ld.expense.custom")}</span>
                  <span className="mt-0.5 block text-xs opacity-80">
                    {method === "equal" ? t(locale, "ld.expense.equalDesc") : t(locale, "ld.expense.customDesc")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {form.allocationMethod === "custom" ? (
            <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-navy-700">{t(locale, "ld.expense.customShares")}</p>
                <button type="button" onClick={fillEqual} className="text-xs font-medium text-brand-700 hover:underline">
                  {t(locale, "ld.expense.fillEqual")}
                </button>
              </div>
              <div className="space-y-2">
                {tenants.map((t) => (
                  <div key={t.id} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-navy-800">{t.name}</p>
                      <p className="text-xs text-navy-400">{t.roomName ?? "—"}</p>
                    </div>
                    <Input
                      className="h-9 w-28 text-right"
                      inputMode="decimal"
                      value={allocations[t.id] ?? ""}
                      onChange={(e) => setAllocations((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-navy-100 pt-2 text-xs">
                <span className="text-navy-500">{t(locale, "ld.expense.allocated", { amount: formatBDTFor(allocationTotal, locale) })}</span>
                <span className={remaining === 0 ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>
                  {remaining === 0 ? t(locale, "ld.expense.matches") : t(locale, remaining > 0 ? "ld.expense.remaining" : "ld.expense.over", { amount: formatBDTFor(Math.abs(remaining), locale) })}
                </span>
              </div>
              <FieldError>{errors.allocations}</FieldError>
            </div>
          ) : (
            <p className="rounded-xl border border-navy-100 bg-navy-50/40 p-3 text-xs text-navy-500">
              {amountPaisa > 0 && tenants.length > 0
                ? t(locale, "ld.expense.splitPreview", {
                    amount: formatBDTFor(amountPaisa, locale),
                    count: tenants.length,
                    each: formatBDTFor(Math.floor(amountPaisa / tenants.length), locale),
                  })
                : t(locale, "ld.expense.enterAmount")}
            </p>
          )}

          <div>
            <Label htmlFor="expense-notes">{t(locale, "ld.expense.notes")}</Label>
            <Textarea
              id="expense-notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.cancel")}
            </Button>
            <Button type="submit" loading={loading} disabled={form.allocationMethod === "custom" && remaining !== 0}>
              {editing ? t(locale, "ld.expense.save") : t(locale, "ld.expense.add")}
            </Button>
          </div>
        </form>
      </Modal>

      {locked ? (
        <p className="flex items-center gap-1 text-xs text-navy-400">
          <Lock className="h-3 w-3" /> {t(locale, "ld.expense.readOnly")}
        </p>
      ) : null}
    </div>
  );
}
