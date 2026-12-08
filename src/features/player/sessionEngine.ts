import type { CompleteSessionInput } from '@/repositories/types';
import type {
  Exercise,
  ExerciseSide,
  FeelingScore,
  SessionItem,
  SessionWithItems,
} from '@/types/domain';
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
): SessionWithItems['items'] {
  if (!usedShortVersion || session.short_version_exercise_ids.length === 0) {
    return session.items;
  }
  const shortSet = new Set(session.short_version_exercise_ids);
  const filtered = session.items.filter((item) => shortSet.has(item.exercise_id));
  return filtered.length > 0 ? filtered : session.items;
}

export function resolveSideExecution(side: ExerciseSide, leftRight: boolean): SideExecutionPlan {
  if (side === 'left') {
    return { hasSideSwitch: false, firstSide: 'left', secondSide: null };
  }
  if (side === 'right') {
    return { hasSideSwitch: false, firstSide: 'right', secondSide: null };
  }
  if (side === 'both' || side === 'alternate' || (side === 'none' && leftRight)) {
    return { hasSideSwitch: true, firstSide: 'right', secondSide: 'left' };
  }
  return { hasSideSwitch: false, firstSide: null, secondSide: null };
}

export function getItemTimingSpec(item: SessionItem & { exercise: Exercise }): ItemTimingSpec {
  const concentricMs = DEFAULT_CONCENTRIC_MS;
  const eccentricMs = DEFAULT_ECCENTRIC_MS;

  let holdSec = DEFAULT_HOLD_SEC;
  if (item.hold_sec > 0) {
    holdSec = item.hold_sec;
  } else if (item.duration_override_sec !== null && item.duration_override_sec > 0) {
    holdSec = item.duration_override_sec;
  } else if (item.exercise.default_hold_sec > 0) {
    holdSec = item.exercise.default_hold_sec;
  }

  const holdMs = Math.max(1000, holdSec * 1000);
  const minRepCycleMs = concentricMs + holdMs + eccentricMs;
  const restMs = Math.max(5000, (item.rest_sec > 0 ? item.rest_sec : DEFAULT_REST_SEC) * 1000);

  return {
    concentricMs,
    holdMs,
    eccentricMs,
    minRepCycleMs,
    restMs,
  };
}

export function estimateItemDurationSec(item: SessionItem & { exercise: Exercise }): number {
  if (item.duration_override_sec !== null && item.duration_override_sec > 0) {
    return item.duration_override_sec;
  }
  const timing = getItemTimingSpec(item);
  const sidePlan = resolveSideExecution(item.side, item.exercise.left_right);
  const sidesMultiplier = sidePlan.hasSideSwitch ? 2 : 1;
  const sets = Math.max(1, item.sets);
  const reps = Math.max(1, item.reps);
  const activeSec = (sets * reps * sidesMultiplier * timing.minRepCycleMs) / 1000;
  const restSec = Math.max(0, sets - 1) * (timing.restMs / 1000);
  return Math.round(activeSec + restSec);
}

export function estimateSessionDurationSec(
  session: SessionWithItems,
  usedShortVersion: boolean,
): number {
  const items = filterSessionItems(session, usedShortVersion);
  const hasOverride = items.some((item) => item.duration_override_sec !== null);
  if (!usedShortVersion && !hasOverride && session.target_minutes > 0) {
    return session.target_minutes * 60;
  }
  return items.reduce((sum, item) => sum + estimateItemDurationSec(item) + GET_READY_MS / 1000, 0);
}

export function getCurrentSessionItem(
  state: PlayerSessionState,
): (SessionItem & { exercise: Exercise }) | null {
  return state.session.items[state.progress.exerciseIndex] ?? null;
}

export interface CreatePlayerSessionParams {
  session: SessionWithItems;
  sessionLogId: string;
  usedShortVersion?: boolean;
  mode?: PlayerMode;
  nowMs?: number;
  startedAt?: string;
}

