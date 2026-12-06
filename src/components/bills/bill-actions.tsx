"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { useLocale } from "@/components/i18n/locale-context";
import { t } from "@/lib/i18n";

export function PublishButton({
  billId,
  propertyId,
  month,
  label,
  size = "sm",
}: {
  billId?: string;
  propertyId?: string;
  month?: string;
  label: string;
  size?: "sm" | "md";
}) {
  const locale = useLocale();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function publish() {
    if (!window.confirm(t(locale, "ld.billAction.publishConfirm"))) return;
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/bills/publish", {
        method: "POST",
        body: JSON.stringify(billId ? { billId } : { propertyId, month }),
      });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="success" size={size} onClick={publish} loading={loading}>
        <Send className="h-3.5 w-3.5" /> {label}
      </Button>
      {error ? (
        <div className="fixed bottom-20 right-4 z-50 max-w-sm rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700 shadow-pop md:bottom-6">
          {error}
          <button type="button" onClick={() => setError("")} className="ml-3 text-xs underline">
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );
}

export function SendReminderButton({ billId }: { billId: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState("payment_reminder");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await apiFetch<{ sent: boolean; message: string }>(`/api/bills/${billId}/remind`, {
        method: "POST",
        body: JSON.stringify({ template }),
      });
      setMessage(data.message);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Send className="h-3.5 w-3.5" /> {t(locale, "ld.billAction.sendReminder")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t(locale, "ld.billAction.reminderTitle")} description={t(locale, "ld.billAction.reminderDesc")}>
        <form onSubmit={send} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          {message ? <Alert variant="success">{t(locale, "ld.billAction.reminderCreated", { message })}</Alert> : null}
          <div>
            <Label htmlFor="reminder-template">{t(locale, "ld.billAction.reminderType")}</Label>
            <Select id="reminder-template" value={template} onChange={(e) => setTemplate(e.target.value)}>
              <option value="payment_reminder">{t(locale, "ld.billAction.monthly")}</option>
              <option value="due_soon">{t(locale, "ld.billAction.dueSoon")}</option>
              <option value="overdue">{t(locale, "ld.billAction.overdue")}</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.close")}
            </Button>
            <Button type="submit" loading={loading}>
              {t(locale, "ld.billAction.sendReminder")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
