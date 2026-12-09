import type {
  Exercise,
  ExerciseDifficulty,
  FeelingScore,
  SessionItem,
  SessionItemWithExercise,
  SessionWithItems,
  SideMode,
} from '@tamreenak/core';
import type {
  EngineTransitionResult,
  ItemTimingSpec,
  PainStopChoice,
  PlayerEngineEvent,
  PlayerMode,
  PlayerPhase,
  PlayerSessionState,
  PlayerSnapshot,
  SideExecutionPlan,
} from './types';

export const GET_READY_MS = 5000;
export const DEFAULT_CONCENTRIC_MS = 2500;
export const DEFAULT_ECCENTRIC_MS = 2500;
export const DEFAULT_HOLD_SEC = 3;
export const DEFAULT_REST_SEC = 30;
export const ADD_REST_MS = 15000;
export const SIDE_SWITCH_MS = 3000;

export function filterSessionItems(
  session: SessionWithItems,
  usedShortVersion: boolean,
): SessionItemWithExercise[] {
  if (!usedShortVersion || session.short_version_exercise_ids.length === 0) {
    return session.items;
  }
  const shortSet = new Set(session.short_version_exercise_ids);
  const filtered = session.items.filter((item) => shortSet.has(item.exercise_id));
  return filtered.length > 0 ? filtered : session.items;
}

export function resolveSideExecution(sideMode: SideMode, leftRight: boolean): SideExecutionPlan {
  if (sideMode === 'left') {
    return { hasSideSwitch: false, firstSide: 'left', secondSide: null };
  }
  if (sideMode === 'right') {
    return { hasSideSwitch: false, firstSide: 'right', secondSide: null };
  }
  if (sideMode === 'both' || sideMode === 'alternate' || (sideMode === 'none' && leftRight)) {
    return { hasSideSwitch: true, firstSide: 'right', secondSide: 'left' };
  }
  return { hasSideSwitch: false, firstSide: null, secondSide: null };
}

export function getItemTimingSpec(item: SessionItem & { exercise: Exercise }): ItemTimingSpec {
  const concentricMs = Math.max(
    800,
    (item.tempo_up || item.exercise.default_tempo_up || 2.5) * 1000,
  );
  const eccentricMs = Math.max(
    800,
    (item.tempo_down || item.exercise.default_tempo_down || 2.5) * 1000,
  );

  let holdSec = DEFAULT_HOLD_SEC;
  if (item.time_based_sec !== null && item.time_based_sec > 0) {
    holdSec = item.time_based_sec;
  } else if (item.hold_sec > 0) {
    holdSec = item.hold_sec;
  } else if (item.tempo_hold > 0) {
    holdSec = item.tempo_hold;
  } else if (item.exercise.default_hold_sec > 0) {
    holdSec = item.exercise.default_hold_sec;
  }

  const holdMs = Math.max(1000, holdSec * 1000);
  const minRepCycleMs = concentricMs + holdMs + eccentricMs;
  const restMs = Math.max(5000, (item.rest_sec > 0 ? item.rest_sec : DEFAULT_REST_SEC) * 1000);

  return { concentricMs, holdMs, eccentricMs, minRepCycleMs, restMs };
}

export function createPlayerSession(params: {
  session: SessionWithItems;
  sessionLogId: string;
  usedShortVersion?: boolean;
  mode?: PlayerMode;
  nowMs?: number;
}): PlayerSessionState {
  const nowMs = params.nowMs ?? Date.now();
  const usedShortVersion = Boolean(params.usedShortVersion);
  const items = filterSessionItems(params.session, usedShortVersion);
  const first = items[0];
  const firstSidePlan = first
    ? resolveSideExecution(first.side_mode, first.exercise.left_right)
    : { hasSideSwitch: false, firstSide: null, secondSide: null };
  const timing = first ? getItemTimingSpec(first) : null;

  return {
    sessionLogId: params.sessionLogId,
    session: { ...params.session, items },
    usedShortVersion,
    mode: params.mode ?? 'auto_tempo',
    phase: first ? 'get_ready' : 'complete',
    previousActivePhase: null,
    paused: false,
    startedAt: new Date(nowMs).toISOString(),
    phaseStartedAtMs: nowMs,
    phaseElapsedMs: 0,
    phaseDurationMs: first ? GET_READY_MS : 0,
    restDurationMs: timing?.restMs ?? DEFAULT_REST_SEC * 1000,
    lastRepCommittedAtMs: nowMs,
    progress: {
      exerciseIndex: 0,
      setNumber: 1,
      repNumber: 1,
      activeSide: firstSidePlan.firstSide,
      sidePhase: 1,
      completedSetsByExercise: {},
      completedRepsByExercise: {},
    },
    redFlagTriggered: null,
    feedbackSubmittedByExercise: {},
    checkInDone: false,
    checkInPainScore: null,
    checkInFeeling: null,
    skipReason: null,
  };
}

