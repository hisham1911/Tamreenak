import { create } from 'zustand';
import type { FeelingScore, SessionWithItems } from '@/types/domain';
import {
  addRestTime,
  choosePainStopOption,
  closePainStopModal,
  createPlayerSession,
  deserializeSnapshot,
  goNextExercise,
  goPrevExercise,
  manualTapRep,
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

export const ACTIVE_SNAPSHOT_STORAGE_KEY = 'tamreenak:active-player-snapshot';

function readStoredSnapshotRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function loadStoredSnapshot(sessionId?: string): PlayerSnapshot | null {
  const raw = readStoredSnapshotRaw();
  if (!raw) return null;
  const snapshot = deserializeSnapshot(raw);
  if (!snapshot) return null;
  if (sessionId && snapshot.state.session.id !== sessionId) {
    return null;
  }
  if (snapshot.state.phase === 'complete' || snapshot.state.phase === 'safety_stop') {
    return null;
  }
  return snapshot;
}

function writeSnapshot(state: PlayerSessionState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.phase === 'complete' || state.phase === 'safety_stop' || state.phase === 'idle') {
      window.localStorage.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
      return;
    }
    const snapshot = serializeSnapshot(state);
    window.localStorage.setItem(ACTIVE_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function removeStoredSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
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
  togglePause: (nowMs?: number) => PlayerEngineEvent[];
  goPrevExercise: (nowMs?: number) => PlayerEngineEvent[];
  goNextExercise: (nowMs?: number) => PlayerEngineEvent[];
  openPainStopModal: (nowMs?: number) => PlayerEngineEvent[];
  closePainStopModal: (nowMs?: number) => PlayerEngineEvent[];
  choosePainStopOption: (choice: PainStopChoice, nowMs?: number) => PlayerEngineEvent[];
  markCheckInSubmitted: (painScore: number | null, feeling: FeelingScore | null) => void;
}

function applyTransition(
  current: PlayerSessionState | null,
  transition: (state: PlayerSessionState) => EngineTransitionResult,
  set: (partial: Partial<PlayerStoreState>) => void,
  options?: { clearOnBreak?: boolean },
): PlayerEngineEvent[] {
  if (!current) return [];
  const result = transition(current);
  const hasTapReject = result.events.some((ev) => ev.type === 'tap_rejected_tempo');
  const hasBreak = result.events.some((ev) => ev.type === 'break_requested');

  if (options?.clearOnBreak && hasBreak) {
    removeStoredSnapshot();
  } else if (result.state !== current) {
    writeSnapshot(result.state);
  }

  set({
    sessionState: result.state,
    ...(hasTapReject ? { tempoRejectedAtMs: Date.now() } : {}),
  });
  return result.events;
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => ({
  sessionState: null,
  tempoRejectedAtMs: null,

  startSession: ({
    session,
    sessionLogId,
    usedShortVersion = false,
    mode = 'auto_tempo',
    nowMs,
  }) => {
    const state = createPlayerSession({
      session,
      sessionLogId,
      usedShortVersion,
      mode,
      nowMs: nowMs ?? Date.now(),
    });
    writeSnapshot(state);
    set({ sessionState: state, tempoRejectedAtMs: null });
  },

  resumeSession: (sessionId, nowMs = Date.now()) => {
    const snapshot = loadStoredSnapshot(sessionId);
    if (!snapshot) return false;
    const resumed = prepareResumedState(snapshot, nowMs);
    writeSnapshot(resumed);
    set({ sessionState: resumed, tempoRejectedAtMs: null });
    return true;
  },

  clearSnapshot: () => {
    removeStoredSnapshot();
  },

  resetPlayer: () => {
    removeStoredSnapshot();
    set({ sessionState: null, tempoRejectedAtMs: null });
  },

  tick: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => tickPlayer(s, nowMs), set),

  skipGetReady: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => skipGetReady(s, nowMs), set),

  skipSideSwitch: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => skipSideSwitch(s, nowMs), set),

  manualTapRep: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => manualTapRep(s, nowMs), set),

  addRestTime: (deltaMs) =>
    applyTransition(get().sessionState, (s) => addRestTime(s, deltaMs), set),

  skipRest: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => skipRest(s, nowMs), set),

  setMode: (mode, nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => setPlayerMode(s, mode, nowMs), set),

  togglePause: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => togglePause(s, nowMs), set),

  goPrevExercise: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => goPrevExercise(s, nowMs), set),

  goNextExercise: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => goNextExercise(s, nowMs), set),

  openPainStopModal: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => openPainStopModal(s, nowMs), set),

  closePainStopModal: (nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => closePainStopModal(s, nowMs), set),

  choosePainStopOption: (choice, nowMs = Date.now()) =>
    applyTransition(get().sessionState, (s) => choosePainStopOption(s, choice, nowMs), set, {
      clearOnBreak: true,
    }),

  markCheckInSubmitted: (painScore, feeling) => {
    const current = get().sessionState;
    if (!current) return;
    const updated: PlayerSessionState = {
      ...current,
      checkInDone: true,
      checkInPainScore: painScore,
      checkInFeeling: feeling,
    };
    removeStoredSnapshot();
    set({ sessionState: updated });
  },
}));
