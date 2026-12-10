import type {
  AlertSettings,
  ClinicRepository,
  ClinicianAuthSession,
  ClinicianNote,
  ClinicianProfile,
  CreatePatientInput,
  Exercise,
  ExerciseAnalyticsRow,
  ExerciseDifficulty,
  ExerciseLog,
  InviteToken,
  Patient,
  PatientSummary,
  Program,
  ProgramBundle,
  RedFlag,
  SaveProgramPlanInput,
  Session,
  SessionItem,
  SessionItemWithExercise,
  SessionLog,
  SessionLogStatus,
} from '@tamreenak/core';
import { sortPlanItemsByPhase } from '@tamreenak/core';
import {
  DEMO_ALERT_SETTINGS,
  DEMO_CLINICIAN,
  DEMO_CLINICIAN_EMAIL,
  DEMO_CLINICIAN_PASSWORD,
  DEMO_INVITE_TOKEN,
  DEMO_PATIENT,
  DEMO_PROGRAMS,
  DEMO_SESSION_IDS,
  DEMO_SESSION_ITEMS,
  DEMO_SESSIONS,
  EXERCISES_SEED,
} from '@tamreenak/content';

const CLINIC_DEMO_SESSION_KEY = 'tamreenak:clinic:demo:session';
const CLINIC_DEMO_STATE_KEY = 'tamreenak:clinic:demo:state';
const CLINIC_DEMO_TOKEN = 'demo-clinic-local-session';
const STATE_VERSION = 1;

export type ExerciseMediaKind =
  'poster' | 'frame_start' | 'frame_peak' | 'video_mp4' | 'video_webm';

interface ClinicDemoState {
  version: number;
  clinician: ClinicianProfile;
  patients: Patient[];
  programs: Program[];
  sessions: Session[];
  sessionItems: SessionItem[];
  exercises: Exercise[];
  sessionLogs: SessionLog[];
  exerciseLogs: ExerciseLog[];
  redFlags: RedFlag[];
  notes: ClinicianNote[];
  invites: InviteToken[];
  alertSettings: AlertSettings[];
}

const EXTRA_PATIENTS = [
  {
    id: '80000000-0000-4000-8000-000000000001',
    programId: '82000000-0000-4000-8200-000000000001',
    sessionId: '83000000-0000-4000-8300-000000000001',
    itemPrefix: '84000000-0000-4000-8401',
    name: 'سارة حسن',
    notes: 'تأهيل بعد الولادة — تقوية الحوض والبطن',
    startDate: '2025-11-03',
    createdAt: '2025-11-03T09:00:00.000Z',
    profile: 'good' as const,
  },
  {
    id: '80000000-0000-4000-8000-000000000002',
    programId: '82000000-0000-4000-8200-000000000002',
    sessionId: '83000000-0000-4000-8300-000000000002',
    itemPrefix: '84000000-0000-4000-8402',
    name: 'عمر خالد',
    notes: 'التهاب وتر الكتف الأيمن — المرحلة الثانية',
    startDate: '2025-12-01',
    createdAt: '2025-12-01T11:30:00.000Z',
    profile: 'medium' as const,
  },
  {
    id: '80000000-0000-4000-8000-000000000003',
    programId: '82000000-0000-4000-8200-000000000003',
    sessionId: '83000000-0000-4000-8300-000000000003',
    itemPrefix: '84000000-0000-4000-8403',
    name: 'نور عادل',
    notes: 'ألم الرقبة والصداع التوتري — يحتاج متابعة عاجلة',
    startDate: '2025-12-20',
    createdAt: '2025-12-20T08:15:00.000Z',
    profile: 'risk' as const,
  },
];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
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

