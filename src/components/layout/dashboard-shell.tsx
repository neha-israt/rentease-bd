"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Receipt,
  ReceiptText,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LogoutButton } from "@/components/auth/logout-button";
import { OnboardingTour } from "@/components/onboarding/tour";
import { landlordTourSteps } from "@/components/onboarding/steps";
import { Badge } from "@/components/ui/badge";
import { LocaleSwitcher, LocaleSync } from "@/components/i18n/locale-switcher";
import { LocaleProvider } from "@/components/i18n/locale-context";
import { cn, initials } from "@/lib/utils";
import { t, type Locale, type MessageKey } from "@/lib/i18n";

const NAV: Array<{
  href: string;
  key: MessageKey;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  tour: string;
}> = [
  { href: "/dashboard", key: "lnav.overview", icon: LayoutDashboard, exact: true, tour: "nav-overview" },
  { href: "/dashboard/properties", key: "lnav.properties", icon: Building2, tour: "nav-properties" },
  { href: "/dashboard/tenants", key: "lnav.tenants", icon: Users, tour: "nav-tenants" },
  { href: "/dashboard/bills", key: "lnav.bills", icon: ReceiptText, tour: "nav-bills" },
  { href: "/dashboard/payments", key: "lnav.payments", icon: Wallet, tour: "nav-payments" },
  { href: "/dashboard/expenses", key: "lnav.expenses", icon: Receipt, tour: "nav-expenses" },
  { href: "/dashboard/reports", key: "lnav.reports", icon: BarChart3, tour: "nav-reports" },
  { href: "/dashboard/settings", key: "lnav.settings", icon: Settings, tour: "nav-settings" },
];

export function DashboardShell({
  user,
  userId,
  locale,
  isDemo,
  unread,
  showTour,
  children,
}: {
  user: { name: string; email: string };
  userId: string;
  locale: Locale;
  isDemo: boolean;
  unread: number;
  showTour: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="space-y-1">
      {NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            data-tour={item.tour}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-navy-900 text-white shadow-sm dark:bg-brand-600"
                : "text-navy-600 hover:bg-navy-100 hover:text-navy-900",
            )}
          >
            <item.icon className={cn("h-4 w-4", active ? "text-brand-300" : "text-navy-400")} />
            {t(locale, item.key)}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <LocaleProvider locale={locale}>
      <div lang={locale} className={cn("min-h-screen", locale === "bn" && "font-bangla")}>
      <LocaleSync locale={locale} />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-navy-100 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-navy-100 px-5">
          <Logo href="/dashboard" />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">{nav}</div>
        <div className="border-t border-navy-100 p-3">
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-navy-50 px-3 py-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white dark:bg-brand-600">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-navy-900">{user.name}</p>
              <p className="truncate text-xs text-navy-400">{user.email}</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t(locale, "shell.closeMenu")}
            className="absolute inset-0 bg-navy-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-[280px] flex-col bg-white shadow-pop">
            <div className="flex h-16 items-center justify-between border-b border-navy-100 px-4">
              <Logo href="/dashboard" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-navy-500 hover:bg-navy-100"
                aria-label={t(locale, "shell.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">{nav}</div>
            <div className="border-t border-navy-100 p-3">
              <LogoutButton />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-navy-100 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-navy-200 p-1.5 text-navy-600 lg:hidden"
              aria-label={t(locale, "shell.openMenu")}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <Logo href="/dashboard" size="sm" />
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <p className="text-sm font-medium text-navy-800">{t(locale, "shell.workspace")}</p>
              {isDemo ? <Badge variant="purple">{t(locale, "shell.demoData")}</Badge> : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-tour="tour-help"
              onClick={() => window.dispatchEvent(new Event("rentease:start-tour"))}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-navy-200 text-navy-500 transition hover:bg-navy-100 hover:text-navy-900 dark:border-navy-700 dark:text-navy-300 dark:hover:bg-navy-800"
              title={t(locale, "nav.takeTour")}
              aria-label={t(locale, "nav.takeTour")}
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <ThemeToggle locale={locale} />
            <NotificationBell initialUnread={unread} allHref="/dashboard/notifications" locale={locale} />
            <LocaleSwitcher locale={locale} variant="compact" />
            <Link
              href="/dashboard/settings"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white dark:bg-brand-600"
              title={user.name}
            >
              {initials(user.name)}
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
        <OnboardingTour steps={landlordTourSteps(locale)} userId={userId} showOnMount={showTour} />
      </div>
    </LocaleProvider>
  );
}
