import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ExerciseDifficulty, SessionWithItems } from '@tamreenak/core';
import {
  PHASE_LABELS,
  formatClockTimer,
  formatDigits,
  formatDurationSeconds,
  sortPlanItemsByPhase,
} from '@tamreenak/core';
import { Badge, Button, Dialog, ExerciseMedia, Sheet, Slider } from '@tamreenak/ui';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { ExerciseSheetBody } from '@/features/patient/ExerciseSheetBody';
import { usePlayerStore } from '@/features/player/playerStore';
import { playTone, vibratePulse } from '@/features/player/speechAndHaptics';
import { patientRepository } from '@/repositories';

export function PlaySessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [searchParams] = useSearchParams();
  const phaseFilter = searchParams.get('phase');
  const includeAll = searchParams.get('all') === '1' || Boolean(phaseFilter);
  const shortFilter = searchParams.get('short') === '1';
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { preferences } = useSessionAuth();

  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';

  const {
    sessionState,
    startSession,
    tick,
    skipGetReady,
    skipRest,
    skipSideSwitch,
    addRestTime,
    togglePause,
    goNext,
    goPrev,
    openPainStopModal,
    closePainStopModal,
    choosePainStop,
    recordExerciseFeedback,
    resetPlayer,
  } = usePlayerStore();

  const [loading, setLoading] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [resumeCountdown, setResumeCountdown] = useState<number | null>(null);
  const [painDialogOpen, setPainDialogOpen] = useState(false);
  const [painSlider, setPainSlider] = useState(4);
  const [painTags, setPainTags] = useState<string[]>([]);
  const [painNote, setPainNote] = useState('');
  const [savingComplete, setSavingComplete] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    patientRepository
      .getActiveProgramBundle()
      .then((bundle) => {
        if (!active || !bundle) {
          setLoading(false);
          return;
        }
        const found: SessionWithItems | undefined =
          bundle.sessions.find((s) => s.id === sessionId) ?? bundle.sessions[0];
        if (!found) {
          setLoading(false);
          return;
        }
        const baseItems = includeAll
          ? sortPlanItemsByPhase(bundle.sessions.flatMap((s) => s.items))
          : found.items;
        const combinedShortIds = includeAll
          ? bundle.sessions.flatMap((s) => s.short_version_exercise_ids)
          : found.short_version_exercise_ids;
        const filteredItems = phaseFilter
          ? baseItems.filter((i) => i.phase === phaseFilter)
          : baseItems;
        startSession({
          session: {
            ...found,
            short_version_exercise_ids: combinedShortIds,
            items: filteredItems.length > 0 ? filteredItems : baseItems,
          },
          sessionLogId: crypto.randomUUID(),
          usedShortVersion: shortFilter,
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));

    return () => {
      active = false;
    };
  }, [includeAll, phaseFilter, sessionId, shortFilter, startSession]);

  useEffect(() => {
    if (
      !sessionState ||
      sessionState.phase === 'complete' ||
      sessionState.phase === 'safety_stop'
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      const events = tick(Date.now());
      for (const ev of events) {
        if (ev.type === 'rep_committed') {
          playTone(640, 90, preferences.sound_enabled);
          vibratePulse(30, preferences.vibration_enabled);
        } else if (ev.type === 'set_completed') {
          playTone(880, 140, preferences.sound_enabled);
        }
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [preferences.sound_enabled, preferences.vibration_enabled, sessionState, tick]);

  // Smooth 3-2-1 countdown when collapsing details drawer during active playback
  useEffect(() => {
    if (resumeCountdown === null) return;
    if (resumeCountdown <= 0) {
      setResumeCountdown(null);
      togglePause(false, Date.now());
      return;
    }
    const id = window.setTimeout(
      () => setResumeCountdown((c) => (c !== null ? c - 1 : null)),
      1000,
    );
    return () => window.clearTimeout(id);
  }, [resumeCountdown, togglePause]);

  if (loading || !sessionState) {
    return (
      <div className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
        <p className="text-muted">{t('common.loading')}</p>
      </div>
    );
  }

  const currentItem = sessionState.session.items[sessionState.progress.exerciseIndex];
  const nextItem = sessionState.session.items[sessionState.progress.exerciseIndex + 1] ?? null;

  const openDetailsDrawer = () => {
    setResumeCountdown(null);
    togglePause(true, Date.now());
    setDetailsOpen(true);
  };

  const closeDetailsDrawer = () => {
    setDetailsOpen(false);
    if (
      sessionState.phase === 'concentric' ||
      sessionState.phase === 'hold' ||
      sessionState.phase === 'eccentric'
    ) {
      setResumeCountdown(3);
    } else {
      togglePause(false, Date.now());
    }
  };

  const handleFeedback = async (difficulty: ExerciseDifficulty) => {
    if (!currentItem) return;
    recordExerciseFeedback(currentItem.exercise_id, difficulty);
    if (difficulty === 'painful') {
      togglePause(true, Date.now());
      setPainDialogOpen(true);
      return;
    }
    await patientRepository.saveExerciseLog({
      session_log_id: sessionState.sessionLogId,
      exercise_id: currentItem.exercise_id,
      phase: currentItem.phase,
      sets_prescribed: currentItem.sets,
      sets_done: sessionState.progress.setNumber,
      reps_prescribed: currentItem.reps,
      reps_done: sessionState.progress.repNumber,
      difficulty,
      pain_during: null,
      tags: [],
      note: '',
      stopped_early: false,
      stop_reason: null,
      skipped: false,
      skip_reason: null,
    });
  };

  const handleCompleteSession = async () => {
    if (savingComplete) return;
    setSavingComplete(true);
    await patientRepository.saveSessionLog({
      session_id: sessionState.session.id,
      started_at: sessionState.startedAt,
      completed_at: new Date().toISOString(),
      status: sessionState.redFlagTriggered ? 'partial' : 'completed',
      used_short_version: sessionState.usedShortVersion,
      pain_score: null,
      feeling: 'same',
      note: '',
    });
    resetPlayer();
    navigate('/', { replace: true });
  };

  if (sessionState.phase === 'complete' || sessionState.phase === 'safety_stop') {
    return (
      <div className="min-h-screen bg-bg text-ink flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center space-y-4">
          <h1 className="text-ink">
            {sessionState.phase === 'safety_stop'
              ? isEn
                ? 'Stopped for your safety'
                : 'تم الإيقاف حفاظاً على سلامتك'
              : isEn
                ? 'Session complete!'
                : 'أحسنت! اكتملت الجلسة'}
          </h1>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={savingComplete}
            onClick={() => void handleCompleteSession()}
            data-testid="complete-session-btn"
          >
            {savingComplete ? t('common.loading') : t('player.finish')}
          </Button>
        </div>
      </div>
    );
  }

  const remainingMs = Math.max(0, sessionState.phaseDurationMs - sessionState.phaseElapsedMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct =
    sessionState.phaseDurationMs > 0
      ? Math.min(
          100,
          Math.round((sessionState.phaseElapsedMs / sessionState.phaseDurationMs) * 100),
        )
      : 0;
  const ex = currentItem?.exercise;

  const tempoCueText =
    sessionState.phase === 'concentric'
      ? isEn
        ? 'Lift / Move smoothly'
        : 'ارفع وتحرّك ببطء'
      : sessionState.phase === 'hold'
        ? isEn
          ? 'Hold steady & breathe'
          : 'اثبت مع تنفس هادئ'
        : sessionState.phase === 'eccentric'
          ? isEn
            ? 'Lower with control'
            : 'انزل بتحكم وهدوء'
          : '';

  return (
    <div className="min-h-dvh bg-bg text-ink flex flex-col">
      {/* Minimal top chrome matching Reference Screenshot 4 */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border/60">
        <button
          type="button"
          onClick={() => {
            resetPlayer();
            navigate('/');
          }}
          aria-label={t('common.back')}
          className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F5F9] text-ink"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          {currentItem ? (
            <Badge variant="neutral">
              {isEn ? PHASE_LABELS[currentItem.phase].en : PHASE_LABELS[currentItem.phase].ar}
            </Badge>
          ) : null}
          <span className="text-[0.9rem] font-bold text-muted tabular-nums">
            {formatDigits(sessionState.progress.exerciseIndex + 1, numeralStyle)}/
            {formatDigits(sessionState.session.items.length, numeralStyle)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => openPainStopModal()}
          className="touch-target inline-flex items-center gap-1 rounded-full bg-danger-soft px-3 py-1.5 text-[0.78rem] font-bold text-danger"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>{isEn ? 'Stop / Pain' : 'ألم؟'}</span>
        </button>
      </header>

      {currentItem && ex ? (
        sessionState.phase === 'get_ready' ? (
          /* GET READY: Embeds full ExerciseSheet details while timer can pause on exploration */
          <main
            className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-4 py-4 space-y-5"
            data-testid="player-get-ready"
          >
            <div className="rounded-2xl bg-[#EDF4FF] border border-[#0B63F6]/20 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.8rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
                  {t('player.getReady')}
                </p>
                <h1 className="text-[1.25rem] font-extrabold text-ink">
                  {isEn ? ex.name_en : ex.name_ar}
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="text-[1.75rem] font-extrabold tabular-nums text-[#0B63F6]"
                  dir="ltr"
                >
                  {formatClockTimer(remainingSec, numeralStyle)}
                </span>
                <button
                  type="button"
                  onClick={() => skipGetReady()}
                  data-testid="skip-get-ready-btn"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--cta-start-from), var(--cta-start-to))',
                  }}
                  className="rounded-full px-4 py-2.5 text-[0.875rem] font-extrabold text-white shadow-sm"
                >
                  {t('player.startNow')}
                </button>
              </div>
            </div>

            <ExerciseSheetBody
              item={currentItem}
              locale={locale}
              numeralStyle={numeralStyle}
              onMediaInteraction={() => togglePause(true, Date.now())}
            />
          </main>
        ) : sessionState.phase === 'set_rest' ? (
          /* REST SCREEN: Countdown + Next Exercise Preview */
          <main
            className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-4 py-6 space-y-6"
            data-testid="player-rest"
          >
            <div className="text-center space-y-4 py-6">
              <p className="text-[0.95rem] font-extrabold uppercase tracking-wider text-[#0B63F6]">
                {t('player.rest')}
              </p>
              <p className="text-[3.5rem] font-extrabold tabular-nums text-ink" dir="ltr">
                {formatClockTimer(remainingSec, numeralStyle)}
              </p>
              <div className="flex justify-center gap-3">
                <Button variant="secondary" size="lg" onClick={() => addRestTime()}>
                  {t('player.add15s')}
                </Button>
                <Button variant="primary" size="lg" onClick={() => skipRest()}>
                  {t('player.skipRest')}
                </Button>
              </div>
            </div>

            {nextItem ? (
              <section className="rounded-2xl border border-border bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[0.8rem] font-extrabold uppercase text-[#0B63F6]">
                    {t('player.upNext')}
                  </span>
                  <span className="text-[0.8rem] font-bold text-muted tabular-nums">
                    {formatDigits(sessionState.progress.exerciseIndex + 2, numeralStyle)}/
                    {formatDigits(sessionState.session.items.length, numeralStyle)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openDetailsDrawer}
                  className="flex w-full items-center gap-3.5 text-start"
                >
                  <div className="h-[68px] w-[68px] shrink-0 rounded-xl bg-[#F3F5F8] p-1.5 flex items-center justify-center">
                    <ExerciseMedia
                      exercise={nextItem.exercise}
                      mode="poster"
                      paused
                      preferStaticAsset
                      locale={locale}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">
                      {isEn ? nextItem.exercise.name_en : nextItem.exercise.name_ar}
                    </p>
                    <p className="text-[0.85rem] text-muted tabular-nums">
                      {nextItem.time_based_sec
                        ? formatDurationSeconds(nextItem.time_based_sec, locale, numeralStyle)
                        : `${formatDigits(nextItem.sets, numeralStyle)} × ${formatDigits(nextItem.reps, numeralStyle)}`}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted rtl-mirror" aria-hidden="true" />
                </button>
              </section>
            ) : null}
          </main>
        ) : (
          /* ACTIVE PLAYBACK: Matches Reference Screenshot 4 + Persistent Bottom Peek Bar */
          <main
            className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-4 py-4 space-y-4"
            data-testid="player-active"
          >
            <div className="rounded-2xl bg-[#F4F6F9] p-5 flex items-center justify-center min-h-[250px] relative">
              <div className="w-full max-w-[260px] aspect-square flex items-center justify-center">
                <ExerciseMedia
                  exercise={ex}
                  mode="video"
                  paused={sessionState.paused}
                  locale={locale}
                  size="lg"
                />
              </div>

              {resumeCountdown !== null ? (
                <div className="absolute inset-0 rounded-2xl bg-bg/80 backdrop-blur-xs flex flex-col items-center justify-center gap-1">
                  <p className="text-[0.9rem] font-bold text-[#0B63F6]">
                    {t('player.resumingIn', { sec: resumeCountdown })}
                  </p>
                  <p className="text-[3rem] font-extrabold tabular-nums text-ink">
                    {resumeCountdown}
                  </p>
                </div>
              ) : null}
            </div>

            {sessionState.phase === 'side_switch' ? (
              <div className="rounded-xl bg-[#EDF4FF] p-3 text-center space-y-2">
                <p className="font-bold text-[#0B63F6]">{t('player.switchSide')}</p>
                <Button variant="primary" size="md" onClick={() => skipSideSwitch()}>
                  {t('player.next')}
                </Button>
              </div>
            ) : null}

            <div className="text-center space-y-1.5">
              <div className="flex items-center justify-center gap-2">
                <h1 className="text-[1.35rem] font-extrabold text-ink uppercase">
                  {isEn ? ex.name_en : ex.name_ar}
                </h1>
                <button
                  type="button"
                  onClick={openDetailsDrawer}
                  aria-label={t('player.detailsTrigger')}
                  data-testid="player-help-btn"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted hover:text-[#0B63F6]"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p
                className="text-[2.9rem] font-extrabold leading-none tabular-nums text-ink py-1"
                dir="ltr"
              >
                {formatClockTimer(remainingSec, numeralStyle)}
              </p>

              <p className="text-[0.875rem] font-semibold text-[#0B63F6]">
                {tempoCueText} ·{' '}
                {t('player.setOf', {
                  done: sessionState.progress.setNumber,
                  total: currentItem.sets,
                })}{' '}
                ·{' '}
                {t('player.repOf', {
                  done: sessionState.progress.repNumber,
                  total: currentItem.reps,
                })}
              </p>
            </div>

            {/* One-tap R5 feedback */}
            <div className="rounded-xl border border-border bg-surface p-2.5 space-y-1.5">
              <p className="text-[0.75rem] font-semibold text-muted">
                {t('player.feedbackPrompt')}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {(['easy', 'good', 'hard', 'painful'] as ExerciseDifficulty[]).map((diff) => {
                  const active = sessionState.feedbackSubmittedByExercise[ex.id] === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => void handleFeedback(diff)}
                      data-testid={`feedback-btn-${diff}`}
                      className={[
                        'rounded-lg py-2 text-[0.78rem] font-bold border transition-colors',
                        active
                          ? 'border-[#0B63F6] bg-[#EDF4FF] text-[#0B63F6]'
                          : diff === 'painful'
                            ? 'border-danger/30 bg-bg text-danger hover:bg-danger-soft'
                            : 'border-border bg-bg text-ink hover:bg-surface-2',
                      ].join(' ')}
                    >
                      {t(`player.difficulty.${diff}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transport controls matching Reference Screenshot 4 (progress-filled Pause pill) */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => goPrev()}
                aria-label={t('player.prev')}
                className="touch-target flex h-14 w-16 items-center justify-center rounded-2xl bg-[#F1F5F9] text-ink"
              >
                <ChevronLeft className="h-5 w-5 rtl-mirror" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => togglePause()}
                aria-label={sessionState.paused ? t('player.resume') : t('player.pause')}
                className="relative touch-target flex h-14 flex-1 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[#EEF2F7] font-extrabold text-ink"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 bg-[#0B63F6] transition-all"
                  style={{ width: `${Math.max(12, progressPct)}%` }}
                />
                <span className="relative z-10 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1 text-[0.95rem] font-extrabold text-ink shadow-xs">
                  {sessionState.paused ? (
                    <Play className="h-4 w-4 fill-current rtl-mirror" aria-hidden="true" />
                  ) : (
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                  <span>{sessionState.paused ? t('player.resume') : t('player.pause')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => goNext()}
                aria-label={t('player.next')}
                data-testid="player-next-btn"
                className="touch-target flex h-14 w-16 items-center justify-center rounded-2xl bg-[#F1F5F9] text-ink"
              >
                <ChevronRight className="h-5 w-5 rtl-mirror" aria-hidden="true" />
              </button>
            </div>

            {/* Persistent bottom peek bar: auto-pauses when opened + 3s resume countdown on close */}
            <button
              type="button"
              onClick={openDetailsDrawer}
              data-testid="player-peek-bar"
              className="flex w-full items-center justify-between rounded-2xl border border-border bg-[#F8FAFC] px-4 py-3 text-[0.875rem] font-bold text-[#0B63F6]"
            >
              <span>{t('player.detailsTrigger')}</span>
              {detailsOpen ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </main>
        )
      ) : null}

      {/* Expandable Active Player Details Sheet */}
      {currentItem ? (
        <Sheet
          open={detailsOpen}
          onOpenChange={(o) => (o ? openDetailsDrawer() : closeDetailsDrawer())}
          title={isEn ? currentItem.exercise.name_en : currentItem.exercise.name_ar}
          closeLabel={t('sheet.close')}
        >
          <div className="flex flex-col max-h-[82dvh]">
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              <ExerciseSheetBody item={currentItem} locale={locale} numeralStyle={numeralStyle} />
            </div>
            <div className="border-t border-border bg-bg px-4 py-3">
              <Button variant="primary" size="lg" fullWidth onClick={closeDetailsDrawer}>
                {t('sheet.close')}
              </Button>
            </div>
          </div>
        </Sheet>
      ) : null}

      {/* Calm Pain / Safety Stop Modal */}
      <Dialog
        open={sessionState.phase === 'pain_stop_modal'}
        onOpenChange={(o) => !o && closePainStopModal()}
        title={t('player.painStop')}
      >
        <div className="space-y-3">
          <Button
            variant="danger"
            fullWidth
            onClick={async () => {
              choosePainStop('pain_increased');
              await patientRepository.createRedFlag({
                session_log_id: sessionState.sessionLogId,
                type: 'pain_increased',
                details: currentItem?.exercise.name_en ?? 'Pain stop triggered',
              });
            }}
          >
            {isEn ? 'Pain increased sharply' : 'ازداد الألم بشكل واضح'}
          </Button>
          <Button
            variant="danger"
            fullWidth
            onClick={async () => {
              choosePainStop('numbness_tingling');
              await patientRepository.createRedFlag({
                session_log_id: sessionState.sessionLogId,
                type: 'numbness_tingling',
                details: currentItem?.exercise.name_en ?? 'Numbness/tingling reported',
              });
            }}
          >
            {isEn ? 'Numbness or tingling' : 'تنميل أو وخز'}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => choosePainStop('break')}>
            {isEn ? 'Just taking a short break' : 'أحتاج فقط استراحة قصيرة'}
          </Button>
        </div>
      </Dialog>

      {/* Conditional Pain Slider + Tags + Note for "Painful" Exercise Feedback */}
      <Dialog
        open={painDialogOpen}
        onOpenChange={(o) => !o && setPainDialogOpen(false)}
        title={isEn ? 'Pain level during exercise' : 'مستوى الألم أثناء التمرين'}
      >
        <div className="space-y-4">
          <Slider min={0} max={10} value={painSlider} onValueChange={setPainSlider} />
          <p className="text-center text-[1.15rem] font-extrabold tabular-nums">
            {formatDigits(painSlider, numeralStyle)} / {formatDigits(10, numeralStyle)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'sharp_pain', en: 'Sharp pain', ar: 'ألم حاد' },
                { id: 'tightness', en: 'Tight pull', ar: 'شد قوي' },
                { id: 'numbness', en: 'Tingling', ar: 'تنميل' },
              ] as const
            ).map((tag) => {
              const selected = painTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() =>
                    setPainTags((prev) =>
                      prev.includes(tag.id) ? prev.filter((x) => x !== tag.id) : [...prev, tag.id],
                    )
                  }
                  className={[
                    'rounded-full px-3 py-1 text-[0.8rem] font-semibold border',
                    selected
                      ? 'border-danger bg-danger-soft text-danger'
                      : 'border-border bg-surface',
                  ].join(' ')}
                >
                  {isEn ? tag.en : tag.ar}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={painNote}
            onChange={(e) => setPainNote(e.target.value)}
            placeholder={isEn ? 'Note for your doctor' : 'ملاحظة لطبيبك'}
            data-testid="pain-note-input"
            className="w-full rounded-md border border-border bg-bg px-3 py-2 text-[0.9rem]"
          />
          <Button
            variant="primary"
            fullWidth
            data-testid="pain-feedback-save-btn"
            onClick={async () => {
              if (!currentItem) return;
              await patientRepository.saveExerciseLog({
                session_log_id: sessionState.sessionLogId,
                exercise_id: currentItem.exercise_id,
                phase: currentItem.phase,
                sets_prescribed: currentItem.sets,
                sets_done: sessionState.progress.setNumber,
                reps_prescribed: currentItem.reps,
                reps_done: sessionState.progress.repNumber,
                difficulty: 'painful',
                pain_during: painSlider,
                tags: painTags,
                note: painNote,
                stopped_early: painSlider >= 7,
                stop_reason: painSlider >= 7 ? 'pain_reported' : null,
                skipped: false,
                skip_reason: null,
              });
              setPainNote('');
              setPainTags([]);
              setPainDialogOpen(false);
              togglePause(false, Date.now());
            }}
          >
            {t('common.save')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
