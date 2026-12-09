import { Activity, CalendarCheck2, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { DisclaimerBanner } from './DisclaimerBanner';
import { OfflineBanner } from './OfflineBanner';

export interface PatientShellProps {
  title?: string;
  subtitle?: string;
  headerAction?: ReactNode;
  showDisclaimer?: boolean;
  bottomSlot?: ReactNode;
  children: ReactNode;
}

export function PatientShell({
  title,
  subtitle,
  headerAction,
  showDisclaimer = true,
  bottomSlot,
  children,
}: PatientShellProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-dvh flex flex-col bg-bg text-ink">
      <OfflineBanner />

      <header className="sticky top-0 z-sticky border-b border-border bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="min-w-0">
            <Link
              to="/"
              className="touch-target inline-flex items-center gap-2 rounded-md text-[1.15rem] font-bold text-primary hover:opacity-85 ui-transition"
            >
              <span className="truncate">{title ?? t('app.name')}</span>
            </Link>
            {subtitle ? <p className="truncate text-[0.8rem] text-muted">{subtitle}</p> : null}
          </div>

          {headerAction ? <div className="flex items-center gap-2">{headerAction}</div> : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-6 pt-4 space-y-4">
        {children}
        {showDisclaimer ? <DisclaimerBanner /> : null}
      </main>

      {bottomSlot ? (
        <div className="sticky inset-x-0 bottom-[64px] z-sticky bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 py-2.5">
          <div className="mx-auto max-w-2xl">{bottomSlot}</div>
        </div>
      ) : null}

      <nav
        aria-label={t('nav.mainLabel')}
        className="sticky inset-x-0 bottom-0 z-sticky border-t border-border bg-bg"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-1 px-2 py-1.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              [
                'min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[0.875rem] font-medium ui-transition',
                isActive
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-muted hover:bg-surface hover:text-ink',
              ].join(' ')
            }
          >
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            <span>{t('nav.today')}</span>
          </NavLink>

          <NavLink
            to="/progress"
            className={({ isActive }) =>
              [
                'min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[0.875rem] font-medium ui-transition',
                isActive
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-muted hover:bg-surface hover:text-ink',
              ].join(' ')
            }
          >
            <Activity className="h-5 w-5" aria-hidden="true" />
            <span>{t('nav.progress')}</span>
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              [
                'min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[0.875rem] font-medium ui-transition',
                isActive
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-muted hover:bg-surface hover:text-ink',
              ].join(' ')
            }
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
            <span>{t('nav.settings')}</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
