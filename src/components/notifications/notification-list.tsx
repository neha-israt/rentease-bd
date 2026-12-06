"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { NotificationRow } from "@/lib/constants";
import { EmptyState } from "@/components/ui/layout";
import { formatDateTimeFor, t, type Locale } from "@/lib/i18n";

export function NotificationList({ items, locale = "en" }: { items: NotificationRow[]; locale?: Locale }) {
  const router = useRouter();
  const [rows, setRows] = useState(items);

  async function markRead(id: string) {
    setRows((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)));
    try {
      await apiFetch("/api/notifications", { method: "POST", body: JSON.stringify({ id }) });
      router.refresh();
    } catch {
      // Non-critical; the badge refreshes on the next navigation.
    }
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Bell className="h-10 w-10" />}
        title={t(locale, "notif.emptyTitle")}
        description={t(locale, "notif.emptyDesc")}
      />
    );
  }

  return (
    <ul className="divide-y divide-navy-100 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-card">
      {rows.map((n) => {
        const inner = (
          <div
            className={cn(
              "flex items-start gap-3 px-4 py-4 transition hover:bg-navy-50/60 sm:px-5",
              !n.read_at && "bg-brand-50/40",
            )}
          >
            <span
              className={cn(
                "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                n.read_at ? "bg-navy-200" : "bg-brand-500",
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-navy-900">{n.title}</p>
                <span className="text-xs text-navy-400">{formatDateTimeFor(n.created_at, locale)}</span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-navy-600">{n.message}</p>
              {n.link ? (
                <span className="mt-1 inline-block text-xs font-medium text-brand-700">
                  {t(locale, "common.open")} →
                </span>
              ) : null}
            </div>
          </div>
        );

        return (
          <li key={n.id}>
            {n.link ? (
              <Link href={n.link} onClick={() => void markRead(n.id)} className="block">
                {inner}
              </Link>
            ) : (
              <button type="button" onClick={() => void markRead(n.id)} className="block w-full text-left">
                {inner}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