export function createPlayerSession({
  session,
  sessionLogId,
  usedShortVersion = false,
  mode = 'auto_tempo',
  nowMs = Date.now(),
  startedAt = new Date(nowMs).toISOString(),
}: CreatePlayerSessionParams): PlayerSessionState {
  const activeItems = filterSessionItems(session, usedShortVersion);
  const scopedSession: SessionWithItems = {
    ...session,
    items: activeItems,
  };

  const firstItem = activeItems[0];
  if (!firstItem) {
    return {
      sessionLogId,
      session: scopedSession,
      usedShortVersion,
      mode,
      phase: 'complete',
      previousActivePhase: null,
      paused: false,
      startedAt,
      phaseStartedAtMs: nowMs,
      phaseElapsedMs: 0,
      phaseDurationMs: 0,
      restDurationMs: 0,
      lastRepCommittedAtMs: nowMs,
      progress: {
        exerciseIndex: 0,
        setNumber: 1,
        repNumber: 1,
        activeSide: null,
        sidePhase: 1,
        completedSetsByExercise: {},
        completedRepsByExercise: {},
      },
      redFlagTriggered: null,
      checkInDone: false,
      checkInPainScore: null,
      checkInFeeling: null,
      skipReason: null,
    };
  }

  const sidePlan = resolveSideExecution(firstItem.side, firstItem.exercise.left_right);

  return {
    sessionLogId,
    session: scopedSession,
    usedShortVersion,
    mode,
    phase: 'get_ready',
    previousActivePhase: null,
    paused: false,
    startedAt,
    phaseStartedAtMs: nowMs,
    phaseElapsedMs: 0,
    phaseDurationMs: GET_READY_MS,
    restDurationMs: getItemTimingSpec(firstItem).restMs,
    lastRepCommittedAtMs: nowMs,
    progress: {
      exerciseIndex: 0,
      setNumber: 1,
      repNumber: 1,
      activeSide: sidePlan.firstSide,
      sidePhase: 1,
      completedSetsByExercise: {},
      completedRepsByExercise: {},
    },
    redFlagTriggered: null,
    checkInDone: false,
    checkInPainScore: null,
    checkInFeeling: null,
    skipReason: null,
  };
}

function enterExerciseGetReady(
  state: PlayerSessionState,
  exerciseIndex: number,
  nowMs: number,
): EngineTransitionResult {
  const item = state.session.items[exerciseIndex];
  if (!item) {
    return {
      state: {
        ...state,
        phase: 'complete',
        paused: false,
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: 0,
        phaseDurationMs: 0,
      },
      events: [{ type: 'session_completed' }],
    };
  }

  const sidePlan = resolveSideExecution(item.side, item.exercise.left_right);
  const timing = getItemTimingSpec(item);

  return {
    state: {
      ...state,
      phase: 'get_ready',
      previousActivePhase: null,
      paused: false,
      phaseStartedAtMs: nowMs,
      phaseElapsedMs: 0,
      phaseDurationMs: GET_READY_MS,
      restDurationMs: timing.restMs,
      lastRepCommittedAtMs: nowMs,
      progress: {
        ...state.progress,
        exerciseIndex,
        setNumber: 1,
        repNumber: 1,
        activeSide: sidePlan.firstSide,
        sidePhase: 1,
      },
    },
    events: [{ type: 'exercise_changed', exerciseIndex }],
  };
}

function enterConcentricForCurrentStep(
  state: PlayerSessionState,
  nowMs: number,
  resetRepTimer = false,
): PlayerSessionState {
  const item = getCurrentSessionItem(state);
  if (!item) {
    return {
      ...state,
      phase: 'complete',
      paused: false,
      phaseStartedAtMs: nowMs,
      phaseElapsedMs: 0,
      phaseDurationMs: 0,
    };
  }
  const timing = getItemTimingSpec(item);
  return {
    ...state,
    phase: 'concentric',
    paused: false,
    phaseStartedAtMs: nowMs,
    phaseElapsedMs: 0,
    phaseDurationMs: timing.concentricMs,
    lastRepCommittedAtMs: resetRepTimer ? nowMs : state.lastRepCommittedAtMs,
  };
}

