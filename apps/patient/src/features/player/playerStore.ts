import { create } from 'zustand';
import type { ExerciseDifficulty, SessionWithItems } from '@tamreenak/core';
import {
  addRestTime,
  choosePainStopOption,
  closePainStopModal,
  createPlayerSession,
  deserializeSnapshot,
  goNextExercise,
  goPrevExercise,
  manualTapRep,
  markExerciseFeedback,
  openPainStopModal,
  prepareResumedState,
  serializeSnapshot,
  setPlayerMode,
  skipGetReady,
  skipRest,
  skipSideSwitch,
  tickPlayer,
  togglePause,
} from './sessionEngine';
import type {
  EngineTransitionResult,
  PainStopChoice,
  PlayerEngineEvent,
  PlayerMode,
  PlayerSessionState,
  PlayerSnapshot,
} from './types';

export const ACTIVE_SNAPSHOT_STORAGE_KEY = 'tamreenak:active-player-snapshot:v2';

export function loadStoredSnapshot(sessionId?: string): PlayerSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const snapshot = deserializeSnapshot(raw);
    if (!snapshot) return null;
    if (sessionId && snapshot.state.session.id !== sessionId) return null;
    if (snapshot.state.phase === 'complete' || snapshot.state.phase === 'safety_stop') return null;
    return snapshot;
  } catch {
    return null;
  }
}

function writeSnapshot(state: PlayerSessionState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.phase === 'complete' || state.phase === 'safety_stop' || state.phase === 'idle') {
      window.localStorage.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      ACTIVE_SNAPSHOT_STORAGE_KEY,
      JSON.stringify(serializeSnapshot(state)),
    );
  } catch {
    // ignore
  }
}

export interface PlayerStoreState {
  sessionState: PlayerSessionState | null;
  tempoRejectedAtMs: number | null;

  startSession: (params: {
    session: SessionWithItems;
    sessionLogId: string;
    usedShortVersion?: boolean;
    mode?: PlayerMode;
    nowMs?: number;
  }) => void;
  resumeSession: (sessionId?: string, nowMs?: number) => boolean;
  clearSnapshot: () => void;
  resetPlayer: () => void;

  tick: (nowMs?: number) => PlayerEngineEvent[];
  skipGetReady: (nowMs?: number) => PlayerEngineEvent[];
  skipSideSwitch: (nowMs?: number) => PlayerEngineEvent[];
  manualTapRep: (nowMs?: number) => PlayerEngineEvent[];
  addRestTime: (deltaMs?: number) => PlayerEngineEvent[];
  skipRest: (nowMs?: number) => PlayerEngineEvent[];
  setMode: (mode: PlayerMode, nowMs?: number) => PlayerEngineEvent[];
  togglePause: (paused?: boolean, nowMs?: number) => PlayerEngineEvent[];
  goNext: (nowMs?: number) => PlayerEngineEvent[];
  goPrev: (nowMs?: number) => PlayerEngineEvent[];
  openPainStopModal: () => PlayerEngineEvent[];
  closePainStopModal: (nowMs?: number) => PlayerEngineEvent[];
  choosePainStop: (choice: PainStopChoice, nowMs?: number) => PlayerEngineEvent[];
  recordExerciseFeedback: (exerciseId: string, difficulty: ExerciseDifficulty) => void;
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => {
  const applyTransition = (
    fn: (s: PlayerSessionState) => EngineTransitionResult,
  ): PlayerEngineEvent[] => {
    const current = get().sessionState;
    if (!current) return [];
    const result = fn(current);
    writeSnapshot(result.state);
    const rejected = result.events.some((e) => e.type === 'tap_rejected_tempo');
    set({
      sessionState: result.state,
      ...(rejected ? { tempoRejectedAtMs: Date.now() } : {}),
    });
    return result.events;
  };

  return {
    sessionState: null,
    tempoRejectedAtMs: null,

    startSession(params) {
      const next = createPlayerSession(params);
      writeSnapshot(next);
      set({ sessionState: next, tempoRejectedAtMs: null });
    },

    resumeSession(sessionId, nowMs) {
      const snap = loadStoredSnapshot(sessionId);
      if (!snap) return false;
      const resumed = prepareResumedState(snap, nowMs);
      writeSnapshot(resumed);
      set({ sessionState: resumed, tempoRejectedAtMs: null });
      return true;
    },

    clearSnapshot() {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
      }
    },

    resetPlayer() {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
      }
      set({ sessionState: null, tempoRejectedAtMs: null });
    },

    tick: (nowMs) => applyTransition((s) => tickPlayer(s, nowMs)),
    skipGetReady: (nowMs) => applyTransition((s) => skipGetReady(s, nowMs)),
    skipSideSwitch: (nowMs) => applyTransition((s) => skipSideSwitch(s, nowMs)),
    manualTapRep: (nowMs) => applyTransition((s) => manualTapRep(s, nowMs)),
    addRestTime: (deltaMs) => applyTransition((s) => addRestTime(s, deltaMs)),
    skipRest: (nowMs) => applyTransition((s) => skipRest(s, nowMs)),
    setMode: (mode, nowMs) => applyTransition((s) => setPlayerMode(s, mode, nowMs)),
    togglePause: (paused, nowMs) => applyTransition((s) => togglePause(s, paused, nowMs)),
    goNext: (nowMs) => applyTransition((s) => goNextExercise(s, nowMs)),
    goPrev: (nowMs) => applyTransition((s) => goPrevExercise(s, nowMs)),
    openPainStopModal: () => applyTransition((s) => openPainStopModal(s)),
    closePainStopModal: (nowMs) => applyTransition((s) => closePainStopModal(s, nowMs)),
    choosePainStop: (choice, nowMs) =>
      applyTransition((s) => choosePainStopOption(s, choice, nowMs)),
    recordExerciseFeedback(exerciseId, difficulty) {
      const current = get().sessionState;
      if (!current) return;
      const next = markExerciseFeedback(current, exerciseId, difficulty);
      writeSnapshot(next);
      set({ sessionState: next });
    },
  };
});