function atDaysAgo(days: number, hour = 18): string {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function minutesAfter(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

function pickItemsForLog(items: SessionItem[], count: number): SessionItem[] {
  const sorted = sortPlanItemsByPhase(items);
  const groups = ['warm_up', 'main', 'cool_down'].map((phase) =>
    sorted.filter((item) => item.phase === phase),
  );
  const picked: SessionItem[] = [];
  let round = 0;
  while (picked.length < count && round < 4) {
    for (const group of groups) {
      if (picked.length >= count) break;
      const item = group[round];
      if (item) picked.push(item);
    }
    round += 1;
  }
  return picked.length > 0 ? picked : sorted.slice(0, count);
}

function difficultyForPain(pain: number, index: number): ExerciseDifficulty {
  if (pain >= 7 && index === 0) return 'painful';
  if (pain >= 6) return 'hard';
  if (pain >= 3) return 'good';
  return 'easy';
}

interface HistoryOptions {
  patientId: string;
  sessionIds: string[];
  days: number[];
  pain: number[];
  partialDays?: number[];
  skippedDays?: number[];
  latestNote?: string;
  redFlag?: { type: RedFlag['type']; details: string };
}

function addSessionHistory(state: ClinicDemoState, options: HistoryOptions): void {
  const partial = new Set(options.partialDays ?? []);
  const skipped = new Set(options.skippedDays ?? []);
  let latestLogId: string | null = null;
  let latestExerciseId: string | null = null;
  let latestNote: string | null = null;

  options.days.forEach((daysAgo, index) => {
    const sessionId =
      options.sessionIds[index % options.sessionIds.length] ?? options.sessionIds[0];
    if (!sessionId) return;
    const status: SessionLogStatus = skipped.has(daysAgo)
      ? 'skipped'
      : partial.has(daysAgo)
        ? 'partial'
        : 'completed';
    const startedAt = atDaysAgo(daysAgo, 18 + (index % 2));
    const pain = options.pain[index % options.pain.length] ?? 4;
    const logId = crypto.randomUUID();

    const log: SessionLog = {
      id: logId,
      patient_id: options.patientId,
      session_id: sessionId,
      started_at: startedAt,
      completed_at: status === 'skipped' ? null : minutesAfter(startedAt, 20),
      status,
      skip_reason: status === 'skipped' ? 'no_time' : null,
      used_short_version: index % 4 === 3,
      pain_score: status === 'skipped' ? null : pain,
      feeling: pain >= 6 ? 'harder' : index % 3 === 0 ? 'same' : 'easier',
      note: '',
    };
    state.sessionLogs.push(log);

    if (status === 'skipped') return;

    const sessionItems = state.sessionItems.filter((item) => item.session_id === sessionId);
    const count = status === 'partial' ? 3 : 6;
    const picked = pickItemsForLog(sessionItems, count);

    picked.forEach((item, itemIndex) => {
      const difficulty = difficultyForPain(pain, itemIndex);
      const exercisePain =
        difficulty === 'painful' ? pain : Math.max(0, Math.min(10, pain - 2 + (itemIndex % 3)));
      const isLast = itemIndex === picked.length - 1;
      const isLatest = index === 0;
      const note =
        isLatest && isLast && options.latestNote
          ? options.latestNote
          : difficulty === 'painful'
            ? 'توقف المريض قبل إكمال آخر مجموعة بسبب الألم.'
            : '';

      state.exerciseLogs.push({
        id: crypto.randomUUID(),
        session_log_id: logId,
        patient_id: options.patientId,
        exercise_id: item.exercise_id,
        phase: item.phase,
        sets_prescribed: item.sets,
        sets_done: status === 'partial' && isLast ? Math.max(0, item.sets - 1) : item.sets,
        reps_prescribed: item.reps,
        reps_done: status === 'partial' && isLast ? Math.max(0, item.reps - 2) : item.reps,
        difficulty,
        pain_during: exercisePain,
        tags: difficulty === 'painful' ? ['pain'] : [],
        note,
        stopped_early: difficulty === 'painful',
        stop_reason: difficulty === 'painful' ? 'pain' : null,
        skipped: false,
        skip_reason: null,
        created_at: minutesAfter(startedAt, 5 + itemIndex * 3),
      });

      if (index === 0) {
        latestLogId = logId;
        latestExerciseId = item.exercise_id;
        if (note) latestNote = note;
      }
    });
  });

  if (options.redFlag) {
    state.redFlags.push({
      id: crypto.randomUUID(),
      patient_id: options.patientId,
      session_log_id: latestLogId,
      type: options.redFlag.type,
      details: options.redFlag.details,
      created_at: latestNote ? atDaysAgo(1, 10) : atDaysAgo(1, 9),
      seen_by_clinician: false,
    });
  }

  if (latestNote && latestExerciseId) {
    // A patient-authored note that shows up in the clinic inbox.
    state.notes.push({
      id: crypto.randomUUID(),
      patient_id: options.patientId,
      clinician_id: state.clinician.id,
      exercise_log_id: latestLogId,
      exercise_id: latestExerciseId,
      body: '',
      patient_note: latestNote,
      reviewed_at: null,
      created_at: atDaysAgo(1, 21),
    });
  }
}

function buildExtraPatientState(): {
  patients: Patient[];
  programs: Program[];
  sessions: Session[];
  sessionItems: SessionItem[];
  alertSettings: AlertSettings[];
} {
  const patients: Patient[] = [];
  const programs: Program[] = [];
  const sessions: Session[] = [];
  const sessionItems: SessionItem[] = [];
  const alertSettings: AlertSettings[] = [];

  const dailySession = DEMO_SESSIONS.find((session) => session.id === DEMO_SESSION_IDS.DAILY);
  const dailyItems = DEMO_SESSION_ITEMS.filter(
    (item) => item.session_id === DEMO_SESSION_IDS.DAILY,
  );

  for (const spec of EXTRA_PATIENTS) {
    patients.push({
      id: spec.id,
      clinician_id: DEMO_CLINICIAN.id,
      name: spec.name,
      phone: null,
      locale: 'ar',
      notes: spec.notes,
      whatsapp_number: DEMO_PATIENT.whatsapp_number,
      timezone: 'Africa/Cairo',
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      text_size: 'sm',
      numeral_style: 'western',
      consent_accepted_at: spec.createdAt,
      start_date: spec.startDate,
      created_at: spec.createdAt,
    });

    programs.push({
      id: spec.programId,
      patient_id: spec.id,
      clinician_id: DEMO_CLINICIAN.id,
      is_template: false,
      name_ar: 'البرنامج العلاجي المنزلي',
      name_en: 'Home Rehab Program',
      phase: 1,
      active: true,
      created_at: spec.createdAt,
    });

    if (dailySession) {
      sessions.push({
        ...clone(dailySession),
        id: spec.sessionId,
        program_id: spec.programId,
        target_minutes: 20,
        reminder_times: ['18:30'],
        order_index: 0,
      });
    }

    dailyItems.forEach((item, index) => {
      sessionItems.push({
        ...clone(item),
        id: `${spec.itemPrefix}-${String(index + 1).padStart(12, '0')}`,
        session_id: spec.sessionId,
      });
    });

    alertSettings.push({
      ...clone(DEMO_ALERT_SETTINGS),
      patient_id: spec.id,
    });
  }

  return { patients, programs, sessions, sessionItems, alertSettings };
}

function createInitialState(): ClinicDemoState {
  const extras = buildExtraPatientState();
  const state: ClinicDemoState = {
    version: STATE_VERSION,
    clinician: clone(DEMO_CLINICIAN),
    patients: [clone(DEMO_PATIENT), ...extras.patients],
    programs: [...clone(DEMO_PROGRAMS), ...extras.programs],
    sessions: [...clone(DEMO_SESSIONS), ...extras.sessions],
    sessionItems: [...clone(DEMO_SESSION_ITEMS), ...extras.sessionItems],
    exercises: clone(EXERCISES_SEED),
    sessionLogs: [],
    exerciseLogs: [],
    redFlags: [],
    notes: [],
    invites: [clone(DEMO_INVITE_TOKEN)],
    alertSettings: [clone(DEMO_ALERT_SETTINGS), ...extras.alertSettings],
  };

  addSessionHistory(state, {
    patientId: DEMO_PATIENT.id,
    sessionIds: [DEMO_SESSION_IDS.DAILY, DEMO_SESSION_IDS.WAKE_UP],
    days: [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 15, 17, 19, 21, 23, 26, 28],
    pain: [5, 4, 4, 5, 3, 4, 3, 2, 3, 2, 4, 3, 2, 2, 3, 2, 1, 2],
    partialDays: [7, 17],
    latestNote: 'التمرين كان أسهل من المرة اللي فاتت، والألم قل بعد الجلسة.',
    redFlag: {
      type: 'pain_increased',
      details: 'ارتفاع بسيط في ألم أسفل الظهر بعد جلسة الأمس (6/10).',
    },
  });

  addSessionHistory(state, {
    patientId: EXTRA_PATIENTS[0]!.id,
    sessionIds: [EXTRA_PATIENTS[0]!.sessionId],
    days: [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28],
    pain: [4, 4, 3, 3, 3, 2, 3, 2, 2, 3, 2, 2, 1, 2, 1, 1, 2],
  });

  addSessionHistory(state, {
    patientId: EXTRA_PATIENTS[1]!.id,
    sessionIds: [EXTRA_PATIENTS[1]!.sessionId],
    days: [2, 4, 7, 9, 12, 15, 18, 21, 24, 27],
    pain: [5, 6, 5, 6, 5, 4, 5, 6, 5, 4],
    partialDays: [12, 24],
    skippedDays: [9],
  });

  addSessionHistory(state, {
    patientId: EXTRA_PATIENTS[2]!.id,
    sessionIds: [EXTRA_PATIENTS[2]!.sessionId],
    days: [1, 7, 14, 21],
    pain: [8, 8, 7, 6],
    partialDays: [1],
    latestNote: 'التمرين الثالث بيوجعني جداً في الرقبة، أعمل إيه؟',
    redFlag: {
      type: 'painful_exercise',
      details: 'ألم رقبة 8/10 أثناء التمرين مع توقف مبكر — يحتاج مراجعة الخطة.',
    },
  });

  // A reviewed doctor note that already exists in the patient file.
  state.notes.push({
    id: crypto.randomUUID(),
    patient_id: DEMO_PATIENT.id,
    clinician_id: state.clinician.id,
    exercise_log_id: null,
    exercise_id: null,
    body: 'التزم بالتمارين الصباحية وقلل الجلوس الطويل، وراجعني لو الألم زاد عن 6/10.',
    patient_note: null,
    reviewed_at: atDaysAgo(3, 12),
    created_at: atDaysAgo(6, 12),
  });

  // A reviewed reply for Omar so the inbox shows both states.
  state.notes.push({
    id: crypto.randomUUID(),
    patient_id: EXTRA_PATIENTS[1]!.id,
    clinician_id: state.clinician.id,
    exercise_log_id: null,
    exercise_id: null,
    body: 'قلل مقاومة الباند درجة، ولو الألم زاد عن 6/10 توقف واستريح.',
    patient_note: 'خلصت الجلسة بس الكتف لسه بيتعبني بعد التمرين.',
    reviewed_at: atDaysAgo(5, 9),
    created_at: atDaysAgo(6, 20),
  });

  return state;
}

function readState(): ClinicDemoState {
  const stored = readJson<ClinicDemoState>(CLINIC_DEMO_STATE_KEY);
  if (
    stored &&
    stored.version === STATE_VERSION &&
    stored.clinician &&
    Array.isArray(stored.patients) &&
    Array.isArray(stored.programs) &&
    Array.isArray(stored.sessions) &&
    Array.isArray(stored.sessionItems) &&
    Array.isArray(stored.exercises) &&
    Array.isArray(stored.sessionLogs) &&
    Array.isArray(stored.exerciseLogs) &&
    Array.isArray(stored.redFlags) &&
    Array.isArray(stored.notes) &&
    Array.isArray(stored.invites) &&
    Array.isArray(stored.alertSettings)
  ) {
    return stored;
  }
  const seeded = createInitialState();
  writeJson(CLINIC_DEMO_STATE_KEY, seeded);
  return seeded;
}

function buildProgramBundle(state: ClinicDemoState, program: Program): ProgramBundle {
  const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
  const sessions = state.sessions
    .filter((session) => session.program_id === program.id)
    .sort((a, b) => a.order_index - b.order_index)
    .map((session) => {
      const items: SessionItemWithExercise[] = [];
      for (const item of state.sessionItems) {
        if (item.session_id !== session.id) continue;
        const exercise = exerciseById.get(item.exercise_id);
        if (!exercise) continue;
        items.push({ ...item, exercise });
      }
      return { ...session, items: sortPlanItemsByPhase(items) };
    });
  return { program: { ...program }, sessions };
}

function activeProgram(state: ClinicDemoState, patientId: string): Program | null {
  return (
    [...state.programs]
      .filter(
        (program) => program.patient_id === patientId && program.active && !program.is_template,
      )
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] ?? null
  );
}

function difficultyScore(difficulty: ExerciseLog['difficulty']): number | null {
  if (difficulty === 'easy') return 1;
  if (difficulty === 'good') return 2;
  if (difficulty === 'hard') return 3;
  if (difficulty === 'painful') return 4;
  return null;
}

function buildExerciseAnalytics(
  bundle: ProgramBundle | null,
  exerciseLogs: ExerciseLog[],
): ExerciseAnalyticsRow[] {
  if (!bundle) return [];
  const rows: ExerciseAnalyticsRow[] = [];
  const seenExerciseIds = new Set<string>();

  for (const item of bundle.sessions.flatMap((session) => session.items)) {
    if (seenExerciseIds.has(item.exercise_id)) continue;
    seenExerciseIds.add(item.exercise_id);

    const logs = exerciseLogs
      .filter((log) => log.exercise_id === item.exercise_id)
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const painValues = logs
      .map((log) => log.pain_during)
      .filter((value): value is number => typeof value === 'number');
    const difficultyValues = logs
      .map((log) => difficultyScore(log.difficulty))
      .filter((value): value is number => typeof value === 'number');
    const lastThree = painValues.slice(-3);
    const painRising =
      lastThree.length >= 2 &&
      (lastThree[lastThree.length - 1] ?? 0) > (lastThree[0] ?? 0) &&
      (lastThree[lastThree.length - 1] ?? 0) >= 4;
    const latestNoteLog = [...logs].reverse().find((log) => log.note.trim().length > 0);
    const lastLog = logs[logs.length - 1];

    rows.push({
      exercise_id: item.exercise_id,
      code: item.exercise.code,
      name_ar: item.exercise.name_ar,
      name_en: item.exercise.name_en,
      phase: item.phase,
      prescribed_sets: item.sets,
      prescribed_reps: item.reps,
      times_done: logs.filter((log) => !log.skipped).length,
      total_sets_done: logs.reduce((sum, log) => sum + log.sets_done, 0),
      total_reps_done: logs.reduce((sum, log) => sum + log.reps_done, 0),
      avg_difficulty_score:
        difficultyValues.length > 0
          ? Math.round(
              (difficultyValues.reduce((sum, value) => sum + value, 0) / difficultyValues.length) *
                10,
            ) / 10
          : null,
      avg_pain:
        painValues.length > 0
          ? Math.round(
              (painValues.reduce((sum, value) => sum + value, 0) / painValues.length) * 10,
            ) / 10
          : null,
      pain_trend: painValues.slice(-8),
      pain_rising: painRising,
      skipped_count: logs.filter((log) => log.skipped).length,
      stopped_early_count: logs.filter((log) => log.stopped_early).length,
      last_note: latestNoteLog ? latestNoteLog.note : null,
      last_logged_at: lastLog ? lastLog.created_at : null,
    });
  }

  return rows;
}

function blankExercise(code: string): Exercise {
  return {
    id: crypto.randomUUID(),
    code,
    name_ar: code,
    name_en: code,
    type: 'strength',
    body_area: [],
    suggested_phases: ['main'],
    primary_muscles: [],
    secondary_muscles: [],
    steps_ar: [],
    steps_en: [],
    goal_ar: '',
    goal_en: '',
    mistakes: [],
    breathing_ar: '',
    breathing_en: '',
    safety_ar: '',
    safety_en: '',
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 0,
    default_rest_sec: 30,
    default_tempo_up: 2,
    default_tempo_hold: 1,
    default_tempo_down: 2,
    default_time_based_sec: null,
    left_right: false,
    equipment: [],
    media: {
      tier: 'placeholder',
      video_mp4: null,
      video_webm: null,
      poster_webp: null,
      thumb_webp: null,
      frame_start: null,
      frame_peak: null,
      frame_alt: null,
      status: 'needs_media',
    },
    youtube: {
      url: null,
      title: null,
      channel: null,
      duration: null,
      language: null,
      why_chosen: '',
      differences: '',
      verified_at: null,
      status: 'UNVERIFIED',
      search_queries: [],
    },
    sources: [],
    discrepancies: [],
    animation_json: '',
    content_status: 'draft',
    media_status: 'needs_media',
    source_notes: '',
    created_by: null,
  };
}

export class LocalDemoClinicRepository implements ClinicRepository {
  readonly mode = 'demo-local' as const;
  private state: ClinicDemoState | null = null;

  private getState(): ClinicDemoState {
    if (!this.state) this.state = readState();
    return this.state;
  }

  private persist(): void {
    if (this.state) writeJson(CLINIC_DEMO_STATE_KEY, this.state);
  }

  private setStoredSession(session: ClinicianAuthSession | null): void {
    if (!session) {
      removeKey(CLINIC_DEMO_SESSION_KEY);
      return;
    }
    writeJson(CLINIC_DEMO_SESSION_KEY, session);
  }

  getStoredSession(): ClinicianAuthSession | null {
    const parsed = readJson<ClinicianAuthSession>(CLINIC_DEMO_SESSION_KEY);
    if (!parsed || parsed.role !== 'clinician' || !parsed.token || !parsed.clinician_id) {
      return null;
    }
    return parsed;
  }

  private startSession(clinician: ClinicianProfile): ClinicianAuthSession {
    const session: ClinicianAuthSession = {
      token: CLINIC_DEMO_TOKEN,
      role: 'clinician',
      clinician_id: clinician.id,
      clinician,
    };
    this.setStoredSession(session);
    return session;
  }

  async signInWithEmail(email: string, password: string): Promise<ClinicianAuthSession> {
    const normalized = email.trim().toLowerCase();
    if (normalized !== DEMO_CLINICIAN_EMAIL.toLowerCase() || password !== DEMO_CLINICIAN_PASSWORD) {
      throw new Error('Invalid email or password');
    }
    return this.startSession(this.getState().clinician);
  }

  async signInWithDemoMagicLink(): Promise<ClinicianAuthSession> {
    return this.startSession(this.getState().clinician);
  }

  async signOut(): Promise<void> {
    this.setStoredSession(null);
  }

  async getSettings(): Promise<ClinicianProfile> {
    return { ...this.getState().clinician };
  }

  async updateSettings(
    patch: Partial<
      Pick<ClinicianProfile, 'display_name' | 'clinic_name' | 'whatsapp_number' | 'locale'>
    >,
  ): Promise<ClinicianProfile> {
    const state = this.getState();
    state.clinician = { ...state.clinician, ...patch };
    this.persist();
    const session = this.getStoredSession();
    if (session) {
      this.setStoredSession({ ...session, clinician: state.clinician });
    }
    return { ...state.clinician };
  }

  async listPatients(): Promise<PatientSummary[]> {
    const state = this.getState();
    const now = Date.now();
    const day7 = now - 7 * 86_400_000;
    const day30 = now - 30 * 86_400_000;

    return [...state.patients]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((patient) => {
        const logs = state.sessionLogs
          .filter((log) => log.patient_id === patient.id)
          .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
        const completed7d = new Set(
          logs
            .filter((log) => log.status === 'completed' && Date.parse(log.started_at) >= day7)
            .map((log) => log.started_at.slice(0, 10)),
        ).size;
        const completed30d = new Set(
          logs
            .filter((log) => log.status === 'completed' && Date.parse(log.started_at) >= day30)
            .map((log) => log.started_at.slice(0, 10)),
        ).size;
        const lastPain = logs.find((log) => log.pain_score !== null)?.pain_score ?? null;
        const lastActive = logs[0]?.completed_at ?? logs[0]?.started_at ?? null;
        const unseenFlags = state.redFlags.filter(
          (flag) => flag.patient_id === patient.id && !flag.seen_by_clinician,
        ).length;
        const program = activeProgram(state, patient.id);

        return {
          patient: { ...patient },
          adherence_7d_pct: Math.min(100, Math.round((completed7d / 7) * 100)),
          adherence_30d_pct: Math.min(100, Math.round((completed30d / 30) * 100)),
          last_pain_score: lastPain,
          last_active_at: lastActive,
          unseen_red_flags_count: unseenFlags,
          needs_attention: unseenFlags > 0 || (lastPain !== null && lastPain >= 7),
          active_program_name_ar: program?.name_ar ?? null,
          active_program_name_en: program?.name_en ?? null,
        };
      });
  }

  private createInvite(patientId: string): { invite: InviteToken; rawToken: string } {
    const state = this.getState();
    const now = new Date().toISOString();
    const rawToken = `DEMO-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
    const invite: InviteToken = {
      id: crypto.randomUUID(),
      patient_id: patientId,
      clinician_id: state.clinician.id,
      token_hash: `demo-local:${rawToken}`,
      preview_token: rawToken,
      expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
      revoked_at: null,
      redeemed_at: null,
      attempts: 0,
      created_at: now,
    };
    state.invites.push(invite);
    this.persist();
    return { invite: { ...invite }, rawToken };
  }

  async createPatientWithInvite(input: CreatePatientInput): Promise<{
    patient: Patient;
    invite: InviteToken;
    rawToken: string;
  }> {
    const state = this.getState();
    const now = new Date().toISOString();
    const patient: Patient = {
      id: crypto.randomUUID(),
      clinician_id: state.clinician.id,
      name: input.name || 'Patient',
      phone: input.phone,
      locale: input.locale,
      notes: input.notes,
      whatsapp_number: input.whatsapp_number,
      timezone: 'Africa/Cairo',
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      text_size: 'sm',
      numeral_style: 'western',
      consent_accepted_at: null,
      start_date: input.start_date || now.slice(0, 10),
      created_at: now,
    };
    state.patients.push(patient);
    state.alertSettings.push({ ...clone(DEMO_ALERT_SETTINGS), patient_id: patient.id });
    const { invite, rawToken } = this.createInvite(patient.id);
    return { patient: { ...patient }, invite, rawToken };
  }

  async generateInvite(patientId: string): Promise<{ invite: InviteToken; rawToken: string }> {
    const state = this.getState();
    if (!state.patients.some((patient) => patient.id === patientId)) {
      throw new Error('Patient not found');
    }
    return this.createInvite(patientId);
  }

  async revokeInvite(inviteId: string): Promise<void> {
    const state = this.getState();
    state.invites = state.invites.map((invite) =>
      invite.id === inviteId ? { ...invite, revoked_at: new Date().toISOString() } : invite,
    );
    this.persist();
  }

  async listInvites(patientId: string): Promise<InviteToken[]> {
    return this.getState()
      .invites.filter((invite) => invite.patient_id === patientId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((invite) => ({ ...invite }));
  }

  async getPatientDetail(patientId: string): Promise<{
    patient: Patient;
    program: ProgramBundle | null;
    sessionLogs: SessionLog[];
    exerciseLogs: ExerciseLog[];
    exerciseAnalytics: ExerciseAnalyticsRow[];
    redFlags: RedFlag[];
    notes: ClinicianNote[];
    alertSettings: AlertSettings;
    invites: InviteToken[];
  }> {
    const state = this.getState();
    const patient = state.patients.find((item) => item.id === patientId);
    if (!patient) throw new Error('Patient not found');

    const program = activeProgram(state, patientId);
    const bundle = program ? buildProgramBundle(state, program) : null;
    const sessionLogs = state.sessionLogs
      .filter((log) => log.patient_id === patientId)
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
      .map((log) => ({ ...log }));
    const exerciseLogs = state.exerciseLogs
      .filter((log) => log.patient_id === patientId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((log) => ({ ...log }));
    const redFlags = state.redFlags
      .filter((flag) => flag.patient_id === patientId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((flag) => ({ ...flag }));
    const notes = state.notes
      .filter((note) => note.patient_id === patientId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((note) => ({ ...note }));
    const alertSettings = state.alertSettings.find(
      (settings) => settings.patient_id === patientId,
    ) ?? {
      ...clone(DEMO_ALERT_SETTINGS),
      patient_id: patientId,
    };
    const invites = await this.listInvites(patientId);

    return {
      patient: { ...patient },
      program: bundle,
      sessionLogs,
      exerciseLogs,
      exerciseAnalytics: buildExerciseAnalytics(bundle, exerciseLogs),
      redFlags,
      notes,
      alertSettings: { ...alertSettings },
      invites,
    };
  }

  async savePatientPlan(input: SaveProgramPlanInput): Promise<ProgramBundle> {
    const state = this.getState();
    if (!state.patients.some((patient) => patient.id === input.patient_id)) {
      throw new Error('Patient not found');
    }

    const now = new Date().toISOString();
    state.programs = state.programs.map((program) =>
      program.patient_id === input.patient_id && !program.is_template
        ? { ...program, active: false }
        : program,
    );

    const program: Program = {
      id: crypto.randomUUID(),
      patient_id: input.patient_id,
      clinician_id: state.clinician.id,
      is_template: false,
      name_ar: input.name_ar,
      name_en: input.name_en,
      phase: input.phase,
      active: true,
      created_at: now,
    };
    state.programs.push(program);

    input.sessions.forEach((sessionInput, sessionIndex) => {
      const sessionId = crypto.randomUUID();
      const sortedItems = sortPlanItemsByPhase(sessionInput.items);
      const session: Session = {
        id: sessionId,
        program_id: program.id,
        name_ar: sessionInput.name_ar,
        name_en: sessionInput.name_en,
        habit_cue_ar: sessionInput.habit_cue_ar,
        habit_cue_en: sessionInput.habit_cue_en,
        days_of_week: sessionInput.days_of_week,
        reminder_times: sessionInput.reminder_times,
        target_minutes: sessionInput.target_minutes,
        short_version_exercise_ids: sortedItems
          .filter((item) => item.short_version)
          .map((item) => item.exercise_id),
        order_index: sessionIndex,
      };
      state.sessions.push(session);

      sortedItems.forEach((item, itemIndex) => {
        state.sessionItems.push({
          id: crypto.randomUUID(),
          session_id: sessionId,
          exercise_id: item.exercise_id,
          phase: item.phase,
          order_index: itemIndex,
          sets: item.sets,
          reps: item.reps,
          hold_sec: item.hold_sec,
          rest_sec: item.rest_sec,
          time_based_sec: item.time_based_sec,
          side_mode: item.side_mode,
          tempo_up: item.tempo_up,
          tempo_hold: item.tempo_hold,
          tempo_down: item.tempo_down,
          notes_ar: item.notes_ar,
          notes_en: item.notes_en,
          short_version: item.short_version,
        });
      });
    });

    this.persist();
    return buildProgramBundle(state, program);
  }

  private cloneProgram(
    state: ClinicDemoState,
    source: ProgramBundle,
    options: { patientId: string | null; isTemplate: boolean; nameAr?: string; nameEn?: string },
  ): ProgramBundle {
    const program: Program = {
      id: crypto.randomUUID(),
      patient_id: options.patientId,
      clinician_id: state.clinician.id,
      is_template: options.isTemplate,
      name_ar: options.nameAr ?? source.program.name_ar,
      name_en: options.nameEn ?? source.program.name_en,
      phase: source.program.phase,
      active: true,
      created_at: new Date().toISOString(),
    };
    state.programs.push(program);

    source.sessions.forEach((sourceSession, sessionIndex) => {
      const sessionId = crypto.randomUUID();
      const sortedItems = sortPlanItemsByPhase(sourceSession.items);
      state.sessions.push({
        id: sessionId,
        program_id: program.id,
        name_ar: sourceSession.name_ar,
        name_en: sourceSession.name_en,
        habit_cue_ar: sourceSession.habit_cue_ar,
        habit_cue_en: sourceSession.habit_cue_en,
        days_of_week: [...sourceSession.days_of_week],
        reminder_times: [...sourceSession.reminder_times],
        target_minutes: sourceSession.target_minutes,
        short_version_exercise_ids: sortedItems
          .filter((item) => item.short_version)
          .map((item) => item.exercise_id),
        order_index: sessionIndex,
      });

      sortedItems.forEach((item, itemIndex) => {
        state.sessionItems.push({
          id: crypto.randomUUID(),
          session_id: sessionId,
          exercise_id: item.exercise_id,
          phase: item.phase,
          order_index: itemIndex,
          sets: item.sets,
          reps: item.reps,
          hold_sec: item.hold_sec,
          rest_sec: item.rest_sec,
          time_based_sec: item.time_based_sec,
          side_mode: item.side_mode,
          tempo_up: item.tempo_up,
          tempo_hold: item.tempo_hold,
          tempo_down: item.tempo_down,
          notes_ar: item.notes_ar,
          notes_en: item.notes_en,
          short_version: item.short_version,
        });
      });
    });

    return buildProgramBundle(state, program);
  }

  async copyPlanFromPatient(
    sourcePatientId: string,
    targetPatientId: string,
  ): Promise<ProgramBundle> {
    const state = this.getState();
    if (!state.patients.some((patient) => patient.id === targetPatientId)) {
      throw new Error('Patient not found');
    }
    const sourceProgram = activeProgram(state, sourcePatientId);
    if (!sourceProgram) throw new Error('Source patient has no active program');
    const sourceBundle = buildProgramBundle(state, sourceProgram);

    state.programs = state.programs.map((program) =>
      program.patient_id === targetPatientId && !program.is_template
        ? { ...program, active: false }
        : program,
    );
    const copied = this.cloneProgram(state, sourceBundle, {
      patientId: targetPatientId,
      isTemplate: false,
    });
    this.persist();
    return copied;
  }

  async listTemplates(): Promise<ProgramBundle[]> {
    const state = this.getState();
    return [...state.programs]
      .filter((program) => program.is_template)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((program) => buildProgramBundle(state, program));
  }

  async saveAsTemplate(programId: string, nameAr: string, nameEn: string): Promise<ProgramBundle> {
    const state = this.getState();
    const sourceProgram = state.programs.find((program) => program.id === programId);
    if (!sourceProgram) throw new Error('Source program not found');
    const template = this.cloneProgram(state, buildProgramBundle(state, sourceProgram), {
      patientId: null,
      isTemplate: true,
      nameAr,
      nameEn,
    });
    this.persist();
    return template;
  }

  async listExercises(): Promise<Exercise[]> {
    return [...this.getState().exercises]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((exercise) => clone(exercise));
  }

  async upsertExercise(exercise: Partial<Exercise> & { code: string }): Promise<Exercise> {
    const state = this.getState();
    const code = exercise.code.trim().toUpperCase();
    if (!code) throw new Error('Exercise code required');
    const existing = state.exercises.find((item) => item.code === code);
    const merged: Exercise = {
      ...(existing ? clone(existing) : blankExercise(code)),
      ...exercise,
      code,
      id: existing?.id ?? crypto.randomUUID(),
      created_by: existing?.created_by ?? state.clinician.id,
    };
    if (existing) {
      state.exercises = state.exercises.map((item) => (item.id === existing.id ? merged : item));
    } else {
      state.exercises.push(merged);
    }
    this.persist();
    return clone(merged);
  }

  async uploadExerciseMedia(
    code: string,
    kind: ExerciseMediaKind,
    dataBase64: string,
  ): Promise<Exercise> {
    const state = this.getState();
    const normalizedCode = code.trim().toUpperCase();
    const exercise = state.exercises.find((item) => item.code === normalizedCode);
    if (!exercise) throw new Error('Exercise not found');
    if (!dataBase64) throw new Error('Invalid media data');

    const media = { ...exercise.media };
    if (kind === 'poster') {
      media.poster_webp = dataBase64;
      media.thumb_webp = dataBase64;
    }
    if (kind === 'frame_start') media.frame_start = dataBase64;
    if (kind === 'frame_peak') media.frame_peak = dataBase64;
    if (kind === 'video_mp4') {
      media.video_mp4 = dataBase64;
      media.tier = 'video';
    }
    if (kind === 'video_webm') {
      media.video_webm = dataBase64;
      media.tier = 'video';
    }

    const hasFrames = Boolean(media.frame_start && media.frame_peak);
    const hasVideo = Boolean(media.video_mp4 || media.video_webm);
    if (!hasVideo && hasFrames) media.tier = 'frame_pair';
    const status = hasVideo || hasFrames ? 'has_media' : exercise.media_status;
    media.status = status;

    const updated: Exercise = { ...exercise, media, media_status: status };
    state.exercises = state.exercises.map((item) => (item.id === exercise.id ? updated : item));
    this.persist();
    return clone(updated);
  }

  async markRedFlagSeen(flagId: string): Promise<void> {
    const state = this.getState();
    state.redFlags = state.redFlags.map((flag) =>
      flag.id === flagId ? { ...flag, seen_by_clinician: true } : flag,
    );
    this.persist();
  }

  async replyToNote(input: {
    patient_id: string;
    exercise_log_id?: string | null;
    exercise_id?: string | null;
    patient_note?: string | null;
    body: string;
    visible_to_patient?: boolean;
  }): Promise<ClinicianNote> {
    const state = this.getState();
    const now = new Date().toISOString();
    const note: ClinicianNote = {
      id: crypto.randomUUID(),
      patient_id: input.patient_id,
      clinician_id: state.clinician.id,
      exercise_log_id: input.exercise_log_id ?? null,
      exercise_id: input.exercise_id ?? null,
      body: input.body,
      patient_note: input.patient_note ?? null,
      reviewed_at: now,
      created_at: now,
    };
    state.notes.push(note);
    this.persist();
    return { ...note };
  }

  async markNoteReviewed(noteId: string): Promise<ClinicianNote> {
    const state = this.getState();
    const index = state.notes.findIndex((note) => note.id === noteId);
    const existing = state.notes[index];
    if (!existing) throw new Error('Note not found');
    const updated: ClinicianNote = {
      ...existing,
      reviewed_at: new Date().toISOString(),
    };
    state.notes[index] = updated;
    this.persist();
    return { ...updated };
  }

  async updateAlertSettings(settings: AlertSettings): Promise<AlertSettings> {
    const state = this.getState();
    const existing = state.alertSettings.some((item) => item.patient_id === settings.patient_id);
    if (existing) {
      state.alertSettings = state.alertSettings.map((item) =>
        item.patient_id === settings.patient_id ? { ...settings } : item,
      );
    } else {
      state.alertSettings.push({ ...settings });
    }
    this.persist();
    return { ...settings };
  }

  async listInboxNotes(): Promise<Array<ClinicianNote & { patient_name: string }>> {
    const state = this.getState();
    const patientNameById = new Map(state.patients.map((patient) => [patient.id, patient.name]));
    return [...state.notes]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((note) => ({
        ...note,
        patient_name: patientNameById.get(note.patient_id) ?? 'Patient',
      }));
  }
}
