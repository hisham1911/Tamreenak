import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PATIENT_ID, DEMO_SESSION_IDS, EXERCISES_SEED } from '@/data/catalog/exercises.seed';
import { GLOBAL_STOP_WARNINGS } from '@/data/catalog/guidance.seed';
import i18n from '@/i18n';
import type { Exercise, ExerciseSide, SessionItem, SessionWithItems } from '@/types/domain';
import { PainStopModal } from '../PainStopModal';
import { ACTIVE_SNAPSHOT_STORAGE_KEY, loadStoredSnapshot, usePlayerStore } from '../playerStore';
import { SafetyStopScreen } from '../SafetyStopScreen';
import {
  ADD_REST_MS,
  DEFAULT_CONCENTRIC_MS,
  DEFAULT_ECCENTRIC_MS,
  GET_READY_MS,
  SIDE_SWITCH_MS,
  addRestTime,
  buildCompleteSessionInput,
  choosePainStopOption,
  closePainStopModal,
  createPlayerSession,
  deserializeSnapshot,
  estimateItemDurationSec,
  getItemTimingSpec,
  goNextExercise,
  goPrevExercise,
  manualTapRep,
  openPainStopModal,
  prepareResumedState,
  serializeSnapshot,
  setPlayerMode,
  skipGetReady,
  skipRest,
  tickPlayer,
  togglePause,
} from '../sessionEngine';
import {
  acquireWakeLock,
  playSoftTick,
  releaseWakeLock,
  speakHoldCount,
  triggerRepHaptic,
} from '../speechAndHaptics';

function findExercise(code: string): Exercise {
  const found = EXERCISES_SEED.find((ex) => ex.code === code);
  if (!found) {
    throw new Error(`Missing seed exercise: ${code}`);
  }
  return found;
}

function makeItem(
  exercise: Exercise,
  overrides: Partial<SessionItem> = {},
): SessionItem & { exercise: Exercise } {
  return {
    id: `item-${exercise.code}`,
    session_id: DEMO_SESSION_IDS.DAILY,
    exercise_id: exercise.id,
    order_index: 0,
    sets: exercise.default_sets,
    reps: exercise.default_reps,
    hold_sec: exercise.default_hold_sec,
    rest_sec: exercise.default_rest_sec,
    side: exercise.left_right ? 'alternate' : 'none',
    duration_override_sec: null,
    notes_ar: '',
    notes_en: '',
    ...overrides,
    exercise,
  };
}

function makeSession(
  items: Array<SessionItem & { exercise: Exercise }>,
  overrides: Partial<SessionWithItems> = {},
): SessionWithItems {
  return {
    id: DEMO_SESSION_IDS.DAILY,
    program_id: 'prog-1',
    name_ar: 'جلسة تجريبية',
    name_en: 'Test Session',
    habit_cue_ar: '',
    habit_cue_en: '',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['08:00'],
    target_minutes: 10,
    short_version_exercise_ids: items[0] ? [items[0].exercise_id] : [],
    order_index: 0,
    items,
    ...overrides,
  };
}