function commitRep(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  const item = getCurrentSessionItem(state);
  if (!item) {
    return {
      state: {
        ...state,
        phase: 'complete',
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: 0,
        phaseDurationMs: 0,
      },
      events: [{ type: 'session_completed' }],
    };
  }

  const events: PlayerEngineEvent[] = [];
  const timing = getItemTimingSpec(item);
  const sidePlan = resolveSideExecution(item.side, item.exercise.left_right);
  const targetReps = Math.max(1, item.reps);
  const targetSets = Math.max(1, item.sets);

  const prevRepsDone = state.progress.completedRepsByExercise[item.exercise_id] ?? 0;
  const completedRepsByExercise = {
    ...state.progress.completedRepsByExercise,
    [item.exercise_id]: prevRepsDone + 1,
  };

  events.push({
    type: 'rep_committed',
    exerciseId: item.exercise_id,
    repNumber: state.progress.repNumber,
    setNumber: state.progress.setNumber,
  });

  // More reps left on this side & set
  if (state.progress.repNumber < targetReps) {
    return {
      state: {
        ...state,
        phase: 'concentric',
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: 0,
        phaseDurationMs: timing.concentricMs,
        lastRepCommittedAtMs: nowMs,
        progress: {
          ...state.progress,
          repNumber: state.progress.repNumber + 1,
          completedRepsByExercise,
        },
      },
      events,
    };
  }

  // Finished reps on side 1 of a bilateral/alternating exercise -> side_switch
  if (sidePlan.hasSideSwitch && state.progress.sidePhase === 1) {
    events.push({ type: 'side_switch', nextSide: sidePlan.secondSide });
    return {
      state: {
        ...state,
        phase: 'side_switch',
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: 0,
        phaseDurationMs: SIDE_SWITCH_MS,
        lastRepCommittedAtMs: nowMs,
        progress: {
          ...state.progress,
          completedRepsByExercise,
        },
      },
      events,
    };
  }

  // Set completed!
  const prevSetsDone = state.progress.completedSetsByExercise[item.exercise_id] ?? 0;
  const completedSetsByExercise = {
    ...state.progress.completedSetsByExercise,
    [item.exercise_id]: prevSetsDone + 1,
  };

  events.push({
    type: 'set_completed',
    exerciseId: item.exercise_id,
    setNumber: state.progress.setNumber,
  });

  // More sets remain -> set_rest
  if (state.progress.setNumber < targetSets) {
    return {
      state: {
        ...state,
        phase: 'set_rest',
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: 0,
        phaseDurationMs: timing.restMs,
        restDurationMs: timing.restMs,
        lastRepCommittedAtMs: nowMs,
        progress: {
          ...state.progress,
          completedSetsByExercise,
          completedRepsByExercise,
        },
      },
      events,
    };
  }

  // Finished all sets of this exercise -> next exercise or complete
  const nextIndex = state.progress.exerciseIndex + 1;
  if (nextIndex < state.session.items.length) {
    const nextRes = enterExerciseGetReady(
      {
        ...state,
        progress: {
          ...state.progress,
          completedSetsByExercise,
          completedRepsByExercise,
        },
      },
      nextIndex,
      nowMs,
    );
    return {
      state: nextRes.state,
      events: [...events, ...nextRes.events],
    };
  }

  events.push({ type: 'session_completed' });
  return {
    state: {
      ...state,
      phase: 'complete',
      paused: false,
      phaseStartedAtMs: nowMs,
      phaseElapsedMs: 0,
      phaseDurationMs: 0,
      lastRepCommittedAtMs: nowMs,
      progress: {
        ...state.progress,
        completedSetsByExercise,
        completedRepsByExercise,
      },
    },
    events,
  };
}

