import type {
  ApprovalStatus,
  Exercise,
  ExerciseLog,
  InviteToken,
  Locale,
  Patient,
  PatientDataExport,
  PatientMessage,
  PatientSummary,
  Profile,
  ProgramBundle,
  PushSubscriptionRecord,
  RedFlag,
  Session,
  SessionItem,
  SessionLog,
  UserPreferences,
} from '@/types/domain';

export interface AuthSession {
  user_id: string;
  role: 'patient' | 'therapist';
  patient_id: string | null;
  therapist_id: string | null;
  display_name: string;
}

export interface CreatePatientInput {
  name: string;
  phone: string | null;
  locale: Locale;
  whatsapp_number: string;
  notes: string;
  start_date: string;
  timezone?: string;
}

export interface SaveProgramInput {
  id?: string;
  patient_id: string | null;
  is_template: boolean;
  name_ar: string;
  name_en: string;
  phase: number;
  active: boolean;
  sessions: Array<
    Omit<Session, 'id' | 'program_id'> & {
      id?: string;
      items: Array<Omit<SessionItem, 'id' | 'session_id'> & { id?: string }>;
    }
  >;
}

export interface SaveExerciseInput extends Omit<Exercise, 'id' | 'created_at' | 'updated_at'> {
  id?: string;
}

export interface CompleteSessionInput {
  session_log: Omit<SessionLog, 'id'>;
  exercise_logs: Array<Omit<ExerciseLog, 'id' | 'session_log_id'>>;
  red_flag?: Omit<RedFlag, 'id' | 'session_log_id' | 'created_at' | 'seen_by_therapist'>;
}

export interface AppRepository {
  readonly mode: 'local' | 'supabase';

  // Auth & Invite
  getCurrentAuthSession(): Promise<AuthSession | null>;
  signInWithDemoPatient(): Promise<AuthSession>;
  signInAsTherapistDemo(): Promise<AuthSession>;
  redeemInviteToken(rawToken: string): Promise<AuthSession>;
  signOut(): Promise<void>;
  acceptConsent(patientId: string): Promise<void>;
  getProfile(userId: string): Promise<Profile | null>;

  // Patient Today & Logs
  getPatient(patientId: string): Promise<Patient | null>;
  updatePatientSettings(
    patientId: string,
    patch: Partial<
      Pick<
        Patient,
        'locale' | 'text_size' | 'numeral_style' | 'quiet_hours_start' | 'quiet_hours_end'
      >
    >,
  ): Promise<Patient>;
  getActiveProgramBundle(patientId: string): Promise<ProgramBundle | null>;
  getSessionLogs(patientId: string, limitDays?: number): Promise<SessionLog[]>;
  getExerciseLogs(sessionLogId: string): Promise<ExerciseLog[]>;
  saveSessionCompletion(input: CompleteSessionInput): Promise<SessionLog>;
  updateSessionReminderTimes(sessionId: string, reminderTimes: string[]): Promise<void>;

  // Push & Messages
  savePushSubscription(
    patientId: string,
    sub: Omit<PushSubscriptionRecord, 'id' | 'patient_id' | 'created_at'>,
  ): Promise<void>;
  getMessages(patientId: string): Promise<PatientMessage[]>;
  logMessage(msg: Omit<PatientMessage, 'id' | 'created_at'>): Promise<PatientMessage>;

  // Privacy Export & Delete
  exportPatientData(patientId: string): Promise<PatientDataExport>;
  deletePatientData(patientId: string): Promise<void>;

  // Preferences (device-local)
  getUserPreferences(): Promise<UserPreferences>;
  saveUserPreferences(patch: Partial<UserPreferences>): Promise<UserPreferences>;

  // Therapist Dashboard
  listTherapistPatients(therapistId: string): Promise<PatientSummary[]>;
  createPatientWithInvite(
    therapistId: string,
    input: CreatePatientInput,
  ): Promise<{ patient: Patient; invite: InviteToken; rawToken: string }>;
  generateInviteToken(
    therapistId: string,
    patientId: string,
  ): Promise<{ invite: InviteToken; rawToken: string }>;
  revokeInviteToken(inviteId: string): Promise<void>;
  listInviteTokens(patientId: string): Promise<InviteToken[]>;
  getPatientPrograms(patientId: string): Promise<ProgramBundle[]>;
  listTemplates(therapistId: string): Promise<ProgramBundle[]>;
  /** Single active program invariant: when input.active && !input.is_template && input.patient_id, deactivates prior active non-template programs for that patient_id. */
  saveProgramBundle(therapistId: string, input: SaveProgramInput): Promise<ProgramBundle>;
  /** Clones program with phase + 1, active: true, and deactivates prior active non-template programs for that patient_id. */
  duplicateAsNextPhase(programId: string, patientId: string): Promise<ProgramBundle>;

  // Red Flags
  listRedFlags(patientId?: string): Promise<RedFlag[]>;
  markRedFlagSeen(redFlagId: string): Promise<void>;

  // Exercise Library
  listExercises(includeDrafts?: boolean): Promise<Exercise[]>;
  getExerciseById(exerciseId: string): Promise<Exercise | null>;
  saveExercise(input: SaveExerciseInput): Promise<Exercise>;
  setExerciseStatus(exerciseId: string, status: ApprovalStatus): Promise<Exercise>;
  uploadExerciseVideo(exerciseId: string, file: File): Promise<string>;
}
