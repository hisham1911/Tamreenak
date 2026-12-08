import * as RadixDialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Dumbbell,
  Globe,
  Menu,
  RefreshCw,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useOutlet } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DEMO_THERAPIST_NAME_AR, DEMO_THERAPIST_NAME_EN } from '@/data/catalog/exercises.seed';
import { useAuthStore } from '@/features/auth/useSessionAuth';
import { applyDocumentDirection } from '@/i18n';
import { formatDigits } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type { AuthSession } from '@/repositories/types';
import type { Locale, NumeralStyle } from '@/types/domain';
import { ExerciseLibraryPage } from './ExerciseLibraryPage';
import { PatientDetailPage } from './PatientDetailPage';
import { PatientsListPage } from './PatientsListPage';
import { ProgramBuilderPage } from './ProgramBuilderPage';

export interface TherapistContextValue {
  authSession: AuthSession;
  therapistId: string;
  therapistName: string;
  locale: Locale;
  numeralStyle: NumeralStyle;
  unseenRedFlagsCount: number;
  refreshRedFlags: () => Promise<void>;
  switchToDemoTherapist: () => Promise<void>;
}

const TherapistContext = createContext<TherapistContextValue | null>(null);

export function useTherapistContext(): TherapistContextValue {
  const ctx = useContext(TherapistContext);
  if (!ctx) {
    throw new Error('useTherapistContext must be used inside TherapistLayout');
  }
  return ctx;
}

export interface TherapistLayoutProps {
  children?: ReactNode;
}

function InternalTherapistRoutes() {
  return (
    <Routes>
      <Route index element={<PatientsListPage />} />
      <Route path="patients" element={<PatientsListPage />} />
      <Route path="patients/:patientId" element={<PatientDetailPage />} />
      <Route path="programs" element={<ProgramBuilderPage />} />
      <Route path="programs/:patientId" element={<ProgramBuilderPage />} />
      <Route path="library" element={<ExerciseLibraryPage />} />
      <Route path="exercises" element={<ExerciseLibraryPage />} />
      <Route path="*" element={<Navigate to="/therapist/patients" replace />} />
    </Routes>
  );
}