function advanceSinglePhaseCompletion(
  state: PlayerSessionState,
  transitionTimeMs: number,
): EngineTransitionResult {
  const item = getCurrentSessionItem(state);
  if (!item) {
    return {
      state: {
        ...state,
        phase: 'complete',
        paused: false,
        phaseStartedAtMs: transitionTimeMs,
        phaseElapsedMs: 0,
        phaseDurationMs: 0,
      },
      events: [{ type: 'session_completed' }],
    };
  }

  const timing = getItemTimingSpec(item);
  const sidePlan = resolveSideExecution(item.side, item.exercise.left_right);

  switch (state.phase) {
    case 'get_ready':
      return {
        state: enterConcentricForCurrentStep(state, transitionTimeMs, true),
        events: [],
      };
    case 'concentric': {
      const holdSec = Math.round(timing.holdMs / 1000);
      return {
        state: {
          ...state,
          phase: 'hold',
          phaseStartedAtMs: transitionTimeMs,
          phaseElapsedMs: 0,
          phaseDurationMs: timing.holdMs,
        },
        events: [{ type: 'hold_started', holdSec }],
      };
    }
    case 'hold':
      return {
        state: {
          ...state,
          phase: 'eccentric',
          phaseStartedAtMs: transitionTimeMs,
          phaseElapsedMs: 0,
          phaseDurationMs: timing.eccentricMs,
        },
        events: [],
      };
    case 'eccentric':
      return commitRep(state, transitionTimeMs);
    case 'side_switch':
      return {
        state: {
          ...state,
          phase: 'concentric',
          phaseStartedAtMs: transitionTimeMs,
          phaseElapsedMs: 0,
          phaseDurationMs: timing.concentricMs,
          lastRepCommittedAtMs: transitionTimeMs,
          progress: {
            ...state.progress,
            repNumber: 1,
            sidePhase: 2,
            activeSide: sidePlan.secondSide,
          },
        },
        events: [],
      };
    case 'set_rest':
      return {
        state: {
          ...state,
          phase: 'concentric',
          phaseStartedAtMs: transitionTimeMs,
          phaseElapsedMs: 0,
          phaseDurationMs: timing.concentricMs,
          lastRepCommittedAtMs: transitionTimeMs,
          progress: {
            ...state.progress,
            setNumber: state.progress.setNumber + 1,
            repNumber: 1,
            sidePhase: 1,
            activeSide: sidePlan.firstSide,
          },
        },
        events: [],
      };
    default:
      return { state, events: [] };
  }
}

export function tickPlayer(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (
    state.paused ||
    state.phase === 'idle' ||
    state.phase === 'complete' ||
    state.phase === 'pain_stop_modal' ||
    state.phase === 'safety_stop'
  ) {
    return { state, events: [] };
  }

  let current = state;
  const events: PlayerEngineEvent[] = [];
  let remainingDt = Math.max(0, nowMs - current.phaseStartedAtMs);
  let iterations = 0;
  const MAX_ITERATIONS = 500;

  while (iterations < MAX_ITERATIONS) {
    iterations += 1;

    // In manual_tap mode, rep phases wait for manualTapRep instead of auto-advancing
    const isRepPhase =
      current.phase === 'concentric' || current.phase === 'hold' || current.phase === 'eccentric';
    if (current.mode === 'manual_tap' && isRepPhase) {
      const duration = Math.max(1, current.phaseDurationMs);
      current = {
        ...current,
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: (current.phaseElapsedMs + remainingDt) % duration,
      };
      break;
    }

    if (current.phase === 'complete' || current.phase === 'safety_stop') {
      break;
    }

    const timeLeftInPhase = Math.max(0, current.phaseDurationMs - current.phaseElapsedMs);
    if (remainingDt < timeLeftInPhase) {
      const prevElapsed = current.phaseElapsedMs;
      const nextElapsed = prevElapsed + remainingDt;

      if (current.phase === 'hold') {
        const prevWholeSec = Math.floor(prevElapsed / 1000);
        const nextWholeSec = Math.floor(nextElapsed / 1000);
        if (nextWholeSec > prevWholeSec) {
          const totalHoldSec = Math.max(1, Math.round(current.phaseDurationMs / 1000));
          for (let sec = prevWholeSec + 1; sec <= nextWholeSec; sec += 1) {
            const remainingSec = Math.max(0, totalHoldSec - sec);
            events.push({ type: 'hold_tick', remainingSec, elapsedSec: sec });
          }
        }
      }

      current = {
        ...current,
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: nextElapsed,
      };
      break;
    }

    // Consume remainder of current phase and advance
    if (current.phase === 'hold') {
      const prevWholeSec = Math.floor(current.phaseElapsedMs / 1000);
      const totalHoldSec = Math.max(1, Math.round(current.phaseDurationMs / 1000));
      for (let sec = prevWholeSec + 1; sec < totalHoldSec; sec += 1) {
        events.push({ type: 'hold_tick', remainingSec: totalHoldSec - sec, elapsedSec: sec });
      }
    }

    const transitionTimeMs = current.phaseStartedAtMs + timeLeftInPhase;
    remainingDt -= timeLeftInPhase;
    const step = advanceSinglePhaseCompletion(current, transitionTimeMs);
    current = step.state;
    events.push(...step.events);
  }

  return { state: current, events };
}

