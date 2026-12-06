"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme, type Theme } from "@/components/theme/theme-provider";
import { t, type Locale } from "@/lib/i18n";

function themeOptions(locale: Locale): Array<{
  value: Theme;
  label: string;
  description: string;
  icon: typeof Sun;
}> {
  return [
    { value: "light", label: t(locale, "theme.light"), description: t(locale, "theme.lightDesc"), icon: Sun },
    { value: "dark", label: t(locale, "theme.dark"), description: t(locale, "theme.darkDesc"), icon: Moon },
    { value: "system", label: t(locale, "theme.system"), description: t(locale, "theme.systemDesc"), icon: Monitor },
  ];
}

export function ThemeToggle({ className, locale = "en" }: { className?: string; locale?: Locale }) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options = themeOptions(locale);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className={cn("relative", className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-500 shadow-sm hover:bg-navy-50 hover:text-navy-800"
        aria-label={t(locale, "theme.change")}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t(locale, "theme.change")}
      >
        <SunMoon className="h-4 w-4" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={t(locale, "theme.change")}
          className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-xl border border-navy-100 bg-white p-1 shadow-pop"
        >
          {options.map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setTheme(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition",
                  active
                    ? "bg-navy-50 font-medium text-navy-900"
                    : "text-navy-600 hover:bg-navy-50 hover:text-navy-900",
                )}
              >
                <option.icon className="h-4 w-4" />
                {option.label}
                {active ? <Check className="ml-auto h-3.5 w-3.5 text-brand-600" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function ThemePicker({ locale = "en" }: { locale?: Locale }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const options = themeOptions(locale);
  const resolvedLabel =
    resolvedTheme === "dark" ? t(locale, "theme.dark") : t(locale, "theme.light");

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((option) => {
          const active = theme === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setTheme(option.value)}
              aria-pressed={active}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3 text-left transition",
                active
                  ? "border-brand-500 bg-brand-50/40 ring-1 ring-brand-500/20"
                  : "border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  active ? "bg-brand-600 text-white" : "bg-navy-50 text-navy-500",
                )}
              >
                <option.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-navy-900">{option.label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-navy-500">{option.description}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-navy-400">
        {t(locale, "theme.current", { theme: resolvedLabel })}
      </p>
    </div>
  );
}
