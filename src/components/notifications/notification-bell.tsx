"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import type { NotificationRow } from "@/lib/constants";
import { formatDateTimeFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";

export function NotificationBell({
  initialUnread,
  allHref,
  locale = "en",
}: {
  initialUnread: number;
  allHref: string;
  locale?: Locale;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{ notifications: NotificationRow[]; unread: number }>("/api/notifications");
      setItems(data.notifications);
      setUnread(data.unread);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) await load();
  }

  async function markAll() {
    try {
      const data = await apiFetch<{ unread: number }>("/api/notifications", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      setUnread(data.unread);
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function markOne(id: string) {
    try {
      const data = await apiFetch<{ unread: number }>("/api/notifications", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      setUnread(data.unread);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
    } catch {
      // Non-critical.
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-500 shadow-sm hover:bg-navy-50 hover:text-navy-800"
        aria-label={`${t(locale, "notif.title")}${unread ? `, ${toLocaleDigits(unread, locale)}` : ""}`}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-navy-100 bg-white shadow-pop">
          <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">{t(locale, "notif.title")}</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> {t(locale, "notif.markAllRead")}
              </button>
            ) : null}
          </div>
          <div className="max-h-[380px] overflow-y-auto">
            {loading ? (
              <p className="px-4 py-8 text-center text-sm text-navy-400">{t(locale, "common.loading")}</p>
            ) : null}
            {error ? <p className="px-4 py-6 text-center text-sm text-red-600">{error}</p> : null}
            {!loading && !error && items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-navy-400">
                {t(locale, "notif.emptyTitle")}
              </p>
            ) : null}
            {items.map((n) => {
              const content = (
                <div
                  className={cn(
                    "border-b border-navy-50 px-4 py-3 last:border-0 hover:bg-navy-50/60",
                    !n.read_at && "bg-brand-50/40",
                  )}
                  onClick={() => {
                    if (!n.read_at) void markOne(n.id);
                    setOpen(false);
                  }}
                >
                  <div className="flex items-start gap-2">
                    {!n.read_at ? <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" /> : <span className="ml-3.5" />}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-navy-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-navy-500">{n.message}</p>
                      <p className="mt-1 text-[11px] text-navy-400">
                        {formatDateTimeFor(n.created_at, locale)}
                      </p>
                    </div>
                  </div>
                </div>
              );
              return n.link ? (
                <Link key={n.id} href={n.link} className="block">
                  {content}
                </Link>
              ) : (
                <div key={n.id}>{content}</div>
              );
            })}
          </div>
          <Link
            href={allHref}
            onClick={() => setOpen(false)}
            className="block border-t border-navy-100 px-4 py-2.5 text-center text-xs font-medium text-navy-600 hover:bg-navy-50"
          >
            {t(locale, "notif.viewAll")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
