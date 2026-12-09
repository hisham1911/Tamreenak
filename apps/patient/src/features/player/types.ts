import type {
  ExerciseDifficulty,
  FeelingScore,
  SessionWithItems,
  SkipReason,
} from '@tamreenak/core';

export type PlayerPhase =
  | 'idle'
  | 'get_ready'
  | 'concentric'
  | 'hold'
  | 'eccentric'
  | 'side_switch'
  | 'set_rest'
  | 'complete'
  | 'pain_stop_modal'
  | 'safety_stop';

export type PlayerMode = 'auto_tempo' | 'manual_tap';

export type PainStopChoice = 'pain_increased' | 'numbness_tingling' | 'break';

export interface ExerciseProgressState {
  exerciseIndex: number;
  setNumber: number;
  repNumber: number;
  activeSide: 'left' | 'right' | null;
  sidePhase: 1 | 2;
  completedSetsByExercise: Record<string, number>;
  completedRepsByExercise: Record<string, number>;
}

export interface PlayerSessionState {
  sessionLogId: string;
  session: SessionWithItems;
  usedShortVersion: boolean;
  mode: PlayerMode;
  phase: PlayerPhase;
  previousActivePhase: PlayerPhase | null;
  paused: boolean;
  startedAt: string;
  phaseStartedAtMs: number;
  phaseElapsedMs: number;
  phaseDurationMs: number;
  restDurationMs: number;
  lastRepCommittedAtMs: number;
  progress: ExerciseProgressState;
  redFlagTriggered: 'pain_increased' | 'numbness_tingling' | null;
  feedbackSubmittedByExercise: Record<string, ExerciseDifficulty>;
  checkInDone: boolean;
  checkInPainScore: number | null;
  checkInFeeling: FeelingScore | null;
  skipReason: SkipReason | null;
}

export interface PlayerSnapshot {
  version: 2;
  savedAt: string;
  state: PlayerSessionState;
}

export interface ItemTimingSpec {
  concentricMs: number;
  holdMs: number;
  eccentricMs: number;
  minRepCycleMs: number;
  restMs: number;
}

export interface SideExecutionPlan {
  hasSideSwitch: boolean;
  firstSide: 'left' | 'right' | null;
  secondSide: 'left' | 'right' | null;
}

export type PlayerEngineEvent =
  | { type: 'hold_started'; holdSec: number }
  | { type: 'hold_tick'; remainingSec: number; elapsedSec: number }
  | { type: 'rep_committed'; exerciseId: string; repNumber: number; setNumber: number }
  | { type: 'set_completed'; exerciseId: string; setNumber: number }
  | { type: 'side_switch'; nextSide: 'left' | 'right' | null }
  | { type: 'exercise_changed'; exerciseIndex: number }
  | { type: 'session_completed' }
  | { type: 'tap_rejected_tempo'; waitRemainingMs: number }
  | { type: 'safety_stop'; reason: 'pain_increased' | 'numbness_tingling' }
  | { type: 'break_requested' };

export interface EngineTransitionResult {
  state: PlayerSessionState;
  events: PlayerEngineEvent[];
}