function enterPhase(
  state: PlayerSessionState,
  phase: PlayerPhase,
  durationMs: number,
  nowMs: number,
): PlayerSessionState {
  return {
    ...state,
    phase,
    phaseStartedAtMs: nowMs,
    phaseElapsedMs: 0,
    phaseDurationMs: durationMs,
  };
}

export function skipGetReady(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  if (state.phase !== 'get_ready') return { state, events: [] };
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item)
    return {
      state: enterPhase(state, 'complete', 0, nowMs),
      events: [{ type: 'session_completed' }],
    };
  const timing = getItemTimingSpec(item);
  return { state: enterPhase(state, 'concentric', timing.concentricMs, nowMs), events: [] };
}

export function skipSideSwitch(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  if (state.phase !== 'side_switch') return { state, events: [] };
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item) return { state, events: [] };
  const timing = getItemTimingSpec(item);
  return { state: enterPhase(state, 'concentric', timing.concentricMs, nowMs), events: [] };
}

export function addRestTime(
  state: PlayerSessionState,
  deltaMs = ADD_REST_MS,
): EngineTransitionResult {
  if (state.phase !== 'set_rest') return { state, events: [] };
  return {
    state: {
      ...state,
      phaseDurationMs: state.phaseDurationMs + deltaMs,
      restDurationMs: state.restDurationMs + deltaMs,
    },
    events: [],
  };
}

export function skipRest(state: PlayerSessionState, nowMs = Date.now()): EngineTransitionResult {
  if (state.phase !== 'set_rest') return { state, events: [] };
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item)
    return {
      state: enterPhase(state, 'complete', 0, nowMs),
      events: [{ type: 'session_completed' }],
    };
  const timing = getItemTimingSpec(item);
  return { state: enterPhase(state, 'concentric', timing.concentricMs, nowMs), events: [] };
}

export function togglePause(
  state: PlayerSessionState,
  paused?: boolean,
  nowMs = Date.now(),
): EngineTransitionResult {
  const nextPaused = paused ?? !state.paused;
  if (nextPaused === state.paused) return { state, events: [] };
  return {
    state: {
      ...state,
      paused: nextPaused,
      phaseStartedAtMs: nowMs - state.phaseElapsedMs,
    },
    events: [],
  };
}

export function setPlayerMode(
  state: PlayerSessionState,
  mode: PlayerMode,
  _nowMs = Date.now(),
): EngineTransitionResult {
  return { state: { ...state, mode }, events: [] };
}

function advanceAfterRep(
  state: PlayerSessionState,
  nowMs: number,
  events: PlayerEngineEvent[],
): PlayerSessionState {
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item) {
    events.push({ type: 'session_completed' });
    return enterPhase(state, 'complete', 0, nowMs);
  }

  const timing = getItemTimingSpec(item);
  const sidePlan = resolveSideExecution(item.side_mode, item.exercise.left_right);
  const exId = item.exercise_id;

  const updatedReps = {
    ...state.progress.completedRepsByExercise,
    [exId]: (state.progress.completedRepsByExercise[exId] ?? 0) + 1,
  };
  events.push({
    type: 'rep_committed',
    exerciseId: exId,
    repNumber: state.progress.repNumber,
    setNumber: state.progress.setNumber,
  });

  if (sidePlan.hasSideSwitch && state.progress.sidePhase === 1) {
    events.push({ type: 'side_switch', nextSide: sidePlan.secondSide });
    const nextState: PlayerSessionState = {
      ...state,
      lastRepCommittedAtMs: nowMs,
      progress: {
        ...state.progress,
        sidePhase: 2,
        activeSide: sidePlan.secondSide,
        completedRepsByExercise: updatedReps,
      },
    };
    return enterPhase(nextState, 'side_switch', SIDE_SWITCH_MS, nowMs);
  }

  if (state.progress.repNumber < item.reps) {
    const nextState: PlayerSessionState = {
      ...state,
      lastRepCommittedAtMs: nowMs,
      progress: {
        ...state.progress,
        repNumber: state.progress.repNumber + 1,
        sidePhase: 1,
        activeSide: sidePlan.firstSide,
        completedRepsByExercise: updatedReps,
      },
    };
    return enterPhase(nextState, 'concentric', timing.concentricMs, nowMs);
  }

  // Set complete
  events.push({ type: 'set_completed', exerciseId: exId, setNumber: state.progress.setNumber });
  const updatedSets = {
    ...state.progress.completedSetsByExercise,
    [exId]: state.progress.setNumber,
  };

  if (state.progress.setNumber < item.sets) {
    const nextState: PlayerSessionState = {
      ...state,
      lastRepCommittedAtMs: nowMs,
      restDurationMs: timing.restMs,
      progress: {
        ...state.progress,
        setNumber: state.progress.setNumber + 1,
        repNumber: 1,
        sidePhase: 1,
        activeSide: sidePlan.firstSide,
        completedSetsByExercise: updatedSets,
        completedRepsByExercise: updatedReps,
      },
    };
    return enterPhase(nextState, 'set_rest', timing.restMs, nowMs);
  }

  // Exercise complete -> move to next exercise (with rest between exercises) or finish
  const nextIndex = state.progress.exerciseIndex + 1;
  const nextItem = state.session.items[nextIndex];
  if (!nextItem) {
    events.push({ type: 'session_completed' });
    return enterPhase(
      {
        ...state,
        lastRepCommittedAtMs: nowMs,
        progress: {
          ...state.progress,
          completedSetsByExercise: updatedSets,
          completedRepsByExercise: updatedReps,
        },
      },
      'complete',
      0,
      nowMs,
    );
  }

  const nextSidePlan = resolveSideExecution(nextItem.side_mode, nextItem.exercise.left_right);
  const nextTiming = getItemTimingSpec(nextItem);
  events.push({ type: 'exercise_changed', exerciseIndex: nextIndex });
  const nextState: PlayerSessionState = {
    ...state,
    lastRepCommittedAtMs: nowMs,
    restDurationMs: nextTiming.restMs,
    progress: {
      ...state.progress,
      exerciseIndex: nextIndex,
      setNumber: 1,
      repNumber: 1,
      sidePhase: 1,
      activeSide: nextSidePlan.firstSide,
      completedSetsByExercise: updatedSets,
      completedRepsByExercise: updatedReps,
    },
  };
  return enterPhase(nextState, 'set_rest', timing.restMs, nowMs);
}

