import {
  CalendarX2,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  MessageCircle,
  Minus,
  Play,
  Shield,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PatientShell } from '@/components/layout/PatientShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Switch } from '@/components/ui/Switch';
import { DEMO_PATIENT_NAME_AR, DEMO_WHATSAPP_NUMBER } from '@/data/catalog/exercises.seed';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { resolveExerciseAnimationSpec } from '@/features/motion-figure/poses';
import { ReminderBanner } from '@/features/reminders/ReminderBanner';
import { evaluateInAppReminder } from '@/features/reminders/reminderService';
import {
  buildPatientQuestionWhatsAppMessage,
  buildTherapistWhatsAppUrl,
} from '@/features/reminders/whatsappLinks';
import { formatDigits, formatDurationMinutes, formatDurationSeconds } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type {
  Exercise,
  ProgramBundle,
  SessionItem,
  SessionLog,
  SessionWithItems,
} from '@/types/domain';
import { ExerciseDetailSheet } from './ExerciseDetailSheet';
import { SkipSessionSheet } from './SkipSessionSheet';
import { calculateStreak, getWeeklyStrip, toLocalDateKey } from './streak';

const DAY_NAMES_SHORT_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] as const;
const DAY_NAMES_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function estimateMinutesForSession(
  session: SessionWithItems,
  items: Array<SessionItem & { exercise: Exercise }>,
  shortMode: boolean,
): number {
  const hasOverride = items.some((item) => item.duration_override_sec !== null);
  if (!shortMode && !hasOverride && session.target_minutes > 0) {
    return session.target_minutes;
  }
  const totalSec = items.reduce((sum, item) => {
    if (item.duration_override_sec !== null && item.duration_override_sec > 0) {
      return sum + item.duration_override_sec + 5;
    }
    const holdSec = item.hold_sec > 0 ? item.hold_sec : item.exercise.default_hold_sec || 3;
    const sides =
      item.side === 'both' ||
      item.side === 'alternate' ||
      (item.side === 'none' && item.exercise.left_right)
        ? 2
        : 1;
    const sets = Math.max(1, item.sets);
    const reps = Math.max(1, item.reps);
    const repCycleSec = 5 + holdSec;
    const restSec = Math.max(0, sets - 1) * (item.rest_sec > 0 ? item.rest_sec : 30);
    return sum + sets * reps * sides * repCycleSec + restSec + 5;
  }, 0);
  return Math.max(1, Math.round(totalSec / 60));
}

