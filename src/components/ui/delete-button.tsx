"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-context";
import { t } from "@/lib/i18n";

export function DeleteButton({
  url,
  confirmText,
  label = "Delete",
  redirectTo,
  size = "sm",
}: {
  url: string;
  confirmText: string;
  label?: string;
  redirectTo?: string;
  size?: "sm" | "md";
}) {
  const locale = useLocale();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onClick() {
    if (!window.confirm(confirmText)) return;
    setLoading(true);
    setError("");
    try {
      await apiFetch(url, { method: "DELETE" });
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="ghost" size={size} onClick={onClick} loading={loading} className="text-red-600 hover:bg-red-50 hover:text-red-700">
        <Trash2 className="h-4 w-4" /> {label}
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