export function tickPlayer(state: PlayerSessionState, nowMs = Date.now()): EngineTransitionResult {
  if (
    state.paused ||
    state.phase === 'idle' ||
    state.phase === 'complete' ||
    state.phase === 'pain_stop_modal' ||
    state.phase === 'safety_stop'
  ) {
    return { state, events: [] };
  }

  const elapsed = Math.max(0, nowMs - state.phaseStartedAtMs);
  if (elapsed < state.phaseDurationMs) {
    if (state.phase === 'hold') {
      const prevSec = Math.floor(state.phaseElapsedMs / 1000);
      const currSec = Math.floor(elapsed / 1000);
      if (currSec > prevSec) {
        const remainingSec = Math.max(0, Math.ceil((state.phaseDurationMs - elapsed) / 1000));
        return {
          state: { ...state, phaseElapsedMs: elapsed },
          events: [{ type: 'hold_tick', remainingSec, elapsedSec: currSec }],
        };
      }
    }
    return { state: { ...state, phaseElapsedMs: elapsed }, events: [] };
  }

  const events: PlayerEngineEvent[] = [];
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item) {
    events.push({ type: 'session_completed' });
    return { state: enterPhase(state, 'complete', 0, nowMs), events };
  }
  const timing = getItemTimingSpec(item);

  if (state.phase === 'get_ready' || state.phase === 'side_switch' || state.phase === 'set_rest') {
    return { state: enterPhase(state, 'concentric', timing.concentricMs, nowMs), events };
  }

  if (state.phase === 'concentric') {
    const holdSec = Math.round(timing.holdMs / 1000);
    events.push({ type: 'hold_started', holdSec });
    return { state: enterPhase(state, 'hold', timing.holdMs, nowMs), events };
  }

  if (state.phase === 'hold') {
    return { state: enterPhase(state, 'eccentric', timing.eccentricMs, nowMs), events };
  }

  if (state.phase === 'eccentric') {
    if (state.mode === 'manual_tap') {
      return { state: { ...state, phaseElapsedMs: state.phaseDurationMs }, events };
    }
    const nextState = advanceAfterRep(state, nowMs, events);
    return { state: nextState, events };
  }

  return { state, events };
}

export function manualTapRep(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  if (
    state.phase === 'pain_stop_modal' ||
    state.phase === 'safety_stop' ||
    state.phase === 'complete'
  ) {
    return { state, events: [] };
  }
  const item = state.session.items[state.progress.exerciseIndex];
  if (!item) return { state, events: [] };
  const timing = getItemTimingSpec(item);
  const sinceLast = nowMs - state.lastRepCommittedAtMs;
  if (sinceLast < timing.minRepCycleMs * 0.4 && state.progress.repNumber > 1) {
    return {
      state,
      events: [
        { type: 'tap_rejected_tempo', waitRemainingMs: timing.minRepCycleMs * 0.4 - sinceLast },
      ],
    };
  }
  const events: PlayerEngineEvent[] = [];
  const nextState = advanceAfterRep(state, nowMs, events);
  return { state: nextState, events };
}

