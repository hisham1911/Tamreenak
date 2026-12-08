import { CalendarPlus, Check, CheckCircle2, Flame, Minus, Shield, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PatientShell } from '@/components/layout/PatientShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { downloadSessionIcs } from '@/features/reminders/icsGenerator';
import { formatDateShort, formatDigits } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type { Locale, NumeralStyle, ProgramBundle, SessionLog } from '@/types/domain';
import { calculateStreak, getWeeklyGoalProgress, getWeeklyStrip } from './streak';

const DAY_NAMES_SHORT_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] as const;
const DAY_NAMES_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface PainPoint {
  id: string;
  score: number;
  dateLabel: string;
}

function PainTrendChart({
  points,
  locale,
  numeralStyle,
}: {
  points: PainPoint[];
  locale: Locale;
  numeralStyle: NumeralStyle;
}) {
  const isEn = locale === 'en';
  const width = 340;
  const height = 156;
  const padStart = 32;
  const padEnd = 16;
  const padTop = 14;
  const padBottom = 28;
  const plotW = width - padStart - padEnd;
  const plotH = height - padTop - padBottom;

  const yForScore = (score: number) =>
    padTop + plotH - (Math.max(0, Math.min(10, score)) / 10) * plotH;
  const xForIndex = (idx: number) => {
    if (points.length <= 1) return padStart + plotW / 2;
    return padStart + (idx / (points.length - 1)) * plotW;
  };

  const coords = points.map((p, idx) => ({
    ...p,
    x: xForIndex(idx),
    y: yForScore(p.score),
  }));

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-2" dir="ltr">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={
          isEn
            ? `Pain trend across last ${points.length} sessions`
            : `اتجاه مستوى الألم خلال آخر ${points.length} جلسات`
        }
        className="w-full h-auto"
      >
        {[0, 5, 10].map((tick) => {
          const y = yForScore(tick);
          return (
            <g key={tick}>
              <line
                x1={padStart}
                y1={y}
                x2={width - padEnd}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray={tick === 5 ? '3 3' : undefined}
              />
              <text
                x={padStart - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--muted)"
                fontSize="12"
                className="tabular-nums"
              >
                {formatDigits(tick, numeralStyle)}
              </text>
            </g>
          );
        })}

        {coords.length > 1 ? (
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        ) : null}

        {coords.map((pt, idx) => {
          const showLabel =
            idx === 0 || idx === coords.length - 1 || (coords.length <= 5 && idx % 1 === 0);
          return (
            <g key={pt.id}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="5"
                fill="var(--bg)"
                stroke="var(--accent)"
                strokeWidth="2.5"
              />
              {showLabel ? (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontSize="11"
                  className="tabular-nums"
                >
                  {pt.dateLabel}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ProgressPage() {
  const { t } = useTranslation();
  const { authSession, patient, preferences } = useSessionAuth();

  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';
  const patientId = authSession?.patient_id ?? patient?.id ?? null;

  const [bundle, setBundle] = useState<ProgramBundle | null>(null);
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProgress = useCallback(async () => {
    if (!patientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const repo = await getRepository();
      const [activeBundle, sessionLogs] = await Promise.all([
        repo.getActiveProgramBundle(patientId),
        repo.getSessionLogs(patientId, 90),
      ]);
      setBundle(activeBundle);
      setLogs(sessionLogs);
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const sessions = useMemo(() => bundle?.sessions ?? [], [bundle]);
  const streak = useMemo(() => calculateStreak(sessions, logs, new Date()), [logs, sessions]);
  const weeklyStrip = useMemo(() => getWeeklyStrip(sessions, logs, new Date()), [logs, sessions]);
  const weeklyGoal = useMemo(() => getWeeklyGoalProgress(logs, 3, new Date()), [logs]);

  const completedLogs = useMemo(() => logs.filter((l) => l.status === 'completed'), [logs]);

  const painPoints = useMemo<PainPoint[]>(() => {
    return logs
      .filter((l): l is SessionLog & { pain_score: number } => l.pain_score !== null)
      .slice(0, 12)
      .reverse()
      .map((log) => ({
        id: log.id,
        score: log.pain_score,
        dateLabel: formatDateShort(log.completed_at ?? log.started_at, locale, numeralStyle),
      }));
  }, [locale, logs, numeralStyle]);

  return (
    <PatientShell title={t('app.name')}>
      <div className="space-y-5" data-testid="progress-page">
        <section className="space-y-1">
          <h1 className="text-ink">{t('progress.title')}</h1>
          <p className="prose-limit text-[0.95rem] text-muted">
            {isEn
              ? 'Calm continuity matters more than perfection.'
              : 'الاستمرارية الهادئة أهم من المثالية.'}
          </p>
        </section>

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-36 w-full rounded-lg border border-border bg-surface" />
            <div className="h-36 w-full rounded-lg border border-border bg-surface" />
          </div>
        ) : (
          <>
            {/* Forgiving Streak Card */}
            <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Flame className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-[1.1rem] font-semibold text-ink">
                      {t('progress.streakTitle')}
                    </h2>
                    <p className="text-[1.35rem] font-bold text-ink tabular-nums">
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
                        : 'حماية السلسلة مستخدمة هذا الأسبوع'}
                  </span>
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[0.9rem] text-muted tabular-nums">
                <span>
                  {isEn ? 'Longest streak:' : 'أطول سلسلة:'}{' '}
                  <strong className="text-ink">
                    {formatDigits(streak.longestStreak, numeralStyle)} {t('today.streakDays')}
                  </strong>
                </span>
                <span>
                  {t('progress.completedSessions')}:{' '}
                  <strong className="text-ink">
                    {formatDigits(completedLogs.length, numeralStyle)}
                  </strong>
                </span>
              </div>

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

                  return (
                    <div
                      key={day.dateKey}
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
            </section>

            {/* Weekly Goal Card (3 sessions/week calm milestone) */}
            <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h2 className="text-[1.1rem] font-semibold text-ink">
                    {isEn ? 'Weekly Goal' : 'الهدف الأسبوعي'}
                  </h2>
                </div>
                <span className="text-[1rem] font-bold text-primary tabular-nums">
                  {formatDigits(weeklyGoal.completedCount, numeralStyle)} /{' '}
                  {formatDigits(weeklyGoal.goal, numeralStyle)}
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={weeklyGoal.goal}
                aria-valuenow={Math.min(weeklyGoal.completedCount, weeklyGoal.goal)}
                aria-label={isEn ? 'Weekly goal progress' : 'تقدم الهدف الأسبوعي'}
                className="h-3 w-full overflow-hidden rounded-full bg-surface-2 border border-border"
              >
                <div
                  className="h-full bg-primary ui-transition"
                  style={{ width: `${weeklyGoal.percent}%` }}
                />
              </div>

              <p className="prose-limit text-[0.95rem] text-muted">
                {isEn ? weeklyGoal.messageEn : weeklyGoal.messageAr}
              </p>
            </section>

            {/* Pain Trend Chart */}
            <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
              <h2 className="text-[1.1rem] font-semibold text-ink">
                {t('progress.painTrendTitle')}
              </h2>
              {painPoints.length > 0 ? (
                <PainTrendChart points={painPoints} locale={locale} numeralStyle={numeralStyle} />
              ) : (
                <EmptyState
                  title={t('progress.noLogsYet')}
                  description={
                    isEn
                      ? 'Your 0–10 pain ratings after sessions will appear here.'
                      : 'ستظهر تقييمات الألم (0–10) بعد الجلسات هنا لتسهيل المتابعة.'
                  }
                  action={
                    <Link to="/" className="inline-block">
                      <Button variant="primary" size="md">
                        {t('nav.today')}
                      </Button>
                    </Link>
                  }
                />
              )}
            </section>

            {/* .ics Calendar Download Buttons */}
            {sessions.length > 0 ? (
              <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
                <h2 className="text-[1.1rem] font-semibold text-ink">
                  {t('reminders.addToCalendar')}
                </h2>
                <p className="prose-limit text-[0.9rem] text-muted">
                  {isEn
                    ? 'Add your scheduled physiotherapy sessions to your phone calendar.'
                    : 'أضف مواعيد جلساتك إلى تقويم هاتفك لتذكير هادئ ومستقل.'}
                </p>
                <div className="flex flex-col gap-2.5">
                  {sessions.map((session) => (
                    <Button
                      key={session.id}
                      type="button"
                      variant="outline"
                      size="md"
                      fullWidth
                      onClick={() => downloadSessionIcs(session, locale)}
                      data-testid={`download-ics-${session.id}`}
                    >
                      <CalendarPlus className="h-5 w-5 text-primary" aria-hidden="true" />
                      <span>
                        {isEn ? session.name_en : session.name_ar} — {t('reminders.addToCalendar')}
                      </span>
                    </Button>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </PatientShell>
  );
}