export function TherapistLayout({ children }: TherapistLayoutProps) {
  const { t, i18n } = useTranslation();
  const outlet = useOutlet();
  const navigate = useNavigate();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';

  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [numeralStyle, setNumeralStyle] = useState<NumeralStyle>('western');
  const [unseenRedFlagsCount, setUnseenRedFlagsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedRef = useRef<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [switchingToPatient, setSwitchingToPatient] = useState<boolean>(false);

  // Set desktop-density surface attribute while mounted on /therapist/*
  useEffect(() => {
    const root = document.documentElement;
    const prevSurface = root.dataset.surface;
    root.dataset.surface = 'therapist';
    return () => {
      if (prevSurface === undefined) {
        delete root.dataset.surface;
      } else {
        root.dataset.surface = prevSurface;
      }
    };
  }, []);

  const refreshRedFlags = useCallback(async () => {
    try {
      const repo = await getRepository();
      const flags = await repo.listRedFlags();
      setUnseenRedFlagsCount(flags.filter((f) => !f.seen_by_therapist).length);
    } catch {
      // Non-blocking refresh
    }
  }, []);

  const initSession = useCallback(async () => {
    if (!hasLoadedRef.current) {
      setLoading(true);
    }
    setAuthError(null);
    try {
      const repo = await getRepository();
      const [prefs, current] = await Promise.all([
        repo.getUserPreferences(),
        repo.getCurrentAuthSession(),
      ]);
      setNumeralStyle(prefs.numeral_style);

      let activeSession = current;
      if (!activeSession || activeSession.role !== 'therapist') {
        activeSession = await repo.signInAsTherapistDemo();
      }
      setAuthSession(activeSession);

      const flags = await repo.listRedFlags();
      setUnseenRedFlagsCount(flags.filter((f) => !f.seen_by_therapist).length);
      hasLoadedRef.current = true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : i18n.t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [i18n]);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  const switchToDemoTherapist = useCallback(async () => {
    setAuthError(null);
    try {
      const repo = await getRepository();
      const session = await repo.signInAsTherapistDemo();
      setAuthSession(session);
      await refreshRedFlags();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t('common.error'));
    }
  }, [refreshRedFlags, t]);

  const handleToggleLanguage = () => {
    const next: Locale = locale === 'ar' ? 'en' : 'ar';
    void i18n.changeLanguage(next);
    applyDocumentDirection(next);
    void getRepository().then((repo) => repo.saveUserPreferences({ locale: next }));
  };

  const handleSwitchToPatientView = useCallback(async () => {
    setSwitchingToPatient(true);
    setDrawerOpen(false);
    try {
      const repo = await getRepository();
      if (repo.mode === 'local') {
        await repo.signInWithDemoPatient();
        await useAuthStore.getState().refresh();
        navigate('/');
      } else {
        await repo.signOut();
        await useAuthStore.getState().refresh();
        navigate('/invite');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSwitchingToPatient(false);
    }
  }, [navigate, t]);

  const navItems = useMemo(
    () => [
      {
        to: '/therapist/patients',
        label: t('therapist.patients'),
        icon: Users,
        badgeCount: unseenRedFlagsCount,
      },
      {
        to: '/therapist/programs',
        label: t('therapist.programs'),
        icon: ClipboardList,
        badgeCount: 0,
      },
      {
        to: '/therapist/library',
        label: t('therapist.library'),
        icon: Dumbbell,
        badgeCount: 0,
      },
    ],
    [t, unseenRedFlagsCount],
  );

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label={t('therapist.title')} className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              [
                'flex min-h-[44px] items-center justify-between gap-2 rounded-md px-3 py-2 text-[0.95rem] font-medium ui-transition',
                isActive
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-ink hover:bg-surface-2',
              ].join(' ')
            }
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </span>
            {item.badgeCount > 0 ? (
              <Badge variant="danger" className="tabular-nums">
                {formatDigits(item.badgeCount, numeralStyle)}
              </Badge>
            ) : null}
          </NavLink>
        );
      })}
    </nav>
  );

  const therapistId = authSession?.therapist_id ?? authSession?.user_id ?? '';
  const rawTherapistName = authSession?.display_name ?? '';
  const therapistName =
    locale === 'en' && (!rawTherapistName || rawTherapistName === DEMO_THERAPIST_NAME_AR)
      ? DEMO_THERAPIST_NAME_EN
      : rawTherapistName || DEMO_THERAPIST_NAME_AR;

  const contextValue: TherapistContextValue | null =
    authSession && therapistId
      ? {
          authSession,
          therapistId,
          therapistName,
          locale,
          numeralStyle,
          unseenRedFlagsCount,
          refreshRedFlags,
          switchToDemoTherapist,
        }
      : null;

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col lg:flex-row">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-e lg:border-border lg:bg-surface">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[0.95rem] font-bold text-ink">{t('app.name')}</p>
            <p className="truncate text-[0.8rem] text-muted">{t('therapist.title')}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-6">
          {renderNavLinks()}

          <div className="rounded-md border border-border bg-bg p-3 space-y-2.5">
            <p className="text-[0.8rem] font-semibold text-muted">
              {locale === 'ar' ? 'الحساب النشط' : 'Active Clinician'}
            </p>
            <p className="text-[0.875rem] font-medium text-ink leading-snug">{therapistName}</p>
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => void switchToDemoTherapist()}
              className="min-h-[44px] text-[0.85rem]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'ar' ? 'تجديد جلسة الأخصائي' : 'Demo Therapist Session'}</span>
            </Button>
          </div>
        </div>

        <div className="border-t border-border p-3 space-y-2">
          <Button
            variant="outline"
            size="sm"
            fullWidth
            loading={switchingToPatient}
            onClick={() => void handleSwitchToPatientView()}
            className="min-h-[44px] text-[0.9rem]"
          >
            <ArrowLeft className="h-4 w-4 rtl-mirror" aria-hidden="true" />
            <span>{t('therapist.backToPatient')}</span>
          </Button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-sticky flex h-16 items-center justify-between gap-3 border-b border-border bg-bg px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={locale === 'ar' ? 'فتح القائمة' : 'Open navigation menu'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-2 lg:hidden ui-transition"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-[1.05rem] font-bold text-ink">
                {t('therapist.title')}
              </span>
              {unseenRedFlagsCount > 0 ? (
                <Link
                  to="/therapist/patients"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-danger-soft px-2.5 py-1 text-[0.85rem] font-semibold text-danger hover:opacity-90 ui-transition"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    {formatDigits(unseenRedFlagsCount, numeralStyle)}
                  </span>
                  <span className="hidden sm:inline">{t('therapist.redFlags')}</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleToggleLanguage}
              className="min-h-[44px]"
              aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              loading={switchingToPatient}
              onClick={() => void handleSwitchToPatientView()}
              className="hidden sm:inline-flex min-h-[44px] lg:hidden text-[0.875rem]"
            >
              <ArrowLeft className="h-4 w-4 rtl-mirror" aria-hidden="true" />
              <span>{t('therapist.backToPatient')}</span>
            </Button>
          </div>
        </header>

        {/* Mobile / Tablet Navigation Drawer */}
        <RadixDialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <RadixDialog.Portal>
            <RadixDialog.Overlay className="fixed inset-0 z-modal-backdrop bg-ink/45 lg:hidden" />
            <RadixDialog.Content className="fixed inset-y-0 start-0 z-modal flex w-72 max-w-[85vw] flex-col border-e border-border bg-bg p-4 text-start shadow-sm focus:outline-none lg:hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3 mb-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Stethoscope className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
                  <RadixDialog.Title className="truncate text-[1rem] font-bold text-ink">
                    {t('therapist.title')}
                  </RadixDialog.Title>
                </div>
                <RadixDialog.Close
                  aria-label={t('common.close')}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink ui-transition"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </RadixDialog.Close>
              </div>
              <RadixDialog.Description className="sr-only">
                {t('therapist.title')}
              </RadixDialog.Description>

              <div className="flex-1 overflow-y-auto space-y-5">
                {renderNavLinks(() => setDrawerOpen(false))}

                <div className="rounded-md border border-border bg-surface p-3 space-y-2">
                  <p className="text-[0.8rem] font-semibold text-muted">
                    {locale === 'ar' ? 'الحساب النشط' : 'Active Clinician'}
                  </p>
                  <p className="text-[0.875rem] font-medium text-ink">{therapistName}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    onClick={() => void switchToDemoTherapist()}
                    className="min-h-[44px]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'تجديد جلسة الأخصائي' : 'Demo Therapist'}</span>
                  </Button>
                </div>
              </div>

              <div className="border-t border-border pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  loading={switchingToPatient}
                  onClick={() => void handleSwitchToPatientView()}
                  className="min-h-[44px] text-[0.9rem]"
                >
                  <ArrowLeft className="h-4 w-4 rtl-mirror" aria-hidden="true" />
                  <span>{t('therapist.backToPatient')}</span>
                </Button>
              </div>
            </RadixDialog.Content>
          </RadixDialog.Portal>
        </RadixDialog.Root>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">
            {loading ? (
              <div className="space-y-4">
                <div className="h-10 w-64 rounded-md bg-surface animate-pulse" />
                <div className="h-64 w-full rounded-lg border border-border bg-surface animate-pulse" />
              </div>
            ) : authError || !contextValue ? (
              <div className="rounded-lg border border-border bg-danger-soft p-6 space-y-4 max-w-xl">
                <div className="flex items-center gap-2.5 text-danger">
                  <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h1 className="text-[1.15rem] font-bold">
                    {locale === 'ar' ? 'تعذّر فتح لوحة الأخصائي' : 'Unable to open Therapist Portal'}
                  </h1>
                </div>
                <p className="text-[0.95rem] text-ink">
                  {authError ??
                    (locale === 'ar'
                      ? 'يرجى تسجيل الدخول بحساب أخصائي أو إعادة المحاولة.'
                      : 'Please sign in as a therapist or try again.')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void initSession()}
                    className="min-h-[44px]"
                  >
                    {t('common.retry')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={switchingToPatient}
                    onClick={() => void handleSwitchToPatientView()}
                    className="min-h-[44px]"
                  >
                    <ArrowLeft className="h-4 w-4 rtl-mirror" aria-hidden="true" />
                    <span>{t('therapist.backToPatient')}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <TherapistContext.Provider value={contextValue}>
                {children ?? outlet ?? <InternalTherapistRoutes />}
              </TherapistContext.Provider>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default TherapistLayout;