export function skipGetReady(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.phase !== 'get_ready') {
    return { state, events: [] };
  }
  return {
    state: enterConcentricForCurrentStep(state, nowMs, true),
    events: [],
  };
}

export function skipSideSwitch(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.phase !== 'side_switch') {
    return { state, events: [] };
  }
  return advanceSinglePhaseCompletion(state, nowMs);
}

export function addRestTime(
  state: PlayerSessionState,
  deltaMs: number = ADD_REST_MS,
): EngineTransitionResult {
  if (state.phase !== 'set_rest' || deltaMs <= 0) {
    return { state, events: [] };
  }
  return {
    state: {
      ...state,
      restDurationMs: state.restDurationMs + deltaMs,
      phaseDurationMs: state.phaseDurationMs + deltaMs,
    },
    events: [],
  };
}

export function skipRest(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.phase !== 'set_rest') {
    return { state, events: [] };
  }
  return advanceSinglePhaseCompletion(state, nowMs);
}

export function manualTapRep(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.paused) {
    return { state, events: [] };
  }
  if (state.phase !== 'concentric' && state.phase !== 'hold' && state.phase !== 'eccentric') {
    return { state, events: [] };
  }

  const item = getCurrentSessionItem(state);
  if (!item) {
    return { state, events: [] };
  }

  const timing = getItemTimingSpec(item);
  const elapsedSinceLast = nowMs - state.lastRepCommittedAtMs;
  if (elapsedSinceLast < timing.minRepCycleMs) {
    return {
      state,
      events: [
        {
          type: 'tap_rejected_tempo',
          waitRemainingMs: timing.minRepCycleMs - elapsedSinceLast,
        },
      ],
    };
  }

  return commitRep(state, nowMs);
}

export function setPlayerMode(
  state: PlayerSessionState,
  mode: PlayerMode,
  nowMs: number,
): EngineTransitionResult {
  if (state.mode === mode) {
    return { state, events: [] };
  }
  const pausedDeltaMs = state.paused ? Math.max(0, nowMs - state.phaseStartedAtMs) : 0;
  return {
    state: {
      ...state,
      mode,
      phaseStartedAtMs: nowMs,
      lastRepCommittedAtMs:
        state.lastRepCommittedAtMs >= 0
          ? state.lastRepCommittedAtMs + pausedDeltaMs
          : state.lastRepCommittedAtMs,
    },
    events: [],
  };
}

export function togglePause(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (
    state.phase === 'complete' ||
    state.phase === 'pain_stop_modal' ||
    state.phase === 'safety_stop' ||
    state.phase === 'idle'
  ) {
    return { state, events: [] };
  }

  if (!state.paused) {
    const dt = Math.max(0, nowMs - state.phaseStartedAtMs);
    const nextElapsed = Math.min(state.phaseDurationMs, state.phaseElapsedMs + dt);
    return {
      state: {
        ...state,
        paused: true,
        phaseStartedAtMs: nowMs,
        phaseElapsedMs: nextElapsed,
      },
      events: [],
    };
  }

  const pausedDeltaMs = Math.max(0, nowMs - state.phaseStartedAtMs);
  return {
    state: {
      ...state,
      paused: false,
      phaseStartedAtMs: nowMs,
      lastRepCommittedAtMs:
        state.lastRepCommittedAtMs >= 0
          ? state.lastRepCommittedAtMs + pausedDeltaMs
          : state.lastRepCommittedAtMs,
    },
    events: [],
  };
}

export function goNextExercise(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.phase === 'safety_stop' || state.phase === 'complete') {
    return { state, events: [] };
  }
  const nextIndex = state.progress.exerciseIndex + 1;
  return enterExerciseGetReady(state, nextIndex, nowMs);
}

