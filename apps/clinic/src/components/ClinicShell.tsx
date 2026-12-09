import { ClipboardList, Dumbbell, Inbox, LogOut, Settings, Stethoscope, Users } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import type { ClinicianProfile, Locale } from '@tamreenak/core';
import { Badge, Button } from '@tamreenak/ui';
import i18n, { applyClinicDirection } from '@/i18n';
import { clinicRepository } from '@/repositories/httpClinicRepository';

export interface ClinicShellProps {
  profile: ClinicianProfile;
  onLocaleChange: (locale: Locale) => void;
  children: ReactNode;
}

export function ClinicShell({ profile, onLocaleChange, children }: ClinicShellProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);

  useEffect(() => {
    applyClinicDirection(profile.locale);
    if (i18n.language !== profile.locale) {
      void i18n.changeLanguage(profile.locale);
    }
  }, [profile.locale]);

  useEffect(() => {
    clinicRepository
      .listInboxNotes()
      .then((notes) => setUnreadInboxCount(notes.filter((n) => n.reviewed_at === null).length))
      .catch(() => {});
  }, []);

  const navItems = [
    { to: '/', label: t('nav.patients'), icon: Users, end: true },
    { to: '/plans', label: t('nav.plans'), icon: ClipboardList, end: false },
    { to: '/library', label: t('nav.library'), icon: Dumbbell, end: false },
    {
      to: '/inbox',
      label: t('nav.inbox'),
      icon: Inbox,
      end: false,
      badge: unreadInboxCount > 0 ? unreadInboxCount : undefined,
    },
    { to: '/settings', label: t('nav.settings'), icon: Settings, end: false },
  ];

  const isEn = profile.locale === 'en';

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col lg:flex-row">
      <aside className="print:hidden w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-e border-border bg-surface flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Stethoscope className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold text-ink">{profile.display_name}</p>
                <p className="truncate text-[0.75rem] text-muted">{profile.clinic_name}</p>
              </div>
            </div>
            <Button variant="ghost" size="md" onClick={() => onLocaleChange(isEn ? 'ar' : 'en')}>
              {isEn ? 'عربي' : 'EN'}
            </Button>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label={t('app.name')}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      'flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-[0.9rem] font-medium whitespace-nowrap ui-transition',
                      isActive
                        ? 'bg-primary-soft text-primary font-semibold'
                        : 'text-muted hover:bg-surface-2 hover:text-ink',
                    ].join(' ')
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? <Badge variant="warning">{item.badge}</Badge> : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-border">
          <Button
            variant="ghost"
            fullWidth
            onClick={async () => {
              await clinicRepository.signOut();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t('nav.signOut')}</span>
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
    </div>
  );
}