export function TodayPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { authSession, patient, preferences, savePreferences } = useSessionAuth();

  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';

  const [bundle, setBundle] = useState<ProgramBundle | null>(null);
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [shortMode, setShortMode] = useState(false);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailIndex, setDetailIndex] = useState(0);
  const [skipOpen, setSkipOpen] = useState(false);

  const patientId = authSession?.patient_id ?? patient?.id ?? null;

  const loadTodayData = useCallback(async () => {
    if (!patientId) {
      setLoadingData(false);
      return;
    }
    if (!hasLoadedRef.current) {
      setLoadingData(true);
    }
    setLoadError(null);
    try {
      const repo = await getRepository();
      const [activeBundle, recentLogs] = await Promise.all([
        repo.getActiveProgramBundle(patientId),
        repo.getSessionLogs(patientId, 60),
      ]);
      setBundle(activeBundle);
      setLogs(recentLogs);
      hasLoadedRef.current = true;
    } catch {
      setLoadError(i18n.t('common.error'));
    } finally {
      setLoadingData(false);
    }
  }, [i18n, patientId]);

  useEffect(() => {
    void loadTodayData();
  }, [loadTodayData]);

  const sessions = useMemo(() => bundle?.sessions ?? [], [bundle]);
  const todayKey = toLocalDateKey(new Date());

  const todaySessionStatusMap = useMemo(() => {
    const map = new Map<string, 'completed' | 'skipped'>();
    for (const log of logs) {
      const timestamp = log.completed_at ?? log.started_at;
      const parsed = new Date(timestamp);
      if (Number.isNaN(parsed.getTime()) || toLocalDateKey(parsed) !== todayKey) {
        continue;
      }
      if (log.status === 'completed') {
        map.set(log.session_id, 'completed');
      } else if (log.status === 'skipped' && !map.has(log.session_id)) {
        map.set(log.session_id, 'skipped');
      }
    }
    return map;
  }, [logs, todayKey]);

  const selectedSession = useMemo(() => {
    if (sessions.length === 0) return null;
    if (selectedSessionId) {
      const found = sessions.find((s) => s.id === selectedSessionId);
      if (found) return found;
    }
    const firstPending = sessions.find((s) => !todaySessionStatusMap.has(s.id));
    return firstPending ?? sessions[0] ?? null;
  }, [selectedSessionId, sessions, todaySessionStatusMap]);

  const hasShortVersion = Boolean(
    selectedSession && selectedSession.short_version_exercise_ids.length > 0,
  );

  const displayedItems = useMemo(() => {
    if (!selectedSession) return [];
    if (!shortMode || selectedSession.short_version_exercise_ids.length === 0) {
      return selectedSession.items;
    }
    const shortSet = new Set(selectedSession.short_version_exercise_ids);
    const filtered = selectedSession.items.filter((item) => shortSet.has(item.exercise_id));
    return filtered.length > 0 ? filtered : selectedSession.items;
  }, [selectedSession, shortMode]);

  const estimatedMinutes = useMemo(() => {
    if (!selectedSession) return 0;
    return estimateMinutesForSession(selectedSession, displayedItems, shortMode);
  }, [displayedItems, selectedSession, shortMode]);

  const dueReminder = useMemo(() => {
    if (reminderDismissed || sessions.length === 0) return null;
    return evaluateInAppReminder(sessions, logs, new Date(), {
      quietHoursStart: patient?.quiet_hours_start ?? preferences.quiet_hours_start,
      quietHoursEnd: patient?.quiet_hours_end ?? preferences.quiet_hours_end,
    });
  }, [
    logs,
    patient?.quiet_hours_end,
    patient?.quiet_hours_start,
    preferences.quiet_hours_end,
    preferences.quiet_hours_start,
    reminderDismissed,
    sessions,
  ]);

  const streak = useMemo(() => calculateStreak(sessions, logs, new Date()), [logs, sessions]);
  const weeklyStrip = useMemo(() => getWeeklyStrip(sessions, logs, new Date()), [logs, sessions]);

  const handleToggleLanguage = () => {
    const nextLocale = locale === 'ar' ? 'en' : 'ar';
    void savePreferences({ locale: nextLocale });
  };

  const whatsappUrl = buildTherapistWhatsAppUrl({
    whatsappNumber: patient?.whatsapp_number ?? DEMO_WHATSAPP_NUMBER,
    message: buildPatientQuestionWhatsAppMessage({
      locale,
      patientName: patient?.name,
      sessionName: selectedSession
        ? isEn
          ? selectedSession.name_en
          : selectedSession.name_ar
        : undefined,
    }),
  });

  const headerAction = (
    <Button
      variant="outline"
      size="sm"
      onClick={handleToggleLanguage}
      data-testid="today-language-toggle"
    >
      {locale === 'ar' ? 'EN' : 'عربي'}
    </Button>
  );

  if (loadingData) {
    return (
      <PatientShell headerAction={headerAction}>
        <div className="space-y-4" aria-busy="true" data-testid="today-loading">
          <div className="h-8 w-44 rounded-md bg-surface-2" />
          <div className="h-52 w-full rounded-lg border border-border bg-surface" />
          <div className="h-24 w-full rounded-lg border border-border bg-surface" />
        </div>
      </PatientShell>
    );
  }

  if (loadError) {
    return (
      <PatientShell headerAction={headerAction}>
        <EmptyState
          title={loadError}
          description={
            isEn
              ? 'We could not load your exercise plan. Please try again.'
              : 'تعذّر تحميل خطة التمارين الآن. يمكنك المحاولة مجدداً.'
          }
          action={
            <Button variant="primary" onClick={() => void loadTodayData()}>
              {t('common.retry')}
            </Button>
          }
        />
      </PatientShell>
    );
  }

  if (!bundle || sessions.length === 0 || !selectedSession) {
    return (
      <PatientShell headerAction={headerAction}>
        <EmptyState
          icon={<CalendarX2 className="h-6 w-6" aria-hidden="true" />}
          title={isEn ? 'No active program assigned yet' : 'لا يوجد برنامج نشط بعد'}
          description={
            isEn
              ? 'Your physiotherapist will assign your home exercise program soon. Contact them if you have questions.'
              : 'سيقوم أخصائي العلاج الطبيعي بإعداد برنامجك المنزلي قريباً. يمكنك التواصل معه إذا احتجت للمساعدة.'
          }
          action={
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-ink hover:bg-primary-hover ui-transition"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>{t('safety.whatsappTherapist')}</span>
            </a>
          }
        />
      </PatientShell>
    );
  }

  const selectedTodayStatus = todaySessionStatusMap.get(selectedSession.id) ?? 'pending';
  const sessionTitle = isEn ? selectedSession.name_en : selectedSession.name_ar;
  const habitCue = isEn
    ? selectedSession.habit_cue_en || bundle.program.name_en
    : selectedSession.habit_cue_ar || bundle.program.name_ar;
  const displayPatientName = patient
    ? isEn && patient.name === DEMO_PATIENT_NAME_AR
      ? 'Ahmed Al-Mansour (Demo)'
      : patient.name
    : '';
  const playHref = `/play/${selectedSession.id}${shortMode ? '?short=1' : ''}`;

  return (
    <PatientShell headerAction={headerAction}>
      <div className="space-y-4" data-testid="today-page">
        <section className="space-y-1">
          <h1 className="text-ink">{t('today.title')}</h1>
          <p className="prose-limit text-[0.95rem] text-muted">
            {displayPatientName ? `${displayPatientName} · ` : ''}
            {t('today.greeting')}
          </p>
        </section>

        {dueReminder ? (
          <ReminderBanner
            session={dueReminder.session}
            kind={dueReminder.kind}
            reminderTime={dueReminder.reminderTime}
            locale={locale}
            numeralStyle={numeralStyle}
            onStart={(sessionId) => navigate(`/play/${sessionId}`)}
            onDismiss={() => setReminderDismissed(true)}
          />
        ) : null}

        {sessions.length > 1 ? (
          <div
            role="group"
            aria-label={isEn ? 'Choose session' : 'اختر الجلسة'}
            className="flex flex-wrap gap-2"
          >
            {sessions.map((session) => {
              const isSelected = session.id === selectedSession.id;
              const status = todaySessionStatusMap.get(session.id);
              const label = isEn ? session.name_en : session.name_ar;
              return (
                <button
                  key={session.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedSessionId(session.id);
                    setShortMode(false);
                  }}
                  data-testid={`session-pill-${session.id}`}
                  className={[
                    'min-h-[48px] inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[0.95rem] font-semibold ui-transition',
                    isSelected
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-surface text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  <span>{label}</span>
                  {status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Calm Single Session Hero Card */}
        <section
          className="rounded-lg border border-border bg-surface p-4 space-y-3.5"
          data-testid="today-hero-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-ink">{sessionTitle}</h2>
              {habitCue ? (
                <p className="prose-limit text-[0.95rem] text-muted">{habitCue}</p>
              ) : null}
            </div>

            {selectedTodayStatus === 'completed' ? (
              <Badge variant="success" data-testid="today-session-done-badge">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('today.completedToday')}</span>
              </Badge>
            ) : selectedTodayStatus === 'skipped' ? (
              <Badge variant="neutral">
                <span>{isEn ? 'Skipped today' : 'تم التخطي اليوم'}</span>
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[0.95rem] text-ink tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-3 py-1.5 font-medium">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{formatDurationMinutes(estimatedMinutes, locale, numeralStyle)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-3 py-1.5 font-medium">
              <span>
                {formatDigits(displayedItems.length, numeralStyle)} {t('today.exercisesCount')}
              </span>
            </span>
          </div>

          {hasShortVersion ? (
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <div className="space-y-0.5">
                <label
                  htmlFor="short-version-switch"
                  className="block cursor-pointer text-[0.95rem] font-semibold text-ink"
                >
                  {t('today.shortVersionToggle')}
                </label>
                <p className="text-[0.875rem] text-muted">{t('today.shortVersionDesc')}</p>
              </div>
              <Switch
                id="short-version-switch"
                checked={shortMode}
                onCheckedChange={setShortMode}
                ariaLabel={t('today.shortVersionToggle')}
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5 pt-1">
            <Link to={playHref} className="block" data-testid="today-start-link">
              <Button variant="accent" size="lg" fullWidth className="text-[1.2rem] font-bold">
                <Play className="h-5 w-5" aria-hidden="true" />
                <span>
                  {selectedTodayStatus === 'completed'
                    ? isEn
                      ? 'Practice Again'
                      : 'ابدأ التمرين مجدداً'
                    : t('today.startExercise')}
                </span>
              </Button>
            </Link>

            {patientId ? (
              <Button
                type="button"
                variant="ghost"
                size="md"
                fullWidth
                onClick={() => setSkipOpen(true)}
                data-testid="today-skip-btn"
              >
                {t('today.skipBtn')}
              </Button>
            ) : null}
          </div>
        </section>

        {/* Scrollable Exercise List for Selected Session */}
        <section className="space-y-3" aria-label={isEn ? 'Session exercises' : 'تمارين الجلسة'}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[1.15rem] font-semibold text-ink">
              {isEn ? 'Exercises in this session' : 'تمارين هذه الجلسة'}
            </h2>
            <span className="text-[0.9rem] text-muted tabular-nums">
              {formatDigits(displayedItems.length, numeralStyle)} {t('today.exercisesCount')}
            </span>
          </div>

          <ul className="space-y-2.5">
            {displayedItems.map((item, idx) => {
              const ex = item.exercise;
              const name = isEn ? ex.name_en : ex.name_ar;
              const spec = resolveExerciseAnimationSpec(ex);
              const holdSec =
                item.hold_sec > 0
                  ? item.hold_sec
                  : (item.duration_override_sec ?? ex.default_hold_sec);
              const doseText = item.duration_override_sec
                ? formatDurationSeconds(item.duration_override_sec, locale, numeralStyle)
                : `${formatDigits(item.sets, numeralStyle)}×${formatDigits(
                    item.reps,
                    numeralStyle,
                  )}`;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailIndex(idx);
                      setDetailOpen(true);
                    }}
                    data-testid={`today-exercise-row-${ex.code}`}
                    className="min-h-[48px] w-full flex items-center gap-3.5 rounded-lg border border-border bg-surface p-3 text-start hover:bg-surface-2 ui-transition"
                  >
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md bg-bg">
                      <MotionFigure spec={spec} phase="idle" className="h-full w-full border-0" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-semibold text-ink">{name}</p>
                      <p className="text-[0.875rem] text-muted tabular-nums">
                        {doseText} · {t('detail.holdLabel')}{' '}
                        {formatDurationSeconds(holdSec, locale, numeralStyle)}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Below the fold: Forgiving Streak & 7-day Weekly Strip */}
        <section
          className="rounded-lg border border-border bg-surface p-5 space-y-4"
          aria-label={t('progress.streakTitle')}
          data-testid="today-streak-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[0.9rem] text-muted">{t('progress.streakTitle')}</p>
                <p className="text-[1.25rem] font-bold text-ink tabular-nums">
                  {formatDigits(streak.currentStreak, numeralStyle)} {t('today.streakDays')}
                </p>
              </div>
            </div>

            <Badge variant={streak.streakFreezeAvailable ? 'primary' : 'neutral'}>
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span>
                {streak.streakFreezeAvailable
                  ? t('today.streakFreezeAvailable')
                  : isEn
                    ? 'Streak freeze used this week'
                    : 'تم استخدام حماية السلسلة هذا الأسبوع'}
              </span>
            </Badge>
          </div>

          <div className="space-y-2">
            <p className="text-[0.9rem] font-medium text-muted">{t('today.weekStripTitle')}</p>
            <div className="grid grid-cols-7 gap-1.5">
              {weeklyStrip.map((day) => {
                const dayName = isEn
                  ? DAY_NAMES_SHORT_EN[day.dayOfWeek]
                  : DAY_NAMES_SHORT_AR[day.dayOfWeek];

                const pillStyle =
                  day.status === 'done'
                    ? 'bg-success-soft text-success border-border'
                    : day.status === 'today_pending'
                      ? 'bg-primary-soft text-primary border-primary'
                      : day.status === 'rest'
                        ? 'bg-bg text-muted border-border'
                        : 'bg-surface-2 text-muted border-border';

                const statusText =
                  day.status === 'done'
                    ? isEn
                      ? 'Done'
                      : 'تم'
                    : day.status === 'rest'
                      ? t('today.restDay')
                      : day.status === 'today_pending'
                        ? isEn
                          ? 'Today'
                          : 'اليوم'
                        : isEn
                          ? 'Rested'
                          : 'فات';

                return (
                  <div
                    key={day.dateKey}
                    aria-label={`${dayName}: ${statusText}`}
                    className={[
                      'flex flex-col items-center justify-center gap-1 rounded-lg border py-2 px-1 text-center',
                      pillStyle,
                    ].join(' ')}
                  >
                    <span className="text-[0.875rem] font-medium">{dayName}</span>
                    {day.status === 'done' ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : day.status === 'today_pending' ? (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Helpful links: Phone Install Guide & WhatsApp Therapist */}
        <section className="flex flex-wrap gap-3">
          <Link
            to="/install"
            className="touch-target flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-[0.95rem] font-semibold text-ink hover:bg-surface-2 ui-transition"
          >
            <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t('settings.installGuideLink')}</span>
          </Link>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-[0.95rem] font-semibold text-primary hover:bg-surface-2 ui-transition"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>{t('safety.whatsappTherapist')}</span>
          </a>
        </section>
      </div>

      <ExerciseDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        items={displayedItems}
        currentIndex={detailIndex}
        onIndexChange={setDetailIndex}
        locale={locale}
        numeralStyle={numeralStyle}
      />

      {patientId ? (
        <SkipSessionSheet
          open={skipOpen}
          onOpenChange={setSkipOpen}
          patientId={patientId}
          patientName={patient?.name}
          whatsappNumber={patient?.whatsapp_number ?? DEMO_WHATSAPP_NUMBER}
          session={selectedSession}
          locale={locale}
          onSaved={() => void loadTodayData()}
        />
      ) : null}
    </PatientShell>
  );
}