export function goPrevExercise(state: PlayerSessionState, nowMs: number): EngineTransitionResult {
  if (state.phase === 'safety_stop' || state.phase === 'complete') {
    return { state, events: [] };
  }
  const prevIndex = Math.max(0, state.progress.exerciseIndex - 1);
  return enterExerciseGetReady(state, prevIndex, nowMs);
}

export function openPainStopModal(
  state: PlayerSessionState,
  nowMs: number,
): EngineTransitionResult {
  if (
    state.phase === 'pain_stop_modal' ||
    state.phase === 'safety_stop' ||
    state.phase === 'complete'
  ) {
    return { state, events: [] };
  }

  const pausedDeltaMs = state.paused ? Math.max(0, nowMs - state.phaseStartedAtMs) : 0;
  const dt = state.paused ? 0 : Math.max(0, nowMs - state.phaseStartedAtMs);
  const nextElapsed = Math.min(state.phaseDurationMs, state.phaseElapsedMs + dt);

  return {
    state: {
      ...state,
      previousActivePhase: state.phase,
      phase: 'pain_stop_modal',
      paused: true,
      phaseStartedAtMs: nowMs,
      phaseElapsedMs: nextElapsed,
      lastRepCommittedAtMs:
        state.lastRepCommittedAtMs >= 0
          ? state.lastRepCommittedAtMs + pausedDeltaMs
          : state.lastRepCommittedAtMs,
    },
    events: [],
  };
}

export function closePainStopModal(
  state: PlayerSessionState,
  nowMs: number,
): EngineTransitionResult {
  if (state.phase !== 'pain_stop_modal') {
    return { state, events: [] };
  }
  const restorePhase = state.previousActivePhase ?? 'get_ready';
  const pausedDeltaMs = Math.max(0, nowMs - state.phaseStartedAtMs);
  return {
    state: {
      ...state,
      phase: restorePhase,
      previousActivePhase: null,
      paused: false,
      phaseStartedAtMs: nowMs,
      lastRepCommittedAtMs:
        state.lastRepCommittedAtMs >= 0
          ? state.lastRepCommittedAtMs + pausedDeltaMs
          : state.lastRepCommittedAtMs,
    },
    events: [],
  };
}

export function choosePainStopOption(
  state: PlayerSessionState,
  choice: PainStopChoice,
  nowMs: number,
): EngineTransitionResult {
  if (choice === 'pain_increased' || choice === 'numbness_tingling') {
    return {
      state: {
        ...state,
        phase: 'safety_stop',
        previousActivePhase: null,
        paused: true,
        phaseStartedAtMs: nowMs,
        redFlagTriggered: choice,
      },
      events: [{ type: 'safety_stop', reason: choice }],
    };
  }

  return {
    state: {
      ...state,
      previousActivePhase: null,
      paused: true,
      phaseStartedAtMs: nowMs,
      redFlagTriggered: null,
    },
    events: [{ type: 'break_requested' }],
  };
}

export function getPhaseProgress(state: PlayerSessionState): number {
  if (state.phaseDurationMs <= 0) return 0;
  return Math.min(1, Math.max(0, state.phaseElapsedMs / state.phaseDurationMs));
}

export function getHoldRemainingSec(state: PlayerSessionState): number | null {
  if (state.phase !== 'hold') return null;
  return Math.max(0, Math.ceil((state.phaseDurationMs - state.phaseElapsedMs) / 1000));
}

export function getRestRemainingSec(state: PlayerSessionState): number {
  if (state.phase !== 'set_rest') return 0;
  return Math.max(0, Math.ceil((state.phaseDurationMs - state.phaseElapsedMs) / 1000));
}

export function getGetReadyRemainingSec(state: PlayerSessionState): number {
  if (state.phase !== 'get_ready') return 0;
  return Math.max(0, Math.ceil((state.phaseDurationMs - state.phaseElapsedMs) / 1000));
}

