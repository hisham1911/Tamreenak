import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hand,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Slider } from '@/components/ui/Slider';
import { DEMO_PATIENT_ID, DEMO_WHATSAPP_NUMBER } from '@/data/catalog/exercises.seed';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { resolveExerciseAnimationSpec } from '@/features/motion-figure/poses';
import { formatDigits, formatDurationMinutes } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type {
  FeelingScore,
  Locale,
  NumeralStyle,
  Patient,
  SessionWithItems,
  UserPreferences,
} from '@/types/domain';
import { PainStopModal } from './PainStopModal';
import { loadStoredSnapshot, usePlayerStore } from './playerStore';
import { SafetyStopScreen } from './SafetyStopScreen';
import {
  buildCompleteSessionInput,
  getCurrentSessionItem,
  getGetReadyRemainingSec,
  getHoldRemainingSec,
  getItemTimingSpec,
  getMotionFigurePhase,
  getPhaseProgress,
  getRestRemainingSec,
} from './sessionEngine';
import {
  acquireWakeLock,
  cancelSpeech,
  playSoftTick,
  releaseWakeLock,
  speakHoldCount,
  triggerRepHaptic,
  type WakeLockSentinelLike,
} from './speechAndHaptics';
import type { PainStopChoice, PlayerEngineEvent } from './types';

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.round(Math.random() * 10000)}`;
}

export function SessionPlayerPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const useShort = searchParams.get('short') === '1';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const [tempoCooldownNotice, setTempoCooldownNotice] = useState(false);

  // Post-session inline check-in state
  const [painScore, setPainScore] = useState(2);
  const [feeling, setFeeling] = useState<FeelingScore>('same');
  const [checkInNote, setCheckInNote] = useState('');
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);

  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);

  const sessionState = usePlayerStore((s) => s.sessionState);
  const startSession = usePlayerStore((s) => s.startSession);
  const resumeSession = usePlayerStore((s) => s.resumeSession);
  const clearSnapshot = usePlayerStore((s) => s.clearSnapshot);
  const tick = usePlayerStore((s) => s.tick);
  const skipGetReady = usePlayerStore((s) => s.skipGetReady);
  const skipSideSwitch = usePlayerStore((s) => s.skipSideSwitch);
  const manualTapRep = usePlayerStore((s) => s.manualTapRep);
  const addRestTime = usePlayerStore((s) => s.addRestTime);
  const skipRest = usePlayerStore((s) => s.skipRest);
  const setMode = usePlayerStore((s) => s.setMode);
  const togglePause = usePlayerStore((s) => s.togglePause);
  const goPrevExercise = usePlayerStore((s) => s.goPrevExercise);
  const goNextExercise = usePlayerStore((s) => s.goNextExercise);
  const openPainStopModal = usePlayerStore((s) => s.openPainStopModal);
  const closePainStopModal = usePlayerStore((s) => s.closePainStopModal);
  const choosePainStopOption = usePlayerStore((s) => s.choosePainStopOption);
  const markCheckInSubmitted = usePlayerStore((s) => s.markCheckInSubmitted);

  const locale: Locale = prefs?.locale ?? (i18n.language === 'en' ? 'en' : 'ar');
  const numeralStyle: NumeralStyle = prefs?.numeral_style ?? 'western';
  const voiceEnabled = !soundMuted && (prefs?.voice_enabled ?? false);
  const soundEnabled = !soundMuted && (prefs?.sound_enabled ?? true);
  const vibrationEnabled = prefs?.vibration_enabled ?? true;

  const handleEngineEvents = useCallback(
    (events: PlayerEngineEvent[]) => {
      for (const ev of events) {
        switch (ev.type) {
          case 'hold_started':
            speakHoldCount(1, locale, { voiceEnabled, soundEnabled });
            break;
          case 'hold_tick': {
            const countNum = ev.elapsedSec + 1;
            speakHoldCount(countNum, locale, { voiceEnabled, soundEnabled });
            break;
          }
          case 'rep_committed':
            triggerRepHaptic(vibrationEnabled);
            playSoftTick('rep_done', soundEnabled);
            setTempoCooldownNotice(false);
            break;
          case 'side_switch':
          case 'set_completed':
            playSoftTick('phase', soundEnabled);
            break;
          case 'tap_rejected_tempo':
            setTempoCooldownNotice(true);
            if (cooldownTimerRef.current !== null) {
              window.clearTimeout(cooldownTimerRef.current);
            }
            cooldownTimerRef.current = window.setTimeout(() => {
              setTempoCooldownNotice(false);
            }, 2200);
            break;
          default:
            break;
        }
      }
    },
    [locale, soundEnabled, vibrationEnabled, voiceEnabled],
  );

  // Load session & patient data on mount
  useEffect(() => {
    let active = true;

    async function initPlayer() {
      try {
        setLoading(true);
        setLoadError(null);
        const repo = await getRepository();
        const [auth, userPrefs] = await Promise.all([
          repo.getCurrentAuthSession(),
          repo.getUserPreferences(),
        ]);
        if (!active) return;
        setPrefs(userPrefs);

        const patientId = auth?.patient_id ?? (repo.mode === 'local' ? DEMO_PATIENT_ID : null);
        if (!patientId) {
          setLoadError(t('common.error'));
          setLoading(false);
          return;
        }

        const [patientRecord, bundle] = await Promise.all([
          repo.getPatient(patientId),
          repo.getActiveProgramBundle(patientId),
        ]);
        if (!active) return;
        setPatient(patientRecord);

        if (!bundle || bundle.sessions.length === 0) {
          setLoadError(t('common.error'));
          setLoading(false);
          return;
        }

        const matchedSession: SessionWithItems | undefined =
          bundle.sessions.find((s) => s.id === sessionId) ??
          (sessionId === 'morning-routine' ? bundle.sessions[0] : undefined) ??
          bundle.sessions[0];

        if (!matchedSession) {
          setLoadError(t('common.error'));
          setLoading(false);
          return;
        }

        const stored = loadStoredSnapshot(matchedSession.id);
        if (stored && stored.state.usedShortVersion === useShort) {
          const resumed = resumeSession(matchedSession.id, Date.now());
          if (resumed) {
            setLoading(false);
            return;
          }
        }

        startSession({
          session: matchedSession,
          sessionLogId: generateLocalId(),
          usedShortVersion: useShort,
          nowMs: Date.now(),
        });
        setLoading(false);
      } catch {
        if (!active) return;
        setLoadError(t('common.error'));
        setLoading(false);
      }
    }

    void initPlayer();

    return () => {
      active = false;
    };
  }, [resumeSession, sessionId, startSession, t, useShort]);

  const isPlaybackActive =
    sessionState !== null &&
    !sessionState.paused &&
    sessionState.phase !== 'idle' &&
    sessionState.phase !== 'complete' &&
    sessionState.phase !== 'safety_stop' &&
    sessionState.phase !== 'pain_stop_modal';

  // Manage Screen Wake Lock during active playback
  useEffect(() => {
    if (isPlaybackActive) {
      void acquireWakeLock().then((sentinel) => {
        if (sentinel) {
          wakeLockRef.current = sentinel;
        }
      });
    } else {
      void releaseWakeLock(wakeLockRef.current);
      wakeLockRef.current = null;
    }

    return () => {
      void releaseWakeLock(wakeLockRef.current);
      wakeLockRef.current = null;
    };
  }, [isPlaybackActive]);

  // 60fps animation & engine tick loop
  useEffect(() => {
    if (!isPlaybackActive) {
      return;
    }

    let rafId = 0;
    let lastTickMs = 0;

    const frame = (ts: number) => {
      if (ts - lastTickMs >= 32) {
        lastTickMs = ts;
        const events = tick(Date.now());
        if (events.length > 0) {
          handleEngineEvents(events);
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [handleEngineEvents, isPlaybackActive, tick]);

  // Resume cleanly on visibilitychange / tab foregrounding
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const events = tick(Date.now());
        if (events.length > 0) {
          handleEngineEvents(events);
        }
        if (isPlaybackActive) {
          void acquireWakeLock().then((sentinel) => {
            if (sentinel) wakeLockRef.current = sentinel;
          });
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [handleEngineEvents, isPlaybackActive, tick]);

  // Cleanup speech & cooldown timers on unmount
  useEffect(() => {
    return () => {
      cancelSpeech();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const currentItem = useMemo(
    () => (sessionState ? getCurrentSessionItem(sessionState) : null),
    [sessionState],
  );

  const parsedSpec = useMemo(
    () => (currentItem ? resolveExerciseAnimationSpec(currentItem.exercise) : null),
    [currentItem],
  );

  const persistCompletion = useCallback(
    async (
      status: 'completed' | 'partial',
      options?: {
        pain?: number | null;
        scoreFeeling?: FeelingScore | null;
        note?: string;
        stoppedReason?: string | null;
      },
    ) => {
      if (!sessionState) return;
      if (savedLogId && status === 'completed') return;

      const targetPatientId = patient?.id ?? DEMO_PATIENT_ID;
      const input = buildCompleteSessionInput(sessionState, {
        patientId: targetPatientId,
        status,
        painScore: options?.pain ?? null,
        feeling: options?.scoreFeeling ?? null,
        note: options?.note ?? '',
        stoppedReason: options?.stoppedReason ?? null,
      });

      const repo = await getRepository();
      const saved = await repo.saveSessionCompletion(input);
      setSavedLogId(saved.id);
      clearSnapshot();
    },
    [clearSnapshot, patient?.id, savedLogId, sessionState],
  );

  const handlePainStopSelect = async (choice: PainStopChoice) => {
    const events = choosePainStopOption(choice, Date.now());
    const nextState = usePlayerStore.getState().sessionState;
    if (!nextState) return;

    if (choice === 'pain_increased' || choice === 'numbness_tingling') {
      try {
        const targetPatientId = patient?.id ?? DEMO_PATIENT_ID;
        const input = buildCompleteSessionInput(nextState, {
          patientId: targetPatientId,
          status: 'partial',
          stoppedReason: choice,
        });
        const repo = await getRepository();
        await repo.saveSessionCompletion(input);
      } finally {
        clearSnapshot();
        cancelSpeech();
      }
      return;
    }

    if (events.some((ev) => ev.type === 'break_requested')) {
      try {
        const targetPatientId = patient?.id ?? DEMO_PATIENT_ID;
        const input = buildCompleteSessionInput(nextState, {
          patientId: targetPatientId,
          status: 'partial',
          stoppedReason: 'break',
        });
        const repo = await getRepository();
        await repo.saveSessionCompletion(input);
      } finally {
        clearSnapshot();
        cancelSpeech();
        navigate('/');
      }
    }
  };

  const handleCompleteSubmit = async () => {
    if (savingCompletion) return;
    setSavingCompletion(true);
    try {
      await persistCompletion('completed', {
        pain: painScore,
        scoreFeeling: feeling,
        note: checkInNote.trim(),
      });
      markCheckInSubmitted(painScore, feeling);
      navigate('/?done=1');
    } finally {
      setSavingCompletion(false);
    }
  };

  const handleCompleteSkipCheckIn = async () => {
    if (savingCompletion) return;
    setSavingCompletion(true);
    try {
      await persistCompletion('completed', {
        pain: null,
        scoreFeeling: null,
        note: '',
      });
      navigate('/');
    } finally {
      setSavingCompletion(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg p-6 text-muted">
        {t('common.loading')}
      </div>
    );
  }

  if (loadError || !sessionState) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center bg-bg p-6">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" aria-hidden="true" />}
          title={loadError ?? t('common.error')}
          description={
            locale === 'ar'
              ? 'تعذّر تحميل بيانات الجلسة الحالية. يمكنك العودة إلى صفحة اليوم والمحاولة مجدداً.'
              : 'Could not load the current session. Return to Today and try again.'
          }
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              {t('safety.returnHome')}
            </Button>
          }
        />
      </div>
    );
  }

  // Safety stop screen after pain/numbness red flag
  if (sessionState.phase === 'safety_stop') {
    const exName = currentItem
      ? locale === 'ar'
        ? currentItem.exercise.name_ar
        : currentItem.exercise.name_en
      : undefined;

    return (
      <SafetyStopScreen
        reason={sessionState.redFlagTriggered}
        exerciseName={exName}
        whatsappNumber={patient?.whatsapp_number ?? DEMO_WHATSAPP_NUMBER}
        patientName={patient?.name}
        onReturnHome={() => {
          clearSnapshot();
          navigate('/');
        }}
      />
    );
  }

  // Session completion summary + embedded post-session check-in
  if (sessionState.phase === 'complete') {
    const elapsedMin = Math.max(
      1,
      Math.round((Date.now() - Date.parse(sessionState.startedAt)) / 60000),
    );
    const totalRepsDone = Object.values(sessionState.progress.completedRepsByExercise).reduce(
      (sum, val) => sum + val,
      0,
    );

    return (
      <div
        className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-between bg-bg px-5 py-6 text-ink"
        data-testid="player-complete-screen"
      >
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-success-soft p-5 space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg text-success">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-ink">{t('player.completeTitle')}</h1>
            <p className="text-[0.95rem] text-ink tabular-nums">
              {formatDurationMinutes(elapsedMin, locale, numeralStyle)}
              {' · '}
              {formatDigits(totalRepsDone, numeralStyle)} {locale === 'ar' ? 'تكراراً' : 'reps'}
            </p>
          </div>

          <section className="rounded-lg border border-border bg-surface p-5 space-y-5">
            <h2 className="text-[1.15rem] font-semibold text-ink">{t('checkIn.title')}</h2>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink">{t('checkIn.painQuestion')}</span>
                <span className="rounded-md bg-primary-soft px-3 py-1 font-bold text-primary tabular-nums">
                  {formatDigits(painScore, numeralStyle)} / {formatDigits(10, numeralStyle)}
                </span>
              </div>
              <Slider
                value={painScore}
                onValueChange={setPainScore}
                min={0}
                max={10}
                step={1}
                ariaLabel={t('checkIn.painQuestion')}
              />
              <div className="flex justify-between text-[0.875rem] text-muted">
                <span>{t('checkIn.painNone')}</span>
                <span>{t('checkIn.painSevere')}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-medium text-ink">{t('checkIn.feelingQuestion')}</p>
              <div className="grid grid-cols-3 gap-2">
                {(['easier', 'same', 'harder'] as const).map((option) => {
                  const selected = feeling === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setFeeling(option)}
                      aria-pressed={selected}
                      className={[
                        'touch-target rounded-lg border px-3 py-2.5 text-center font-medium ui-transition',
                        selected
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-border bg-bg text-ink hover:bg-surface-2',
                      ].join(' ')}
                    >
                      {t(`checkIn.${option}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="player-checkin-note" className="block text-[0.9rem] text-muted">
                {t('checkIn.notePlaceholder')}
              </label>
              <textarea
                id="player-checkin-note"
                rows={2}
                value={checkInNote}
                onChange={(e) => setCheckInNote(e.target.value)}
                placeholder={t('checkIn.notePlaceholder')}
                className="w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-ink focus:border-primary focus:outline-none"
              />
            </div>
          </section>
        </div>

        <div className="mt-6 space-y-3">
          <Button
            variant="accent"
            size="lg"
            fullWidth
            loading={savingCompletion}
            onClick={() => void handleCompleteSubmit()}
            data-testid="player-save-checkin"
          >
            {t('checkIn.saveDone')}
          </Button>
          <Button
            variant="ghost"
            size="md"
            fullWidth
            disabled={savingCompletion}
            onClick={() => void handleCompleteSkipCheckIn()}
          >
            {t('safety.returnHome')}
          </Button>
        </div>
      </div>
    );
  }

  if (!currentItem || !parsedSpec) {
    return null;
  }

  const exercise = currentItem.exercise;
  const exerciseName = locale === 'ar' ? exercise.name_ar : exercise.name_en;
  const firstStep =
    (locale === 'ar' ? exercise.steps_ar[0] : exercise.steps_en[0]) ??
    (locale === 'ar' ? exercise.name_ar : exercise.name_en);
  const itemNotes = locale === 'ar' ? currentItem.notes_ar : currentItem.notes_en;

  const { progress, phase, mode, paused } = sessionState;
  const totalExercises = sessionState.session.items.length;
  const phaseProgress = getPhaseProgress(sessionState);
  const holdRemainingSec = getHoldRemainingSec(sessionState);
  const restRemainingSec = getRestRemainingSec(sessionState);
  const getReadyRemainingSec = getGetReadyRemainingSec(sessionState);
  const timingSpec = getItemTimingSpec(currentItem);
  const totalHoldSec = Math.max(1, Math.round(timingSpec.holdMs / 1000));

  const sideBadgeLabel =
    progress.activeSide === 'left'
      ? t('player.leftSide')
      : progress.activeSide === 'right'
        ? t('player.rightSide')
        : null;

  const phaseInstructionCue = (() => {
    if (phase === 'get_ready') return firstStep;
    if (phase === 'concentric') return t('player.concentricLabel');
    if (phase === 'hold')
      return `${t('player.holdLabel')} (${formatDigits(totalHoldSec, numeralStyle)})`;
    if (phase === 'eccentric') return t('player.eccentricLabel');
    if (phase === 'side_switch') return t('player.sideSwitchTitle');
    if (phase === 'set_rest') return t('player.restLabel');
    return firstStep;
  })();

  const holdElapsedCount =
    phase === 'hold' && holdRemainingSec !== null
      ? Math.min(totalHoldSec, Math.max(1, totalHoldSec - holdRemainingSec + 1))
      : null;

  const isRepPhase = phase === 'concentric' || phase === 'hold' || phase === 'eccentric';
  const holdRingRadius = 26;
  const holdRingCircumference = 2 * Math.PI * holdRingRadius;
  const holdRingDashOffset = holdRingCircumference * (1 - phaseProgress);

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-between bg-bg px-4 py-4 text-ink"
      data-testid="session-player-page"
    >
      {/* Top segmented progress bar + exercise title */}
      <header className="space-y-3">
        <div
          className="flex items-center gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalExercises}
          aria-valuenow={progress.exerciseIndex + 1}
          aria-label={`${formatDigits(progress.exerciseIndex + 1, numeralStyle)} / ${formatDigits(totalExercises, numeralStyle)}`}
        >
          {sessionState.session.items.map((item, idx) => {
            const isCompleted = idx < progress.exerciseIndex;
            const isCurrent = idx === progress.exerciseIndex;
            return (
              <span
                key={item.id}
                className={[
                  'h-2 flex-1 rounded-full ui-transition',
                  isCompleted ? 'bg-primary' : isCurrent ? 'bg-accent' : 'bg-surface-2',
                ].join(' ')}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.875rem] font-medium text-muted tabular-nums">
                <span dir="ltr" className="inline-block whitespace-nowrap">
                  {formatDigits(progress.exerciseIndex + 1, numeralStyle)} /{' '}
                  {formatDigits(totalExercises, numeralStyle)}
                </span>
              </span>
              {sideBadgeLabel ? (
                <Badge variant="accent" data-testid="player-side-badge">
                  {sideBadgeLabel}
                </Badge>
              ) : null}
            </div>
            <h1 className="truncate text-[1.25rem] font-bold text-ink">{exerciseName}</h1>
          </div>

          <button
            type="button"
            onClick={() => setSoundMuted((m) => !m)}
            aria-label={soundMuted ? t('settings.sound') : t('settings.voice')}
            aria-pressed={!soundMuted}
            className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-surface-2 ui-transition"
          >
            {soundMuted ? (
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Center demonstration area (~50% viewport height) */}
      <main className="my-3 flex flex-1 flex-col justify-center gap-3">
        <div className="relative flex min-h-[38vh] max-h-[46vh] w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-surface p-3">
          <MotionFigure
            spec={parsedSpec}
            videoUrl={exercise.video_url}
            mirrored={progress.activeSide === 'left'}
            phase={getMotionFigurePhase(sessionState)}
            phaseProgress={phaseProgress}
            holdRemainingSec={holdRemainingSec}
            activeSide={progress.activeSide}
            className="h-full w-full max-h-[42vh]"
          />

          {/* Get Ready Overlay */}
          {phase === 'get_ready' ? (
            <div
              className="absolute inset-0 flex flex-col items-center justify-between bg-bg/92 p-4 text-center"
              data-testid="player-get-ready-overlay"
            >
              <div className="space-y-1">
                <p className="text-[0.95rem] font-semibold text-primary">{t('player.getReady')}</p>
                {sideBadgeLabel ? <Badge variant="accent">{sideBadgeLabel}</Badge> : null}
              </div>

              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-primary bg-primary-soft text-[2rem] font-bold text-primary tabular-nums"
                data-testid="player-get-ready-countdown"
              >
                {formatDigits(getReadyRemainingSec, numeralStyle)}
              </div>

              <div className="w-full space-y-3">
                <p className="prose-limit mx-auto text-[0.95rem] text-ink">{firstStep}</p>
                <Button
                  variant="accent"
                  size="md"
                  fullWidth
                  onClick={() => handleEngineEvents(skipGetReady(Date.now()))}
                  data-testid="player-skip-get-ready"
                >
                  {t('player.skipGetReady')}
                </Button>
              </div>
            </div>
          ) : null}

          {/* Side Switch Overlay */}
          {phase === 'side_switch' ? (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-bg/94 p-5 text-center"
              data-testid="player-side-switch-overlay"
            >
              <Badge variant="accent">{t('player.sideSwitchTitle')}</Badge>
              <p className="text-[1.25rem] font-bold text-ink">
                {progress.activeSide === 'right' ? t('player.leftSide') : t('player.rightSide')}
              </p>
              <Button
                variant="primary"
                size="md"
                onClick={() => handleEngineEvents(skipSideSwitch(Date.now()))}
                data-testid="player-skip-side-switch"
              >
                {t('player.resume')}
              </Button>
            </div>
          ) : null}

          {/* Set Rest Overlay */}
          {phase === 'set_rest' ? (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-bg/94 p-5 text-center"
              data-testid="player-rest-overlay"
            >
              <p className="text-[1rem] font-semibold text-primary">{t('player.restLabel')}</p>
              <div
                className="text-[2.5rem] font-bold text-ink tabular-nums"
                data-testid="player-rest-seconds"
              >
                {formatDigits(restRemainingSec, numeralStyle)}
                <span className="ms-1 text-[1.1rem] text-muted">{locale === 'ar' ? 'ث' : 's'}</span>
              </div>
              <div className="flex w-full max-w-xs items-center gap-3">
                <Button
                  variant="secondary"
                  size="md"
                  className="flex-1 tabular-nums"
                  onClick={() => addRestTime(15000)}
                  data-testid="player-add-rest-15"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t('player.add15s')}</span>
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  className="flex-1"
                  onClick={() => handleEngineEvents(skipRest(Date.now()))}
                  data-testid="player-skip-rest"
                >
                  <SkipForward className="h-4 w-4 rtl-mirror" aria-hidden="true" />
                  <span>{t('player.skipRest')}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Rep / Set Counter + Hold Ring + Concise Cue */}
        <div className="rounded-lg border border-border bg-surface px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5 tabular-nums">
              <div
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[1.4rem] font-bold text-ink"
                data-testid="player-rep-counter"
              >
                <span className="whitespace-nowrap">
                  {t('player.repOf')}{' '}
                  <span dir="ltr" className="inline-block whitespace-nowrap">
                    {formatDigits(progress.repNumber, numeralStyle)} /{' '}
                    {formatDigits(currentItem.reps, numeralStyle)}
                  </span>
                </span>
                <span className="text-muted" aria-hidden="true">
                  •
                </span>
                <span className="whitespace-nowrap text-[1.05rem] font-semibold text-muted">
                  {t('player.setOf')}{' '}
                  <span dir="ltr" className="inline-block whitespace-nowrap">
                    {formatDigits(progress.setNumber, numeralStyle)} /{' '}
                    {formatDigits(currentItem.sets, numeralStyle)}
                  </span>
                </span>
              </div>
              <p className="text-[0.95rem] font-medium text-primary">{phaseInstructionCue}</p>
              {isRepPhase ? <p className="text-[0.875rem] text-muted">{firstStep}</p> : null}
              {itemNotes ? <p className="text-[0.875rem] text-muted">{itemNotes}</p> : null}
            </div>

            {phase === 'hold' && holdElapsedCount !== null ? (
              <div
                className="relative flex h-16 w-16 shrink-0 items-center justify-center"
                data-testid="player-hold-ring"
              >
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r={holdRingRadius}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={holdRingRadius}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={holdRingCircumference}
                    strokeDashoffset={holdRingDashOffset}
                  />
                </svg>
                <span className="absolute text-[1.25rem] font-bold text-ink tabular-nums">
                  {formatDigits(holdElapsedCount, numeralStyle)}
                </span>
              </div>
            ) : null}
          </div>

          {/* Mode Toggle (Auto Tempo vs Manual Tap) & Manual Rep Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div
              className="inline-flex rounded-lg border border-border bg-bg p-1"
              role="group"
              aria-label={locale === 'ar' ? 'وضع العد' : 'Counting mode'}
            >
              <button
                type="button"
                onClick={() => setMode('auto_tempo', Date.now())}
                aria-pressed={mode === 'auto_tempo'}
                className={[
                  'min-h-[48px] rounded-md px-3 text-[0.9rem] font-medium ui-transition',
                  mode === 'auto_tempo'
                    ? 'bg-primary text-primary-ink'
                    : 'text-muted hover:text-ink',
                ].join(' ')}
                data-testid="player-mode-auto"
              >
                {locale === 'ar' ? 'تلقائي' : 'Auto'}
              </button>
              <button
                type="button"
                onClick={() => setMode('manual_tap', Date.now())}
                aria-pressed={mode === 'manual_tap'}
                className={[
                  'min-h-[48px] rounded-md px-3 text-[0.9rem] font-medium ui-transition',
                  mode === 'manual_tap'
                    ? 'bg-primary text-primary-ink'
                    : 'text-muted hover:text-ink',
                ].join(' ')}
                data-testid="player-mode-manual"
              >
                {locale === 'ar' ? 'يدوي' : 'Manual'}
              </button>
            </div>

            {mode === 'manual_tap' && isRepPhase ? (
              <Button
                variant="accent"
                size="md"
                onClick={() => handleEngineEvents(manualTapRep(Date.now()))}
                data-testid="player-manual-rep-btn"
              >
                <Hand className="h-4 w-4" aria-hidden="true" />
                <span>{t('player.manualRepBtn')}</span>
              </Button>
            ) : null}
          </div>

          {tempoCooldownNotice ? (
            <p
              className="rounded-md bg-warning-soft px-3 py-2 text-[0.875rem] font-medium text-ink"
              role="status"
              data-testid="player-tempo-notice"
            >
              {t('player.tempoNotice')}
            </p>
          ) : null}
        </div>
      </main>

      {/* Bottom one-hand thumb controls + always-visible Safety Stop button */}
      <footer className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="md"
            onClick={() => handleEngineEvents(goPrevExercise(Date.now()))}
            aria-label={locale === 'ar' ? 'التمرين السابق' : 'Previous exercise'}
            data-testid="player-prev-btn"
          >
            <ChevronLeft className="h-5 w-5 rtl-mirror" aria-hidden="true" />
          </Button>

          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            onClick={() => togglePause(Date.now())}
            data-testid="player-pause-resume-btn"
          >
            {paused ? (
              <>
                <Play className="h-5 w-5" aria-hidden="true" />
                <span>{t('player.resume')}</span>
              </>
            ) : (
              <>
                <Pause className="h-5 w-5" aria-hidden="true" />
                <span>{t('player.pause')}</span>
              </>
            )}
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => handleEngineEvents(goNextExercise(Date.now()))}
            aria-label={locale === 'ar' ? 'التمرين التالي' : 'Next exercise'}
            data-testid="player-next-btn"
          >
            <ChevronRight className="h-5 w-5 rtl-mirror" aria-hidden="true" />
          </Button>
        </div>

        <Button
          variant="outline"
          size="md"
          fullWidth
          className="border-danger/40 bg-danger-soft text-danger hover:bg-danger-soft"
          onClick={() => openPainStopModal(Date.now())}
          data-testid="player-stop-pain-btn"
        >
          <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t('player.stopPainBtn')}</span>
        </Button>
      </footer>

      <PainStopModal
        open={phase === 'pain_stop_modal'}
        onSelect={(choice) => void handlePainStopSelect(choice)}
        onCancel={() => closePainStopModal(Date.now())}
      />
    </div>
  );
}
