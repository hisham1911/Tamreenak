import type {
  AlertSettings,
  ClinicianNote,
  ClinicianProfile,
  Exercise,
  ExerciseAnalyticsRow,
  ExerciseLog,
  InviteToken,
  Patient,
  PatientPreferences,
  PatientProfileBundle,
  PatientSummary,
  ProgramBundle,
  RedFlag,
  SessionItem,
  SessionLog,
  SessionLogStatus,
  SkipReason,
  FeelingScore,
  ExerciseDifficulty,
  Locale,
} from './types.ts';
import type { SessionPhase } from './phases.ts';

export interface PatientAuthSession {
  token: string;
  role: 'patient';
  patient_id: string;
}

export interface ClinicianAuthSession {
  token: string;
  role: 'clinician';
  clinician_id: string;
  clinician: ClinicianProfile;
}

export interface CompleteSessionInput {
  session_id: string;
  started_at: string;
  completed_at: string;
  status: SessionLogStatus;
  skip_reason?: SkipReason | null;
  used_short_version: boolean;
  pain_score?: number | null;
  feeling?: FeelingScore | null;
  note?: string;
}

export interface SaveExerciseLogInput {
  session_log_id: string;
  exercise_id: string;
  phase: SessionPhase;
  sets_prescribed: number;
  sets_done: number;
  reps_prescribed: number;
  reps_done: number;
  difficulty: ExerciseDifficulty | null;
  pain_during: number | null;
  tags: string[];
  note: string;
  stopped_early: boolean;
  stop_reason: string | null;
  skipped: boolean;
  skip_reason: string | null;
}

/**
 * Strictly patient-scoped repository contract.
 * Contains ZERO clinician-management or cross-patient methods.
 */
export interface PatientRepository {
  readonly mode: 'dev-api' | 'supabase' | 'demo-local';
  getStoredSession(): PatientAuthSession | null;
  redeemInvite(
    token: string,
  ): Promise<{ session: PatientAuthSession; profile: PatientProfileBundle }>;
  signOut(): Promise<void>;
  getProfileBundle(): Promise<PatientProfileBundle>;
  acceptConsent(): Promise<Patient>;
  updatePreferences(patch: Partial<PatientPreferences>): Promise<PatientPreferences>;
  getActiveProgramBundle(): Promise<ProgramBundle | null>;
  getSessionLogs(limit?: number): Promise<SessionLog[]>;
  getExerciseLogs(limit?: number): Promise<ExerciseLog[]>;
  saveSessionLog(input: CompleteSessionInput): Promise<SessionLog>;
  saveExerciseLog(input: SaveExerciseLogInput): Promise<ExerciseLog>;
  createRedFlag(input: {
    session_log_id: string | null;
    type: RedFlag['type'];
    details: string;
  }): Promise<RedFlag>;
  exportMyData(): Promise<Record<string, unknown>>;
  deleteMyData(): Promise<void>;
}

export interface CreatePatientInput {
  name: string;
  phone: string | null;
  whatsapp_number: string;
  locale: Locale;
  notes: string;
  start_date: string;
}

export interface SaveProgramPlanInput {
  patient_id: string;
  name_ar: string;
  name_en: string;
  phase: number;
  sessions: Array<{
    id?: string;
    name_ar: string;
    name_en: string;
    habit_cue_ar: string;
    habit_cue_en: string;
    days_of_week: number[];
    reminder_times: string[];
    target_minutes: number;
    items: Array<Omit<SessionItem, 'id' | 'session_id'> & { id?: string }>;
  }>;
}

/**
 * Strictly clinician-scoped repository contract for `apps/clinic`.
 */
export interface ClinicRepository {
  readonly mode: 'dev-api' | 'supabase' | 'demo-local';
  getStoredSession(): ClinicianAuthSession | null;
  signInWithEmail(email: string, password: string): Promise<ClinicianAuthSession>;
  signInWithDemoMagicLink(): Promise<ClinicianAuthSession>;
  signOut(): Promise<void>;
  getSettings(): Promise<ClinicianProfile>;
  updateSettings(
    patch: Partial<
      Pick<ClinicianProfile, 'display_name' | 'clinic_name' | 'whatsapp_number' | 'locale'>
    >,
  ): Promise<ClinicianProfile>;
  listPatients(): Promise<PatientSummary[]>;
  createPatientWithInvite(input: CreatePatientInput): Promise<{
    patient: Patient;
    invite: InviteToken;
    rawToken: string;
  }>;
  generateInvite(patientId: string): Promise<{ invite: InviteToken; rawToken: string }>;
  revokeInvite(inviteId: string): Promise<void>;
  listInvites(patientId: string): Promise<InviteToken[]>;
  getPatientDetail(patientId: string): Promise<{
    patient: Patient;
    program: ProgramBundle | null;
    sessionLogs: SessionLog[];
    exerciseLogs: ExerciseLog[];
    exerciseAnalytics: ExerciseAnalyticsRow[];
    redFlags: RedFlag[];
    notes: ClinicianNote[];
    alertSettings: AlertSettings;
    invites: InviteToken[];
  }>;
  savePatientPlan(input: SaveProgramPlanInput): Promise<ProgramBundle>;
  copyPlanFromPatient(sourcePatientId: string, targetPatientId: string): Promise<ProgramBundle>;
  listTemplates(): Promise<ProgramBundle[]>;
  saveAsTemplate(programId: string, nameAr: string, nameEn: string): Promise<ProgramBundle>;
  listExercises(): Promise<Exercise[]>;
  upsertExercise(exercise: Partial<Exercise> & { code: string }): Promise<Exercise>;
  markRedFlagSeen(flagId: string): Promise<void>;
  replyToNote(input: {
    patient_id: string;
    exercise_log_id?: string | null;
    exercise_id?: string | null;
    patient_note?: string | null;
    body: string;
    visible_to_patient?: boolean;
  }): Promise<ClinicianNote>;
  markNoteReviewed(noteId: string): Promise<ClinicianNote>;
  updateAlertSettings(settings: AlertSettings): Promise<AlertSettings>;
  listInboxNotes(): Promise<Array<ClinicianNote & { patient_name: string }>>;
}
