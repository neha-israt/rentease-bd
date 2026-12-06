"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { t, type Locale } from "@/lib/i18n";

export function MarkAllReadButton({
  disabled,
  label,
  locale = "en",
}: {
  disabled?: boolean;
  label?: string;
  locale?: Locale;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function markAll() {
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" size="sm" onClick={markAll} loading={loading} disabled={disabled}>
        <CheckCheck className="h-3.5 w-3.5" /> {label ?? t(locale, "notif.markAllRead")}
      </Button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
