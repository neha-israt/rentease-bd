"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, HelpCircle, Home, ReceiptText, User, Wallet } from "lucide-react";
import { Logo } from "@/components/brand";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LogoutButton } from "@/components/auth/logout-button";
import { OnboardingTour } from "@/components/onboarding/tour";
import { tenantTourSteps } from "@/components/onboarding/steps";
import { LocaleSwitcher, LocaleSync } from "@/components/i18n/locale-switcher";
import { LocaleProvider } from "@/components/i18n/locale-context";
import { Badge } from "@/components/ui/badge";
import { cn, initials } from "@/lib/utils";
import { t, type Locale, type MessageKey } from "@/lib/i18n";

const NAV: Array<{
  href: string;
  key: MessageKey;
  icon: typeof Home;
  exact?: boolean;
  tour: string;
}> = [
  { href: "/portal", key: "nav.dashboard", icon: Home, exact: true, tour: "nav-portal" },
  { href: "/portal/bills", key: "nav.bills", icon: ReceiptText, tour: "nav-portal-bills" },
  { href: "/portal/payments", key: "nav.payments", icon: Wallet, tour: "nav-portal-payments" },
  { href: "/portal/notifications", key: "nav.notifications", icon: Bell, tour: "nav-portal-notifications" },
  { href: "/portal/profile", key: "nav.profile", icon: User, tour: "nav-portal-profile" },
];

export function PortalShell({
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
  return (
    <LocaleProvider locale={locale}>
      <div lang={locale} className={cn("min-h-screen pb-20 md:pb-0", locale === "bn" && "font-bangla")}>
      <LocaleSync locale={locale} />
      <header className="sticky top-0 z-20 border-b border-navy-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo href="/portal" size="sm" />
            {isDemo ? <Badge variant="purple">{t(locale, "nav.demo")}</Badge> : null}
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={item.tour}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium",
                    active
                      ? "bg-navy-900 text-white dark:bg-brand-600"
                      : "text-navy-500 hover:bg-navy-100 hover:text-navy-900",
                  )}
                >
                  {t(locale, item.key)}
                </Link>
              );
            })}
          </nav>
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
            <LocaleSwitcher locale={locale} />
            <ThemeToggle locale={locale} />
            <NotificationBell initialUnread={unread} allHref="/portal/notifications" locale={locale} />
            <Link
              href="/portal/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white"
              title={user.name}
            >
              {initials(user.name)}
            </Link>
            <span className="hidden md:inline">
              <LogoutButton compact />
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={item.tour}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium",
                  active ? "text-brand-700" : "text-navy-400",
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.key === "nav.notifications" ? t(locale, "nav.alerts") : t(locale, item.key)}
              </Link>
            );
          })}
        </div>
      </nav>
      <OnboardingTour steps={tenantTourSteps(locale)} userId={userId} showOnMount={showTour} />
      </div>
    </LocaleProvider>
  );
}
