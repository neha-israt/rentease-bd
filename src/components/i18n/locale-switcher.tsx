"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { apiFetch, setClientLocale } from "@/lib/client-api";
import { LOCALE_COOKIE, localeLabel, t, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{ value: Locale; short: string }> = [
  { value: "en", short: "EN" },
  { value: "bn", short: "বাংলা" },
];

function persist(locale: Locale) {
  setClientLocale(locale);
  document.documentElement.lang = locale;
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** Keeps the client API layer and <html lang> in sync with the server locale. */
export function LocaleSync({ locale }: { locale: Locale }) {
  useEffect(() => {
    setClientLocale(locale);
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}

export function LocaleSwitcher({
  locale,
  variant = "compact",
}: {
  locale: Locale;
  variant?: "compact" | "full";
}) {
  const router = useRouter();
  const [value, setValue] = useState<Locale>(locale);
  const [saving, setSaving] = useState(false);

  useEffect(() => setValue(locale), [locale]);

  async function change(next: Locale) {
    if (next === value || saving) return;
    const previous = value;
    setValue(next);
    persist(next);
    setSaving(true);
    try {
      await apiFetch("/api/auth/locale", {
        method: "PATCH",
        body: JSON.stringify({ locale: next }),
      });
      router.refresh();
    } catch {
      setValue(previous);
      persist(previous);
    } finally {
      setSaving(false);
    }
  }

  if (variant === "full") {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => void change(option.value)}
              disabled={saving}
              aria-pressed={active}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3 text-left transition disabled:opacity-70",
                active
                  ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500/20"
                  : "border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50 dark:border-navy-700 dark:bg-navy-900 dark:hover:bg-navy-800",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  active
                    ? "bg-brand-600 text-white"
                    : "bg-navy-50 text-navy-500 dark:bg-navy-800 dark:text-navy-300",
                )}
              >
                <Languages className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-navy-900 dark:text-white">
                  {localeLabel(option.value)}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-navy-500 dark:text-navy-300">
                  {option.value === "bn" ? t(locale, "settings.langOptionBn") : t(locale, "settings.langOptionEn")}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className="flex h-9 items-center rounded-full border border-navy-200 bg-white p-0.5 text-[11px] font-semibold dark:border-navy-700 dark:bg-navy-900"
    >
      {OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => void change(option.value)}
            disabled={saving}
            aria-pressed={active}
            className={cn(
              "rounded-full px-2.5 py-1 transition disabled:opacity-70",
              active
                ? "bg-navy-900 text-white dark:bg-brand-600"
                : "text-navy-500 hover:text-navy-900 dark:text-navy-300 dark:hover:text-white",
            )}
          >
            {option.short}
          </button>
        );
      })}
    </div>
  );
}