describe('sessionEngine', () => {
  beforeEach(() => {
    window.localStorage.clear();
    usePlayerStore.getState().resetPlayer();
  });

  afterEach(() => {
    cleanup();
  });

  it('starts with 5s GetReady and supports skipGetReady', () => {
    const g5 = findExercise('G5');
    const session = makeSession([makeItem(g5, { sets: 1, reps: 2 })]);

    const initial = createPlayerSession({ session, sessionLogId: 'log-1', nowMs: 1000 });
    expect(initial.phase).toBe('get_ready');
    expect(initial.phaseDurationMs).toBe(GET_READY_MS);

    // Partial tick stays in get_ready
    const mid = tickPlayer(initial, 3500);
    expect(mid.state.phase).toBe('get_ready');
    expect(mid.state.phaseElapsedMs).toBe(2500);

    // Full 5000ms transitions into concentric
    const doneGetReady = tickPlayer(mid.state, 6000);
    expect(doneGetReady.state.phase).toBe('concentric');
    expect(doneGetReady.state.phaseDurationMs).toBe(DEFAULT_CONCENTRIC_MS);

    // skipGetReady transitions immediately
    const skipped = skipGetReady(initial, 1200);
    expect(skipped.state.phase).toBe('concentric');
    expect(skipped.state.lastRepCommittedAtMs).toBe(1200);
  });

  it('enforces 3s hold rule default, 5s for G6 Chin Tuck, and 12s for S1 Stretch', () => {
    const g5Item = makeItem(findExercise('G5'));
    const g6Item = makeItem(findExercise('G6'));
    const s1Item = makeItem(findExercise('S1'));

    expect(getItemTimingSpec(g5Item).holdMs).toBe(3000);
    expect(getItemTimingSpec(g6Item).holdMs).toBe(5000);
    expect(getItemTimingSpec(s1Item).holdMs).toBe(12000);

    const session = makeSession([makeItem(findExercise('G6'), { sets: 1, reps: 1 })]);
    let state = createPlayerSession({ session, sessionLogId: 'log-g6', nowMs: 0 });
    state = skipGetReady(state, 0).state;

    // 2500ms concentric -> enters 5s hold
    const holdEnter = tickPlayer(state, DEFAULT_CONCENTRIC_MS);
    expect(holdEnter.state.phase).toBe('hold');
    expect(holdEnter.state.phaseDurationMs).toBe(5000);
    expect(holdEnter.events).toContainEqual({ type: 'hold_started', holdSec: 5 });

    // Tick second by second through 5s hold -> emits hold_tick events
    const tick1 = tickPlayer(holdEnter.state, DEFAULT_CONCENTRIC_MS + 1100);
    expect(tick1.events).toContainEqual({ type: 'hold_tick', remainingSec: 4, elapsedSec: 1 });

    // Complete remaining hold -> enters eccentric
    const eccEnter = tickPlayer(tick1.state, DEFAULT_CONCENTRIC_MS + 5000);
    expect(eccEnter.state.phase).toBe('eccentric');
    expect(eccEnter.state.phaseDurationMs).toBe(DEFAULT_ECCENTRIC_MS);

    // Complete eccentric -> finishes single rep/set -> complete
    const finished = tickPlayer(
      eccEnter.state,
      DEFAULT_CONCENTRIC_MS + 5000 + DEFAULT_ECCENTRIC_MS,
    );
    expect(finished.state.phase).toBe('complete');
  });

  it('enforces hard tempo ceiling on manualTapRep and rejects taps faster than minRepCycleMs', () => {
    const g5 = findExercise('G5');
    const item = makeItem(g5, { sets: 1, reps: 3, hold_sec: 3 });
    const minCycle = getItemTimingSpec(item).minRepCycleMs; // 2500 + 3000 + 2500 = 8000ms
    expect(minCycle).toBe(8000);

    const session = makeSession([item]);
    let state = createPlayerSession({ session, sessionLogId: 'log-manual', nowMs: 0 });
    state = skipGetReady(state, 1000).state;
    state = setPlayerMode(state, 'manual_tap', 1000).state;

    // Fast tap at +2000ms (elapsed 2000 < 8000) MUST be rejected
    const tooEarly = manualTapRep(state, 3000);
    expect(tooEarly.state.progress.repNumber).toBe(1);
    expect(tooEarly.events).toEqual([{ type: 'tap_rejected_tempo', waitRemainingMs: 6000 }]);

    // Tap at exactly +8000ms succeeds -> rep 2
    const rep1 = manualTapRep(tooEarly.state, 9000);
    expect(rep1.state.progress.repNumber).toBe(2);
    expect(rep1.state.lastRepCommittedAtMs).toBe(9000);
    expect(rep1.events.some((e) => e.type === 'rep_committed')).toBe(true);

    // Fast tap 3000ms later is rejected again
    const tooEarly2 = manualTapRep(rep1.state, 12000);
    expect(tooEarly2.state.progress.repNumber).toBe(2);
    expect(tooEarly2.events).toEqual([{ type: 'tap_rejected_tempo', waitRemainingMs: 5000 }]);

    // Tap after >= 8000ms commits rep 2 -> rep 3
    const rep2 = manualTapRep(tooEarly2.state, 17000);
    expect(rep2.state.progress.repNumber).toBe(3);
  });

  it('preserves minRepCycleMs tempo ceiling across togglePause and open/closePainStopModal', () => {
    const g5 = findExercise('G5');
    const item = makeItem(g5, { sets: 1, reps: 3, hold_sec: 3 }); // minRepCycleMs = 8000ms
    const session = makeSession([item]);

    let state = createPlayerSession({ session, sessionLogId: 'log-pause-tempo', nowMs: 0 });
    state = skipGetReady(state, 1000).state;
    state = setPlayerMode(state, 'manual_tap', 1000).state;

    // 1000ms of active time, then pause for 18000ms (> minRepCycleMs)
    state = togglePause(state, 2000).state;
    state = togglePause(state, 20000).state;

    // Immediate tap at 20500 (only 1500ms active time) MUST still be rejected
    const afterPauseTap = manualTapRep(state, 20500);
    expect(afterPauseTap.state.progress.repNumber).toBe(1);
    expect(afterPauseTap.events).toEqual([{ type: 'tap_rejected_tempo', waitRemainingMs: 6500 }]);

    // Open pain stop modal at 21000 (+500ms active -> 2000ms total), close at 35000 (14000ms paused)
    state = openPainStopModal(afterPauseTap.state, 21000).state;
    state = closePainStopModal(state, 35000).state;

    // Immediate tap at 35500 (2500ms total active time) MUST still be rejected
    const afterModalTap = manualTapRep(state, 35500);
    expect(afterModalTap.state.progress.repNumber).toBe(1);
    expect(afterModalTap.events).toEqual([{ type: 'tap_rejected_tempo', waitRemainingMs: 5500 }]);

    // After remaining 5500ms active time (at 41000ms -> 8000ms active total), tap commits rep 1
    const committed = manualTapRep(afterModalTap.state, 41000);
    expect(committed.state.progress.repNumber).toBe(2);
    expect(committed.events.some((e) => e.type === 'rep_committed')).toBe(true);
  });

  it('handles set_rest, +15s addRestTime, and skipRest cleanly', () => {
    const g5 = findExercise('G5');
    const session = makeSession([makeItem(g5, { sets: 2, reps: 1, hold_sec: 3, rest_sec: 30 })]);
    let state = createPlayerSession({ session, sessionLogId: 'log-rest', nowMs: 0 });
    state = skipGetReady(state, 0).state;

    // Complete 1 rep (8000ms) -> enters set_rest (30000ms)
    const restRes = tickPlayer(state, 8000);
    expect(restRes.state.phase).toBe('set_rest');
    expect(restRes.state.phaseDurationMs).toBe(30000);
    expect(restRes.state.progress.completedSetsByExercise[g5.id]).toBe(1);

    // +15s adds 15000ms
    const added = addRestTime(restRes.state, ADD_REST_MS).state;
    expect(added.phaseDurationMs).toBe(45000);
    expect(added.restDurationMs).toBe(45000);

    // Skip rest jumps immediately to set 2 concentric
    const skipped = skipRest(added, 12000).state;
    expect(skipped.phase).toBe('concentric');
    expect(skipped.progress.setNumber).toBe(2);
    expect(skipped.progress.repNumber).toBe(1);
  });

  it('handles left_right automatic side_switch vs side:left single-side vs M1 left_right:false', () => {
    // 1. M1 Lumbar Rotation: left_right is false -> NO side_switch
    const m1 = findExercise('M1');
    expect(m1.left_right).toBe(false);
    const m1Session = makeSession([makeItem(m1, { sets: 1, reps: 1, hold_sec: 3, side: 'none' })]);
    let m1State = createPlayerSession({ session: m1Session, sessionLogId: 'log-m1', nowMs: 0 });
    expect(m1State.progress.activeSide).toBeNull();
    m1State = skipGetReady(m1State, 0).state;
    m1State = tickPlayer(m1State, 8000).state;
    expect(m1State.phase).toBe('complete');

    // 2. G4 Bird Dog: left_right is true -> automatic side_switch within set
    const g4 = findExercise('G4');
    expect(g4.left_right).toBe(true);
    const g4Session = makeSession([
      makeItem(g4, { sets: 1, reps: 1, hold_sec: 3, side: 'alternate' }),
    ]);
    let g4State = createPlayerSession({ session: g4Session, sessionLogId: 'log-g4', nowMs: 0 });
    expect(g4State.progress.activeSide).toBe('right');
    expect(g4State.progress.sidePhase).toBe(1);

    g4State = skipGetReady(g4State, 0).state;
    const switchStep = tickPlayer(g4State, 8000);
    expect(switchStep.state.phase).toBe('side_switch');
    expect(switchStep.events).toContainEqual({ type: 'side_switch', nextSide: 'left' });

    // After SIDE_SWITCH_MS (3000ms), enters sidePhase 2 (left)
    const side2 = tickPlayer(switchStep.state, 8000 + SIDE_SWITCH_MS).state;
    expect(side2.phase).toBe('concentric');
    expect(side2.progress.sidePhase).toBe(2);
    expect(side2.progress.activeSide).toBe('left');

    // Complete side 2 rep -> complete
    const g4Done = tickPlayer(side2, 8000 + SIDE_SWITCH_MS + 8000).state;
    expect(g4Done.phase).toBe('complete');

    // 3. Explicit side: 'left' on a left_right exercise -> single side only, no side_switch
    const leftOnlyItem = makeItem(g4, {
      sets: 1,
      reps: 1,
      hold_sec: 3,
      side: 'left' as ExerciseSide,
    });
    const leftSession = makeSession([leftOnlyItem]);
    let leftState = createPlayerSession({
      session: leftSession,
      sessionLogId: 'log-left',
      nowMs: 0,
    });
    expect(leftState.progress.activeSide).toBe('left');
    leftState = skipGetReady(leftState, 0).state;
    leftState = tickPlayer(leftState, 8000).state;
    expect(leftState.phase).toBe('complete');
  });

  it('supports duration_override_sec as timed fallback and duration estimate', () => {
    const s1 = findExercise('S1');
    const overrideItem = makeItem(s1, {
      sets: 1,
      reps: 1,
      hold_sec: 0,
      duration_override_sec: 15,
    });
    expect(getItemTimingSpec(overrideItem).holdMs).toBe(15000);
    expect(estimateItemDurationSec(overrideItem)).toBe(15);
  });

  it('supports pause/resume and prev/next exercise navigation', () => {
    const m1 = findExercise('M1');
    const m2 = findExercise('M2');
    const session = makeSession([makeItem(m1), makeItem(m2)]);

    let state = createPlayerSession({ session, sessionLogId: 'log-nav', nowMs: 0 });
    state = skipGetReady(state, 1000).state;
    state = tickPlayer(state, 2000).state;
    expect(state.phaseElapsedMs).toBe(1000);

    // Pause freezes elapsed time
    state = togglePause(state, 2500).state;
    expect(state.paused).toBe(true);
    expect(state.phaseElapsedMs).toBe(1500);
    const frozen = tickPlayer(state, 9000).state;
    expect(frozen.phaseElapsedMs).toBe(1500);

    // Next / Prev exercise navigation
    state = goNextExercise(frozen, 9000).state;
    expect(state.progress.exerciseIndex).toBe(1);
    expect(state.phase).toBe('get_ready');

    state = goPrevExercise(state, 10000).state;
    expect(state.progress.exerciseIndex).toBe(0);
    expect(state.phase).toBe('get_ready');
  });

  it('serializes snapshot and resumes exact exercise, set, rep, side, and phase via playerStore', () => {
    const g4 = findExercise('G4');
    const g5 = findExercise('G5');
    const session = makeSession([
      makeItem(g5, { sets: 2, reps: 2, hold_sec: 3 }),
      makeItem(g4, { sets: 2, reps: 2, hold_sec: 3, side: 'alternate' }),
    ]);

    usePlayerStore.getState().startSession({
      session,
      sessionLogId: 'log-snap',
      nowMs: 1000,
    });
    usePlayerStore.getState().skipGetReady(1000);
    usePlayerStore.getState().tick(4000); // inside hold phase (concentric 2500 + 500ms into hold)

    const beforeReload = usePlayerStore.getState().sessionState;
    expect(beforeReload).not.toBeNull();
    expect(beforeReload?.phase).toBe('hold');

    const raw = window.localStorage.getItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = deserializeSnapshot(raw ?? '');
    expect(parsed).not.toBeNull();

    // Pure serialize/deserialize roundtrip
    if (beforeReload) {
      const roundtrip = deserializeSnapshot(JSON.stringify(serializeSnapshot(beforeReload)));
      expect(roundtrip?.state.progress).toEqual(beforeReload.progress);
      const prepared = prepareResumedState(roundtrip!, 99999);
      expect(prepared.phase).toBe('hold');
      expect(prepared.phaseElapsedMs).toBe(500);
    }

    // Simulate store reset & page reload resumeSession
    usePlayerStore.setState({ sessionState: null });
    const resumedOk = usePlayerStore.getState().resumeSession(session.id, 50000);
    expect(resumedOk).toBe(true);

    const restored = usePlayerStore.getState().sessionState;
    expect(restored?.phase).toBe('hold');
    expect(restored?.phaseElapsedMs).toBe(500);
    expect(restored?.progress.exerciseIndex).toBe(0);
    expect(restored?.progress.setNumber).toBe(1);
    expect(restored?.progress.repNumber).toBe(1);

    // snapshot helper returns null after clearSnapshot
    usePlayerStore.getState().clearSnapshot();
    expect(loadStoredSnapshot(session.id)).toBeNull();
  });

  it('logs red_flag for pain_increased / numbness_tingling and saves partial without red_flag for break', () => {
    const g5 = findExercise('G5');
    const session = makeSession([makeItem(g5, { sets: 2, reps: 2 })]);

    let state = createPlayerSession({ session, sessionLogId: 'log-pain', nowMs: 0 });
    state = skipGetReady(state, 0).state;
    state = openPainStopModal(state, 1000).state;
    expect(state.phase).toBe('pain_stop_modal');
    expect(state.paused).toBe(true);

    // Cancel resumes previous active phase
    const cancelled = closePainStopModal(state, 2000).state;
    expect(cancelled.phase).toBe('concentric');
    expect(cancelled.paused).toBe(false);

    // Pain increased -> safety_stop + redFlagTriggered + red_flag in CompleteSessionInput
    const modalAgain = openPainStopModal(cancelled, 3000).state;
    const painRes = choosePainStopOption(modalAgain, 'pain_increased', 3500);
    expect(painRes.state.phase).toBe('safety_stop');
    expect(painRes.state.redFlagTriggered).toBe('pain_increased');
    expect(painRes.events).toContainEqual({ type: 'safety_stop', reason: 'pain_increased' });

    const painInput = buildCompleteSessionInput(painRes.state, {
      patientId: DEMO_PATIENT_ID,
      status: 'partial',
      stoppedReason: 'pain_increased',
    });
    expect(painInput.session_log.status).toBe('partial');
    expect(painInput.red_flag?.type).toBe('pain_increased');

    // Numbness or tingling -> safety_stop + red_flag
    const numbRes = choosePainStopOption(modalAgain, 'numbness_tingling', 3500);
    expect(numbRes.state.phase).toBe('safety_stop');
    expect(numbRes.state.redFlagTriggered).toBe('numbness_tingling');

    // Break -> partial without red flag
    const breakRes = choosePainStopOption(modalAgain, 'break', 3500);
    expect(breakRes.state.redFlagTriggered).toBeNull();
    expect(breakRes.events).toContainEqual({ type: 'break_requested' });

    const breakInput = buildCompleteSessionInput(breakRes.state, {
      patientId: DEMO_PATIENT_ID,
      status: 'partial',
      stoppedReason: 'break',
    });
    expect(breakInput.session_log.status).toBe('partial');
    expect(breakInput.red_flag).toBeUndefined();
  });

  it('speechAndHaptics helpers never throw in unsupported or jsdom environments', async () => {
    expect(() => speakHoldCount(1, 'ar', { voiceEnabled: true, soundEnabled: true })).not.toThrow();
    expect(() =>
      speakHoldCount(2, 'en', { voiceEnabled: false, soundEnabled: true }),
    ).not.toThrow();
    expect(() => playSoftTick('rep_done', true)).not.toThrow();
    expect(() => triggerRepHaptic(true)).not.toThrow();
    const lock = await acquireWakeLock();
    expect(lock).toBeNull();
    await expect(releaseWakeLock(lock)).resolves.toBeUndefined();
  });

  it('renders PainStopModal and SafetyStopScreen with warnings and WhatsApp deep link', async () => {
    await i18n.changeLanguage('ar');
    const onSelect = vi.fn();
    const onCancel = vi.fn();

    render(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(PainStopModal, { open: true, onSelect, onCancel }),
      ),
    );

    fireEvent.click(screen.getByTestId('pain-stop-pain-increased'));
    expect(onSelect).toHaveBeenCalledWith('pain_increased');
    fireEvent.click(screen.getByTestId('pain-stop-break'));
    expect(onSelect).toHaveBeenCalledWith('break');

    cleanup();

    const onReturnHome = vi.fn();
    render(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(SafetyStopScreen, {
          reason: 'pain_increased',
          exerciseName: 'رفع الحوض',
          whatsappNumber: '+201000000000',
          patientName: 'أحمد المنصور',
          onReturnHome,
        }),
      ),
    );

    const waLink = screen.getByTestId('safety-whatsapp-link') as HTMLAnchorElement;
    expect(waLink.href).toContain('https://wa.me/201000000000?text=');
    for (const warning of GLOBAL_STOP_WARNINGS) {
      expect(screen.getByText(warning.ar)).toBeTruthy();
    }

    fireEvent.click(screen.getByTestId('safety-return-home'));
    expect(onReturnHome).toHaveBeenCalledTimes(1);
  });
});
