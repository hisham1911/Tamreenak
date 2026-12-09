import { ChevronRight, MessageSquare, Play, Sparkles } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ProgramBundle, SessionItemWithExercise, SessionLog } from '@tamreenak/core';
import {
  PHASE_LABELS,
  evaluatePlanWarnings,
  formatDigits,
  formatDoctorDisplayName,
  formatDurationMinutes,
  formatDurationSeconds,
  groupItemsByPhase,
  sortPlanItemsByPhase,
} from '@tamreenak/core';
import { Badge, EmptyState, ExerciseMedia } from '@tamreenak/ui';
import { PatientShell } from '@/components/PatientShell';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { ReminderBanner } from '@/features/reminders/ReminderBanner';
import { evaluateInAppReminders } from '@/features/reminders/reminderService';
import { patientRepository } from '@/repositories';

const LazyExerciseSheet = lazy(() =>
  import('./ExerciseSheet').then((m) => ({ default: m.ExerciseSheet })),
);

export function PlanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { doctor, latestDoctorNotes, preferences } = useSessionAuth();
  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';

  const [bundle, setBundle] = useState<ProgramBundle | null>(null);
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('all');
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [shortMode, setShortMode] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [planData, sessionLogs] = await Promise.all([
        patientRepository.getActiveProgramBundle(),
        patientRepository.getSessionLogs(30),
      ]);
      setBundle(planData);
      setLogs(sessionLogs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeSessions = useMemo(() => bundle?.sessions ?? [], [bundle?.sessions]);
  const selectedSession =
    selectedSessionId === 'all'
      ? null
      : (activeSessions.find((s) => s.id === selectedSessionId) ?? null);
  const primarySession = selectedSession ?? activeSessions[0] ?? null;

  const combinedShortIds = useMemo(() => {
    if (selectedSession) return selectedSession.short_version_exercise_ids;
    return activeSessions.flatMap((s) => s.short_version_exercise_ids);
  }, [activeSessions, selectedSession]);

  const hasShortOption = combinedShortIds.length > 0;
  const orderedItems = useMemo<SessionItemWithExercise[]>(() => {
    const items = selectedSession
      ? selectedSession.items
      : sortPlanItemsByPhase(activeSessions.flatMap((s) => s.items));
    if (!shortMode || combinedShortIds.length === 0) {
      return items;
    }
    const shortSet = new Set(combinedShortIds);
    const filtered = items.filter((it) => shortSet.has(it.exercise_id));
    return filtered.length > 0 ? filtered : items;
  }, [activeSessions, combinedShortIds, selectedSession, shortMode]);

  const groupedPhases = useMemo(() => groupItemsByPhase(orderedItems), [orderedItems]);
  const planSummary = useMemo(() => evaluatePlanWarnings(orderedItems), [orderedItems]);

  const reminderCandidate = useMemo(() => {
    if (!bundle) return null;
    return evaluateInAppReminders(
      bundle.sessions,
      logs,
      new Date(),
      preferences.quiet_hours_start,
      preferences.quiet_hours_end,
    );
  }, [bundle, logs, preferences.quiet_hours_end, preferences.quiet_hours_start]);

  const doctorSubtitle = formatDoctorDisplayName(doctor, locale);
  const latestReply = latestDoctorNotes[0] ?? null;

  return (
    <PatientShell
      title={t('app.name')}
      subtitle={`${t('plan.doctorPrefix')} ${doctorSubtitle}`}
      bottomSlot={
        primarySession && orderedItems.length > 0 ? (
          <button
            type="button"
            onClick={() =>
              navigate(
                `/play/${primarySession.id}?${selectedSessionId === 'all' ? 'all=1&' : ''}${shortMode ? 'short=1' : ''}`.replace(
                  /[?&]$/,
                  '',
                ),
              )
            }
            data-testid="start-session-btn"
            style={{
              background: 'linear-gradient(135deg, var(--cta-start-from), var(--cta-start-to))',
            }}
            className="touch-target flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[1.1rem] font-extrabold uppercase tracking-wide text-white shadow-lg transition-transform active:scale-[0.99]"
          >
            <Play className="h-5 w-5 fill-current rtl-mirror" aria-hidden="true" />
            <span>{t('plan.startSession')}</span>
          </button>
        ) : null
      }
    >
      {reminderCandidate ? (
        <ReminderBanner
          session={reminderCandidate.session}
          kind={reminderCandidate.kind}
          reminderTime={reminderCandidate.reminderTime}
          locale={locale}
          numeralStyle={numeralStyle}
          onStart={(id) => navigate(`/play/${id}`)}
        />
      ) : null}

      {latestReply ? (
        <aside
          data-testid="doctor-note-banner"
          className="rounded-xl border border-[#0B63F6]/20 bg-[#EDF4FF] px-4 py-3 space-y-1"
        >
          <div className="flex items-center gap-2 text-[0.875rem] font-bold text-[#0B63F6]">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>{t('plan.doctorReplyTitle')}</span>
          </div>
          <p className="text-[0.9rem] text-ink">{latestReply.body}</p>
        </aside>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <div className="h-24 rounded-xl bg-surface animate-pulse" />
          <div className="h-20 rounded-xl bg-surface animate-pulse" />
        </div>
      ) : !primarySession || orderedItems.length === 0 ? (
        <EmptyState title={t('app.name')} description={t('plan.noPlan')} />
      ) : (
        <div className="space-y-5" data-testid="plan-screen">
          <section className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p
                  className="text-[0.8rem] font-bold text-[#0B63F6]"
                  data-testid="doctor-banner-label"
                >
                  {doctorSubtitle}
                </p>
                <h1 className="text-[1.35rem] font-extrabold text-ink">
                  {selectedSession
                    ? isEn
                      ? selectedSession.name_en
                      : selectedSession.name_ar
                    : isEn
                      ? (bundle?.program.name_en ?? primarySession.name_en)
                      : (bundle?.program.name_ar ?? primarySession.name_ar)}
                </h1>
                <p className="text-[0.875rem] text-muted tabular-nums">
                  {t('plan.exercisesCount', { count: orderedItems.length })} ·{' '}
                  {formatDurationMinutes(planSummary.totalMinutes, locale, numeralStyle)}
                </p>
              </div>
              <Badge variant="primary">
                {formatDurationMinutes(planSummary.totalMinutes, locale, numeralStyle)}
              </Badge>
            </div>

            {activeSessions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedSessionId('all')}
                  className={[
                    'rounded-full px-3 py-1 text-[0.8rem] font-semibold border transition-colors',
                    selectedSessionId === 'all'
                      ? 'border-[#0B63F6] bg-[#0B63F6] text-white'
                      : 'border-border bg-bg text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  {isEn ? 'Full Day' : 'البرنامج الكامل'}
                </button>
                {activeSessions.map((sess) => (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => setSelectedSessionId(sess.id)}
                    className={[
                      'rounded-full px-3 py-1 text-[0.8rem] font-semibold border transition-colors',
                      selectedSessionId === sess.id
                        ? 'border-[#0B63F6] bg-[#0B63F6] text-white'
                        : 'border-border bg-bg text-ink hover:bg-surface-2',
                    ].join(' ')}
                  >
                    {isEn ? sess.name_en : sess.name_ar}
                  </button>
                ))}
              </div>
            ) : null}

            {hasShortOption ? (
              <button
                type="button"
                onClick={() => setShortMode((v) => !v)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.8rem] font-semibold border transition-colors',
                  shortMode
                    ? 'border-[#0B63F6] bg-[#0B63F6] text-white'
                    : 'border-border bg-bg text-ink hover:bg-surface-2',
                ].join(' ')}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('plan.shortVersion')}</span>
              </button>
            ) : null}
          </section>

          {groupedPhases.map(({ phase, items: phaseItems }) => {
            const phaseMinutes = planSummary.minutesByPhase[phase];
            return (
              <section key={phase} className="space-y-2.5" data-testid={`phase-section-${phase}`}>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[1.05rem] font-extrabold text-ink">
                      {isEn ? PHASE_LABELS[phase].en : PHASE_LABELS[phase].ar}
                    </h2>
                    <Badge variant="neutral">
                      {formatDurationMinutes(phaseMinutes, locale, numeralStyle)}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/play/${primarySession.id}?all=1&phase=${phase}`)}
                    data-testid={`start-phase-${phase}`}
                    className="text-[0.825rem] font-bold text-[#0B63F6] hover:underline"
                  >
                    {t('plan.startPhase')}
                  </button>
                </div>

                <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-bg">
                  {phaseItems.map((item) => {
                    const globalIdx = orderedItems.findIndex((x) => x.id === item.id);
                    const doseText =
                      item.time_based_sec !== null && item.time_based_sec > 0
                        ? formatDurationSeconds(item.time_based_sec, locale, numeralStyle)
                        : `${formatDigits(item.sets, numeralStyle)} × ${formatDigits(item.reps, numeralStyle)}`;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItemIndex(globalIdx)}
                        data-testid={`plan-exercise-row-${item.exercise.code}`}
                        className="flex w-full items-center gap-3.5 p-3 text-start hover:bg-[#F7F9FC] ui-transition"
                      >
                        <div className="h-[80px] w-[80px] shrink-0 overflow-hidden rounded-xl bg-[#F3F5F8] flex items-center justify-center p-1.5">
                          <ExerciseMedia
                            exercise={item.exercise}
                            mode="poster"
                            paused
                            preferStaticAsset
                            locale={locale}
                            size="sm"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-[1.05rem] font-bold text-ink">
                            {isEn ? item.exercise.name_en : item.exercise.name_ar}
                          </p>
                          <p className="text-[0.875rem] font-semibold text-muted tabular-nums">
                            {doseText}
                            {item.exercise.left_right
                              ? ` · ${isEn ? 'Both sides' : 'الجانبين'}`
                              : ''}
                          </p>
                        </div>
                        <ChevronRight
                          className="h-5 w-5 shrink-0 text-muted rtl-mirror"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selectedItemIndex !== null ? (
        <Suspense fallback={null}>
          <LazyExerciseSheet
            item={orderedItems[selectedItemIndex] ?? null}
            open={selectedItemIndex !== null}
            index={selectedItemIndex}
            total={orderedItems.length}
            locale={locale}
            numeralStyle={numeralStyle}
            onPrev={() => setSelectedItemIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
            onNext={() =>
              setSelectedItemIndex((i) => (i !== null && i < orderedItems.length - 1 ? i + 1 : i))
            }
            onClose={() => setSelectedItemIndex(null)}
          />
        </Suspense>
      ) : null}
    </PatientShell>
  );
}
