import type {
  CompleteSessionInput,
  ExerciseLog,
  Patient,
  PatientAuthSession,
  PatientPreferences,
  PatientProfileBundle,
  PatientRepository,
  ProgramBundle,
  RedFlag,
  SaveExerciseLogInput,
  SessionItemWithExercise,
  SessionLog,
} from '@tamreenak/core';
import { sortPlanItemsByPhase } from '@tamreenak/core';
import {
  DEMO_CLINIC_NAME,
  DEMO_CLINICIAN_NAME,
  DEMO_INVITE_CODE,
  DEMO_PATIENT,
  DEMO_PROGRAMS,
  DEMO_SESSIONS,
  DEMO_SESSION_ITEMS,
  DEMO_WHATSAPP_NUMBER,
  EXERCISES_SEED,
} from '@tamreenak/content';

const DEMO_SESSION_KEY = 'tamreenak:patient:demo:session';
const DEMO_STATE_KEY = 'tamreenak:patient:demo:state';
const DEMO_ATTEMPTS_KEY = 'tamreenak:patient:demo:attempts';
const DEMO_SESSION_TOKEN = 'demo-local-session';
const MAX_FAILED_ATTEMPTS = 10;

interface DemoState {
  patient: Patient;
  preferences: PatientPreferences;
  sessionLogs: SessionLog[];
  exerciseLogs: ExerciseLog[];
  redFlags: RedFlag[];
}

const DEFAULT_PREFERENCES: PatientPreferences = {
  locale: DEMO_PATIENT.locale,
  numeral_style: DEMO_PATIENT.numeral_style,
  text_size: DEMO_PATIENT.text_size,
  theme: 'light',
  sound_enabled: true,
  voice_enabled: false,
  vibration_enabled: true,
  quiet_hours_start: DEMO_PATIENT.quiet_hours_start,
  quiet_hours_end: DEMO_PATIENT.quiet_hours_end,
  pin_hash: null,
};

const exerciseById = new Map(EXERCISES_SEED.map((exercise) => [exercise.id, exercise]));

function createInitialState(): DemoState {
  return {
    patient: { ...DEMO_PATIENT },
    preferences: { ...DEFAULT_PREFERENCES },
    sessionLogs: [],
    exerciseLogs: [],
    redFlags: [],
  };
}

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable or full; the in-memory state still works.
  }
}

function removeKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