export function goNextExercise(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  const nextIndex = state.progress.exerciseIndex + 1;
  const nextItem = state.session.items[nextIndex];
  if (!nextItem) {
    return {
      state: enterPhase(state, 'complete', 0, nowMs),
      events: [{ type: 'session_completed' }],
    };
  }
  const nextSidePlan = resolveSideExecution(nextItem.side_mode, nextItem.exercise.left_right);
  const nextTiming = getItemTimingSpec(nextItem);
  const nextState: PlayerSessionState = {
    ...state,
    paused: false,
    lastRepCommittedAtMs: nowMs,
    restDurationMs: nextTiming.restMs,
    progress: {
      ...state.progress,
      exerciseIndex: nextIndex,
      setNumber: 1,
      repNumber: 1,
      sidePhase: 1,
      activeSide: nextSidePlan.firstSide,
    },
  };
  return {
    state: enterPhase(nextState, 'concentric', nextTiming.concentricMs, nowMs),
    events: [{ type: 'exercise_changed', exerciseIndex: nextIndex }],
  };
}

export function goPrevExercise(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  const prevIndex = Math.max(0, state.progress.exerciseIndex - 1);
  const prevItem = state.session.items[prevIndex];
  if (!prevItem) return { state, events: [] };
  const prevSidePlan = resolveSideExecution(prevItem.side_mode, prevItem.exercise.left_right);
  const prevTiming = getItemTimingSpec(prevItem);
  const nextState: PlayerSessionState = {
    ...state,
    paused: false,
    lastRepCommittedAtMs: nowMs,
    restDurationMs: prevTiming.restMs,
    progress: {
      ...state.progress,
      exerciseIndex: prevIndex,
      setNumber: 1,
      repNumber: 1,
      sidePhase: 1,
      activeSide: prevSidePlan.firstSide,
    },
  };
  return {
    state: enterPhase(nextState, 'concentric', prevTiming.concentricMs, nowMs),
    events: [{ type: 'exercise_changed', exerciseIndex: prevIndex }],
  };
}

export function openPainStopModal(state: PlayerSessionState): EngineTransitionResult {
  if (state.phase === 'pain_stop_modal' || state.phase === 'safety_stop') {
    return { state, events: [] };
  }
  return {
    state: {
      ...state,
      previousActivePhase: state.phase,
      phase: 'pain_stop_modal',
      paused: true,
    },
    events: [],
  };
}

export function closePainStopModal(
  state: PlayerSessionState,
  nowMs = Date.now(),
): EngineTransitionResult {
  if (state.phase !== 'pain_stop_modal') return { state, events: [] };
  const restore = state.previousActivePhase ?? 'concentric';
  return {
    state: {
      ...state,
      phase: restore,
      previousActivePhase: null,
      paused: false,
      phaseStartedAtMs: nowMs - state.phaseElapsedMs,
    },
    events: [],
  };
}

export function choosePainStopOption(
  state: PlayerSessionState,
  choice: PainStopChoice,
  nowMs = Date.now(),
): EngineTransitionResult {
  if (choice === 'break') {
    const restore = state.previousActivePhase ?? 'concentric';
    return {
      state: {
        ...state,
        phase: restore,
        previousActivePhase: null,
        paused: true,
        phaseStartedAtMs: nowMs - state.phaseElapsedMs,
      },
      events: [{ type: 'break_requested' }],
    };
  }
  return {
    state: {
      ...state,
      phase: 'safety_stop',
      paused: true,
      redFlagTriggered: choice,
    },
    events: [{ type: 'safety_stop', reason: choice }],
  };
}

export function markExerciseFeedback(
  state: PlayerSessionState,
  exerciseId: string,
  difficulty: ExerciseDifficulty,
): PlayerSessionState {
  return {
    ...state,
    feedbackSubmittedByExercise: {
      ...state.feedbackSubmittedByExercise,
      [exerciseId]: difficulty,
    },
  };
}

export function serializeSnapshot(
  state: PlayerSessionState,
  savedAt = new Date().toISOString(),
): PlayerSnapshot {
  return { version: 2, savedAt, state };
}

export function deserializeSnapshot(raw: string): PlayerSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as PlayerSnapshot;
    if (!parsed || parsed.version !== 2 || !parsed.state?.session?.items) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function prepareResumedState(
  snapshot: PlayerSnapshot,
  nowMs = Date.now(),
): PlayerSessionState {
  return {
    ...snapshot.state,
    paused: true,
    phaseStartedAtMs: nowMs - snapshot.state.phaseElapsedMs,
  };
}

export type CompletePayloadMeta = {
  pain_score: number | null;
  feeling: FeelingScore | null;
};