export function getMotionFigurePhase(
  state: PlayerSessionState,
): 'idle' | 'get_ready' | 'concentric' | 'hold' | 'eccentric' | 'paused' {
  if (state.paused) return 'paused';
  switch (state.phase) {
    case 'get_ready':
      return 'get_ready';
    case 'concentric':
      return 'concentric';
    case 'hold':
      return 'hold';
    case 'eccentric':
      return 'eccentric';
    default:
      return 'idle';
  }
}

export interface BuildSessionCompletionParams {
  patientId: string;
  status: 'completed' | 'partial';
  completedAt?: string;
  painScore?: number | null;
  feeling?: FeelingScore | null;
  note?: string;
  stoppedReason?: string | null;
}

export function buildCompleteSessionInput(
  state: PlayerSessionState,
  params: BuildSessionCompletionParams,
): CompleteSessionInput {
  const completedAt = params.completedAt ?? new Date().toISOString();
  const exerciseLogs = state.session.items.map((item, idx) => {
    const setsDone = state.progress.completedSetsByExercise[item.exercise_id] ?? 0;
    const repsDone = state.progress.completedRepsByExercise[item.exercise_id] ?? 0;
    const isStoppedItem =
      params.stoppedReason && idx === state.progress.exerciseIndex ? params.stoppedReason : null;
    return {
      exercise_id: item.exercise_id,
      sets_done: setsDone,
      reps_done: repsDone,
      stopped_reason: isStoppedItem,
    };
  });

  const base: CompleteSessionInput = {
    session_log: {
      patient_id: params.patientId,
      session_id: state.session.id,
      started_at: state.startedAt,
      completed_at: completedAt,
      status: params.status,
      skip_reason: null,
      used_short_version: state.usedShortVersion,
      pain_score: params.painScore ?? state.checkInPainScore ?? null,
      feeling: params.feeling ?? state.checkInFeeling ?? null,
      note: params.note ?? '',
    },
    exercise_logs: exerciseLogs,
  };

  if (state.redFlagTriggered) {
    const currentItem = getCurrentSessionItem(state);
    base.red_flag = {
      patient_id: params.patientId,
      type: state.redFlagTriggered,
      details: currentItem
        ? `Stopped during ${currentItem.exercise.code} (${currentItem.exercise.name_en}): ${state.redFlagTriggered}`
        : `Stopped during session: ${state.redFlagTriggered}`,
    };
  }

  return base;
}

export function serializeSnapshot(
  state: PlayerSessionState,
  savedAt: string = new Date().toISOString(),
): PlayerSnapshot {
  return {
    version: 1,
    savedAt,
    state,
  };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const VALID_PHASES: ReadonlySet<PlayerPhase> = new Set([
  'idle',
  'get_ready',
  'concentric',
  'hold',
  'eccentric',
  'side_switch',
  'set_rest',
  'complete',
  'pain_stop_modal',
  'safety_stop',
]);

export function deserializeSnapshot(raw: string): PlayerSnapshot | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObjectRecord(parsed)) return null;
    if (parsed.version !== 1 || typeof parsed.savedAt !== 'string') return null;
    if (!isObjectRecord(parsed.state)) return null;

    const s = parsed.state;
    if (
      typeof s.sessionLogId !== 'string' ||
      !isObjectRecord(s.session) ||
      !Array.isArray(s.session.items) ||
      typeof s.phase !== 'string' ||
      !VALID_PHASES.has(s.phase as PlayerPhase) ||
      typeof s.startedAt !== 'string' ||
      typeof s.phaseStartedAtMs !== 'number' ||
      typeof s.phaseElapsedMs !== 'number' ||
      typeof s.phaseDurationMs !== 'number' ||
      typeof s.lastRepCommittedAtMs !== 'number' ||
      !isObjectRecord(s.progress) ||
      typeof s.progress.exerciseIndex !== 'number' ||
      typeof s.progress.setNumber !== 'number' ||
      typeof s.progress.repNumber !== 'number'
    ) {
      return null;
    }

    return parsed as unknown as PlayerSnapshot;
  } catch {
    return null;
  }
}

export function prepareResumedState(
  snapshot: PlayerSnapshot,
  nowMs: number = Date.now(),
): PlayerSessionState {
  return {
    ...snapshot.state,
    phaseStartedAtMs: nowMs,
  };
}