function readFailedAttempts(): number {
  const value = readJson<number>(DEMO_ATTEMPTS_KEY);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function loadState(): DemoState {
  const stored = readJson<Partial<DemoState>>(DEMO_STATE_KEY);
  if (stored?.patient && stored.preferences) {
    return {
      patient: stored.patient,
      preferences: { ...DEFAULT_PREFERENCES, ...stored.preferences },
      sessionLogs: Array.isArray(stored.sessionLogs) ? stored.sessionLogs : [],
      exerciseLogs: Array.isArray(stored.exerciseLogs) ? stored.exerciseLogs : [],
      redFlags: Array.isArray(stored.redFlags) ? stored.redFlags : [],
    };
  }
  return createInitialState();
}

function buildActiveProgramBundle(): ProgramBundle | null {
  const program = DEMO_PROGRAMS.find(
    (candidate) =>
      candidate.patient_id === DEMO_PATIENT.id &&
      candidate.active &&
      !candidate.is_template,
  );
  if (!program) return null;

  const sessions = DEMO_SESSIONS.filter((session) => session.program_id === program.id)
    .sort((a, b) => a.order_index - b.order_index)
    .map((session) => {
      const items: SessionItemWithExercise[] = [];
      for (const item of DEMO_SESSION_ITEMS) {
        if (item.session_id !== session.id) continue;
        const exercise = exerciseById.get(item.exercise_id);
        if (!exercise) continue;
        items.push({ ...item, exercise });
      }
      return { ...session, items: sortPlanItemsByPhase(items) };
    });

  return { program, sessions };
}

export class LocalDemoRepository implements PatientRepository {
  readonly mode = 'demo-local' as const;
  private state: DemoState | null = null;

  private getState(): DemoState {
    if (!this.state) this.state = loadState();
    return this.state;
  }

  private persist(): void {
    if (this.state) writeJson(DEMO_STATE_KEY, this.state);
  }

  getStoredSession(): PatientAuthSession | null {
    const parsed = readJson<PatientAuthSession>(DEMO_SESSION_KEY);
    if (
      !parsed ||
      parsed.role !== 'patient' ||
      parsed.token !== DEMO_SESSION_TOKEN ||
      parsed.patient_id !== DEMO_PATIENT.id
    ) {
      return null;
    }
    return parsed;
  }

  private setStoredSession(session: PatientAuthSession | null): void {
    if (!session) {
      removeKey(DEMO_SESSION_KEY);
      return;
    }
    writeJson(DEMO_SESSION_KEY, session);
  }

  async flushOutbox(): Promise<void> {
    // Everything is stored locally, so there is nothing to sync.
  }

  async redeemInvite(
    token: string,
  ): Promise<{ session: PatientAuthSession; profile: PatientProfileBundle }> {
    const cleaned = token.trim();
    if (!cleaned) throw new Error('Missing invite token');

    if (readFailedAttempts() >= MAX_FAILED_ATTEMPTS) {
      throw new Error('TOO_MANY_ATTEMPTS');
    }

    if (cleaned.toUpperCase() !== DEMO_INVITE_CODE.toUpperCase()) {
      writeJson(DEMO_ATTEMPTS_KEY, readFailedAttempts() + 1);
      throw new Error('Invite token not found');
    }

    writeJson(DEMO_ATTEMPTS_KEY, 0);
    const session: PatientAuthSession = {
      token: DEMO_SESSION_TOKEN,
      role: 'patient',
      patient_id: DEMO_PATIENT.id,
    };
    this.setStoredSession(session);

    return { session, profile: this.getProfileBundleSync() };
  }

  async signOut(): Promise<void> {
    this.setStoredSession(null);
  }

  private getProfileBundleSync(): PatientProfileBundle {
    const state = this.getState();
    return {
      patient: state.patient,
      doctor: {
        display_name: DEMO_CLINICIAN_NAME,
        clinic_name: DEMO_CLINIC_NAME,
        whatsapp_number: state.patient.whatsapp_number || DEMO_WHATSAPP_NUMBER,
      },
      preferences: state.preferences,
      latest_doctor_notes: [],
    };
  }

  async getProfileBundle(): Promise<PatientProfileBundle> {
    return this.getProfileBundleSync();
  }

  async acceptConsent(): Promise<Patient> {
    const state = this.getState();
    if (!state.patient.consent_accepted_at) {
      state.patient = { ...state.patient, consent_accepted_at: new Date().toISOString() };
      this.persist();
    }
    return state.patient;
  }

  async updatePreferences(patch: Partial<PatientPreferences>): Promise<PatientPreferences> {
    const state = this.getState();
    state.preferences = { ...state.preferences, ...patch };
    this.persist();
    return state.preferences;
  }

  async getActiveProgramBundle(): Promise<ProgramBundle | null> {
    return buildActiveProgramBundle();
  }

  async getSessionLogs(limit = 60): Promise<SessionLog[]> {
    return [...this.getState().sessionLogs]
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
      .slice(0, limit);
  }

  async getExerciseLogs(limit = 120): Promise<ExerciseLog[]> {
    return [...this.getState().exerciseLogs]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, limit);
  }

  async saveSessionLog(input: CompleteSessionInput): Promise<SessionLog> {
    const state = this.getState();
    const log: SessionLog = {
      id: crypto.randomUUID(),
      patient_id: state.patient.id,
      session_id: input.session_id,
      started_at: input.started_at,
      completed_at: input.completed_at,
      status: input.status,
      skip_reason: input.skip_reason ?? null,
      used_short_version: input.used_short_version,
      pain_score: input.pain_score ?? null,
      feeling: input.feeling ?? null,
      note: input.note ?? '',
    };
    state.sessionLogs = [log, ...state.sessionLogs.filter((item) => item.id !== log.id)];
    this.persist();
    return log;
  }

  async saveExerciseLog(input: SaveExerciseLogInput): Promise<ExerciseLog> {
    const state = this.getState();
    const now = new Date().toISOString();
    const log: ExerciseLog = {
      id: crypto.randomUUID(),
      session_log_id: input.session_log_id,
      patient_id: state.patient.id,
      exercise_id: input.exercise_id,
      phase: input.phase,
      sets_prescribed: input.sets_prescribed,
      sets_done: input.sets_done,
      reps_prescribed: input.reps_prescribed,
      reps_done: input.reps_done,
      difficulty: input.difficulty,
      pain_during: input.pain_during,
      tags: input.tags,
      note: input.note,
      stopped_early: input.stopped_early,
      stop_reason: input.stop_reason,
      skipped: input.skipped,
      skip_reason: input.skip_reason,
      created_at: now,
    };
    state.exerciseLogs = [log, ...state.exerciseLogs.filter((item) => item.id !== log.id)];

    if (input.difficulty === 'painful') {
      state.redFlags = [
        {
          id: crypto.randomUUID(),
          patient_id: state.patient.id,
          session_log_id: input.session_log_id,
          type: 'painful_exercise',
          details: input.note || `Painful feedback (${input.pain_during ?? 'N/A'}/10)`,
          created_at: now,
          seen_by_clinician: false,
        },
        ...state.redFlags,
      ];
    }

    this.persist();
    return log;
  }

  async createRedFlag(input: {
    session_log_id: string | null;
    type: RedFlag['type'];
    details: string;
  }): Promise<RedFlag> {
    const state = this.getState();
    const flag: RedFlag = {
      id: crypto.randomUUID(),
      patient_id: state.patient.id,
      session_log_id: input.session_log_id,
      type: input.type,
      details: input.details,
      created_at: new Date().toISOString(),
      seen_by_clinician: false,
    };
    state.redFlags = [flag, ...state.redFlags];
    this.persist();
    return flag;
  }

  async exportMyData(): Promise<Record<string, unknown>> {
    const state = this.getState();
    return {
      exported_at: new Date().toISOString(),
      patient: state.patient,
      session_logs: state.sessionLogs,
      exercise_logs: state.exerciseLogs,
      red_flags: state.redFlags,
    };
  }

  async deleteMyData(): Promise<void> {
    this.state = createInitialState();
    this.persist();
    this.setStoredSession(null);
    removeKey(DEMO_ATTEMPTS_KEY);
  }
}
