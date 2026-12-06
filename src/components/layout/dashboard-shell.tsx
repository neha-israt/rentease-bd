import { requireLandlord } from '@/lib/auth/session';
import { t, type Locale } from '@/lib/i18n';
import { Link } from 'next/link';
import type { Metadata } from 'next';

export function DashboardShell({ children, locale }: { children: React.ReactNode; locale?: Locale }) {
  const l = locale ?? 'en';
  return (
    <aside className="flex flex-col w-64 min-h-screen space-y-4 bg-navy-50 p-4">
      <nav className="flex flex-col space-y-2">
        <Link href="/dashboard" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.overview')}</span>
        </Link>
        <Link href="/dashboard/properties" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.properties')}</span>
        </Link>
        <Link href="/dashboard/tenants" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.tenants')}</span>
        </Link>
        <Link href="/dashboard/bills" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.bills')}</span>
        </Link>
        <Link href="/dashboard/payments" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.payments')}</span>
        </Link>
        <Link href="/dashboard/expenses" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.expenses')}</span>
        </Link>
        <Link href="/dashboard/reports" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.reports')}</span>
        </Link>
        <Link href="/dashboard/settings" className="flex items-center gap-2 p-2 rounded hover:bg-navy-200">
          <span>{t(l, 'lnav.settings')}</span>
        </Link>
      </nav>
      <section className="flex-1">{children}</section>
    </aside>
  );
}
