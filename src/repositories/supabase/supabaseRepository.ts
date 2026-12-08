import { DEMO_INVITE_CODE } from '@/data/catalog/exercises.seed';
import { DEFAULT_USER_PREFERENCES } from '@/repositories/local/indexedDbRepository';
import type {
  AppRepository,
  AuthSession,
  CompleteSessionInput,
  CreatePatientInput,
  SaveExerciseInput,
  SaveProgramInput,
} from '@/repositories/types';
import type {
  ApprovalStatus,
  BodyArea,
  EquipmentType,
  Exercise,
  ExerciseLog,
  ExerciseSide,
  ExerciseType,
  FeelingScore,
  InviteToken,
  Locale,
  MessageChannel,
  MessageDirection,
  MuscleId,
  NumeralStyle,
  Patient,
  PatientDataExport,
  PatientMessage,
  PatientSummary,
  Profile,
  ProgramBundle,
  PushSubscriptionRecord,
  RedFlag,
  RedFlagType,
  SessionItem,
  SessionLog,
  SessionLogStatus,
  SessionWithItems,
  SkipReason,
  TextSizePreset,
  UserPreferences,
  UserRole,
} from '@/types/domain';
import { getSupabaseClient } from './client';

const PREFS_STORAGE_KEY = 'tamreenak_user_preferences';
const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

interface ProfileRow {
  id: string;
  role: UserRole;
  name: string;
  phone: string | null;
  locale: Locale;
  created_at: string;
}

interface PatientRow {
  id: string;
  therapist_id: string;
  profile_id: string | null;
  name: string;
  phone: string | null;
  locale: Locale;
  notes: string;
  whatsapp_number: string;
  timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  text_size: TextSizePreset;
  numeral_style: NumeralStyle;
  consent_accepted_at: string | null;
  start_date: string;
  created_at: string;
}

interface InviteTokenRow {
  id: string;
  patient_id: string;
  therapist_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  redeemed_at: string | null;
  attempts: number;
  last_attempt_at: string | null;
  created_at: string;
}

interface ExerciseRow {
  id: string;
  code: string;
  created_by: string | null;
  name_ar: string;
  name_en: string;
  type: ExerciseType;
  body_area: BodyArea[];
  steps_ar: string[];
  steps_en: string[];
  goal_ar: string;
  goal_en: string;
  muscles: MuscleId[];
  mistakes_ar: string[];
  mistakes_en: string[];
  breathing_ar: string;
  breathing_en: string;
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  tempo: string;
  left_right: boolean;
  equipment: EquipmentType[];
  animation_json: unknown;
  video_url: string | null;
  status: ApprovalStatus;
  source_notes: string;
  created_at: string;
  updated_at: string;
}

interface ProgramRow {
  id: string;
  patient_id: string | null;
  therapist_id: string;
  is_template: boolean;
  name_ar: string;
  name_en: string;
  phase: number;
  active: boolean;
  created_at: string;
}

interface SessionRow {
  id: string;
  program_id: string;
  name_ar: string;
  name_en: string;
  habit_cue_ar: string;
  habit_cue_en: string;
  days_of_week: number[];
  reminder_times: string[];
  target_minutes: number;
  short_version_exercise_ids: string[];
  order_index: number;
}

interface SessionItemRow {
  id: string;
  session_id: string;
  exercise_id: string;
  order_index: number;
  sets: number;
  reps: number;
  hold_sec: number;
  rest_sec: number;
  side: ExerciseSide;
  duration_override_sec: number | null;
  notes_ar: string;
  notes_en: string;
}

interface SessionLogRow {
  id: string;
  patient_id: string;
  session_id: string;
  started_at: string;
  completed_at: string | null;
  status: SessionLogStatus;
  skip_reason: SkipReason | null;
  used_short_version: boolean;
  pain_score: number | null;
  feeling: FeelingScore | null;
  note: string;
}

interface ExerciseLogRow {
  id: string;
  session_log_id: string;
  exercise_id: string;
  sets_done: number;
  reps_done: number;
  stopped_reason: string | null;
}

interface RedFlagRow {
  id: string;
  patient_id: string;
  session_log_id: string | null;
  type: RedFlagType;
  details: string;
  created_at: string;
  seen_by_therapist: boolean;
}

interface PatientMessageRow {
  id: string;
  patient_id: string;
  therapist_id: string;
  direction: MessageDirection;
  channel: MessageChannel;
  body: string;
  created_at: string;
}

interface RedeemInviteResponse {
  token_hash: string;
  email: string;
  patient_id: string;
}

function mapPatientRow(row: PatientRow): Patient {
  return {
    ...row,
    quiet_hours_start: row.quiet_hours_start.slice(0, 5),
    quiet_hours_end: row.quiet_hours_end.slice(0, 5),
  };
}

function mapExerciseRow(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    code: row.code,
    name_ar: row.name_ar,
    name_en: row.name_en,
    type: row.type,
    body_area: row.body_area,
    steps_ar: row.steps_ar,
    steps_en: row.steps_en,
    goal_ar: row.goal_ar,
    goal_en: row.goal_en,
    muscles: row.muscles,
    mistakes_ar: row.mistakes_ar,
    mistakes_en: row.mistakes_en,
    breathing_ar: row.breathing_ar,
    breathing_en: row.breathing_en,
    default_sets: row.default_sets,
    default_reps: row.default_reps,
    default_hold_sec: row.default_hold_sec,
    default_rest_sec: row.default_rest_sec,
    tempo: row.tempo,
    left_right: row.left_right,
    equipment: row.equipment,
    animation_json:
      typeof row.animation_json === 'string'
        ? row.animation_json
        : JSON.stringify(row.animation_json),
    video_url: row.video_url,
    status: row.status,
    source_notes: row.source_notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateRawToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length] ?? 'A').join('');
  return `TMR-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

function toLocalDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class SupabaseRepository implements AppRepository {
  readonly mode = 'supabase' as const;

  private get client() {
    return getSupabaseClient();
  }

  private async assembleProgramBundle(program: ProgramRow): Promise<ProgramBundle> {
    const { data: sessionRows, error: sessError } = await this.client
      .from('sessions')
      .select('*')
      .eq('program_id', program.id)
      .order('order_index', { ascending: true });

    if (sessError) throw sessError;

    const sessions = (sessionRows ?? []) as SessionRow[];
    if (sessions.length === 0) {
      return { program, sessions: [] };
    }

    const sessionIds = sessions.map((s) => s.id);
    const { data: itemRows, error: itemError } = await this.client
      .from('session_items')
      .select('*')
      .in('session_id', sessionIds)
      .order('order_index', { ascending: true });

    if (itemError) throw itemError;

    const items = (itemRows ?? []) as SessionItemRow[];
    const exerciseIds = Array.from(new Set(items.map((i) => i.exercise_id)));

    const exerciseMap = new Map<string, Exercise>();
    if (exerciseIds.length > 0) {
      const { data: exerciseRows, error: exError } = await this.client
        .from('exercises')
        .select('*')
        .in('id', exerciseIds);

      if (exError) throw exError;
      for (const row of (exerciseRows ?? []) as ExerciseRow[]) {
        exerciseMap.set(row.id, mapExerciseRow(row));
      }
    }

    const sessionsWithItems: SessionWithItems[] = sessions.map((session) => {
      const sessionItems = items
        .filter((item) => item.session_id === session.id)
        .map((item) => {
          const exercise = exerciseMap.get(item.exercise_id);
          if (!exercise) return null;
          return { ...item, exercise };
        })
        .filter((item): item is SessionItem & { exercise: Exercise } => item !== null);

      return {
        ...session,
        items: sessionItems,
      };
    });

    return {
      program,
      sessions: sessionsWithItems,
    };
  }

  // Auth & Invite

  async getCurrentAuthSession(): Promise<AuthSession | null> {
    const {
      data: { user },
      error,
    } = await this.client.auth.getUser();

    if (error || !user) {
      return null;
    }

    const profile = await this.getProfile(user.id);
    if (!profile) {
      return null;
    }

    if (profile.role === 'therapist') {
      return {
        user_id: user.id,
        role: 'therapist',
        patient_id: null,
        therapist_id: user.id,
        display_name: profile.name,
      };
    }

    const { data: patientRow } = await this.client
      .from('patients')
      .select('id, name')
      .eq('profile_id', user.id)
      .maybeSingle();

    const patientData = patientRow as { id: string; name: string } | null;
    return {
      user_id: user.id,
      role: 'patient',
      patient_id: patientData?.id ?? null,
      therapist_id: null,
      display_name: patientData?.name ?? profile.name,
    };
  }

  async signInWithDemoPatient(): Promise<AuthSession> {
    return this.redeemInviteToken(DEMO_INVITE_CODE);
  }

  async signInAsTherapistDemo(): Promise<AuthSession> {
    const existing = await this.getCurrentAuthSession();
    if (existing && existing.role === 'therapist') {
      return existing;
    }
    throw new Error('Therapist demo quick sign-in requires Supabase Auth login in cloud mode');
  }

  async redeemInviteToken(rawToken: string): Promise<AuthSession> {
    const normalized = rawToken.trim();
    if (!normalized) {
      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    const { data, error } = await this.client.functions.invoke<RedeemInviteResponse>(
      'redeem-invite',
      { body: { token: normalized } },
    );

    if (error || !data?.token_hash) {
      let status: number | undefined;
      let errorCode: string | undefined;

      if (error && typeof error === 'object' && 'context' in error) {
        const ctx = (
          error as {
            context?: {
              status?: number;
              json?: () => Promise<unknown>;
              clone?: () => { json?: () => Promise<unknown> };
            };
          }
        ).context;
        status = ctx?.status;
        try {
          const parsed = ctx?.clone ? await ctx.clone().json?.() : await ctx?.json?.();
          if (parsed && typeof parsed === 'object' && 'error' in parsed) {
            const rawErr = (parsed as { error?: unknown }).error;
            if (typeof rawErr === 'string') {
              errorCode = rawErr;
            }
          }
        } catch {
          // Ignore non-JSON or already-consumed error response bodies
        }
      }

      if (
        status === 429 ||
        errorCode === 'TOO_MANY_ATTEMPTS' ||
        errorCode === 'TOO_MANY_REQUESTS' ||
        error?.message === 'TOO_MANY_ATTEMPTS'
      ) {
        throw new Error('TOO_MANY_ATTEMPTS');
      }

      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    const { error: otpError } = await this.client.auth.verifyOtp({
      token_hash: data.token_hash,
      type: 'magiclink',
    });

    if (otpError) {
      throw otpError;
    }

    const session = await this.getCurrentAuthSession();
    if (!session) {
      throw new Error('Failed to establish authenticated session after invite redemption');
    }
    return session;
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw error;
  }

  async acceptConsent(patientId: string): Promise<void> {
    const { error } = await this.client
      .from('patients')
      .update({ consent_accepted_at: new Date().toISOString() })
      .eq('id', patientId);

    if (error) throw error;
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;
    return (data as ProfileRow | null) ?? null;
  }

  // Patient Today & Logs

  async getPatient(patientId: string): Promise<Patient | null> {
    const { data, error } = await this.client
      .from('patients')
      .select('*')
      .eq('id', patientId)
      .maybeSingle();

    if (error) throw error;
    return data ? mapPatientRow(data as PatientRow) : null;
  }

  async updatePatientSettings(
    patientId: string,
    patch: Partial<
      Pick<
        Patient,
        'locale' | 'text_size' | 'numeral_style' | 'quiet_hours_start' | 'quiet_hours_end'
      >
    >,
  ): Promise<Patient> {
    const { data, error } = await this.client
      .from('patients')
      .update(patch)
      .eq('id', patientId)
      .select('*')
      .single();

    if (error) throw error;
    return mapPatientRow(data as PatientRow);
  }

  async getActiveProgramBundle(patientId: string): Promise<ProgramBundle | null> {
    const { data, error } = await this.client
      .from('programs')
      .select('*')
      .eq('patient_id', patientId)
      .eq('is_template', false)
      .eq('active', true)
      .order('phase', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;
    return this.assembleProgramBundle(data as ProgramRow);
  }

  async getSessionLogs(patientId: string, limitDays?: number): Promise<SessionLog[]> {
    let query = this.client
      .from('session_logs')
      .select('*')
      .eq('patient_id', patientId)
      .order('started_at', { ascending: false });

    if (typeof limitDays === 'number' && limitDays > 0) {
      const cutoffIso = new Date(Date.now() - limitDays * 24 * 60 * 60 * 1000).toISOString();
      query = query.gte('started_at', cutoffIso);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as SessionLogRow[];
  }

  async getExerciseLogs(sessionLogId: string): Promise<ExerciseLog[]> {
    const { data, error } = await this.client
      .from('exercise_logs')
      .select('*')
      .eq('session_log_id', sessionLogId);

    if (error) throw error;
    return (data ?? []) as ExerciseLogRow[];
  }

  async saveSessionCompletion(input: CompleteSessionInput): Promise<SessionLog> {
    const { data: logRow, error: logError } = await this.client
      .from('session_logs')
      .insert(input.session_log)
      .select('*')
      .single();

    if (logError) throw logError;
    const savedLog = logRow as SessionLogRow;

    if (input.exercise_logs.length > 0) {
      const exRows = input.exercise_logs.map((el) => ({
        ...el,
        session_log_id: savedLog.id,
      }));
      const { error: exError } = await this.client.from('exercise_logs').insert(exRows);
      if (exError) throw exError;
    }

    if (input.red_flag) {
      const { error: rfError } = await this.client.from('red_flags').insert({
        ...input.red_flag,
        session_log_id: savedLog.id,
      });
      if (rfError) throw rfError;
    }

    return savedLog;
  }

  async updateSessionReminderTimes(sessionId: string, reminderTimes: string[]): Promise<void> {
    const { error } = await this.client.rpc('update_patient_session_reminder_times', {
      p_session_id: sessionId,
      p_reminder_times: reminderTimes,
    });

    if (error) throw error;
  }

  // Push & Messages

  async savePushSubscription(
    patientId: string,
    sub: Omit<PushSubscriptionRecord, 'id' | 'patient_id' | 'created_at'>,
  ): Promise<void> {
    const { error } = await this.client.from('push_subscriptions').upsert(
      {
        patient_id: patientId,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
      { onConflict: 'endpoint' },
    );

    if (error) throw error;
  }

  async getMessages(patientId: string): Promise<PatientMessage[]> {
    const { data, error } = await this.client
      .from('patient_messages')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data ?? []) as PatientMessageRow[];
  }

  async logMessage(msg: Omit<PatientMessage, 'id' | 'created_at'>): Promise<PatientMessage> {
    const { data, error } = await this.client
      .from('patient_messages')
      .insert(msg)
      .select('*')
      .single();

    if (error) throw error;
    return data as PatientMessageRow;
  }

  // Privacy Export & Delete

  async exportPatientData(patientId: string): Promise<PatientDataExport> {
    const patient = await this.getPatient(patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }

    const [programs, sessionLogs, redFlags, messages] = await Promise.all([
      this.getPatientPrograms(patientId),
      this.getSessionLogs(patientId),
      this.listRedFlags(patientId),
      this.getMessages(patientId),
    ]);

    const logIds = sessionLogs.map((sl) => sl.id);
    let exerciseLogs: ExerciseLog[] = [];
    if (logIds.length > 0) {
      const { data: exData, error: exError } = await this.client
        .from('exercise_logs')
        .select('*')
        .in('session_log_id', logIds);
      if (exError) throw exError;
      exerciseLogs = (exData ?? []) as ExerciseLogRow[];
    }

    return {
      exported_at: new Date().toISOString(),
      patient,
      programs,
      session_logs: sessionLogs,
      exercise_logs: exerciseLogs,
      red_flags: redFlags,
      messages,
    };
  }

  async deletePatientData(patientId: string): Promise<void> {
    const { error } = await this.client.from('patients').delete().eq('id', patientId);
    if (error) throw error;
    await this.signOut();
  }

  // Preferences (device-local)

  async getUserPreferences(): Promise<UserPreferences> {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_USER_PREFERENCES };
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      return { ...DEFAULT_USER_PREFERENCES, ...parsed };
    } catch {
      return { ...DEFAULT_USER_PREFERENCES };
    }
  }

  async saveUserPreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    const current = await this.getUserPreferences();
    const updated: UserPreferences = { ...current, ...patch };
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
    return updated;
  }

  // Therapist Dashboard

  async listTherapistPatients(therapistId: string): Promise<PatientSummary[]> {
    const { data: patientRows, error } = await this.client
      .from('patients')
      .select('*')
      .eq('therapist_id', therapistId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    const patients = ((patientRows ?? []) as PatientRow[]).map(mapPatientRow);

    const nowMs = Date.now();
    const sevenDaysAgoMs = nowMs - SEVEN_DAYS_MS;

    return Promise.all(
      patients.map(async (patient) => {
        const [activeBundle, logs, redFlags] = await Promise.all([
          this.getActiveProgramBundle(patient.id),
          this.getSessionLogs(patient.id),
          this.listRedFlags(patient.id),
        ]);

        let adherence7dPct = 0;
        if (activeBundle && activeBundle.sessions.length > 0) {
          const completedPairs = new Set<string>();
          for (const log of logs) {
            if (
              (log.status === 'completed' || log.status === 'partial') &&
              Date.parse(log.started_at) >= sevenDaysAgoMs
            ) {
              completedPairs.add(`${log.session_id}:${toLocalDateKey(log.started_at)}`);
            }
          }

          let expectedCount = 0;
          let completedCount = 0;
          for (let offset = 0; offset < 7; offset += 1) {
            const d = new Date(nowMs - offset * 24 * 60 * 60 * 1000);
            const dayOfWeek = d.getDay();
            const dateKey = toLocalDateKey(d);
            for (const session of activeBundle.sessions) {
              if (session.days_of_week.includes(dayOfWeek)) {
                expectedCount += 1;
                if (completedPairs.has(`${session.id}:${dateKey}`)) {
                  completedCount += 1;
                }
              }
            }
          }

          if (expectedCount > 0) {
            adherence7dPct = Math.min(100, Math.round((completedCount / expectedCount) * 100));
          }
        }

        const latestWithPain = logs.find((l) => l.pain_score !== null);
        const latestLog = logs[0] ?? null;

        return {
          patient,
          adherence_7d_pct: adherence7dPct,
          last_pain_score: latestWithPain?.pain_score ?? null,
          last_active_at: latestLog ? (latestLog.completed_at ?? latestLog.started_at) : null,
          unseen_red_flags_count: redFlags.filter((rf) => !rf.seen_by_therapist).length,
          active_program_name_ar: activeBundle?.program.name_ar ?? null,
          active_program_name_en: activeBundle?.program.name_en ?? null,
        };
      }),
    );
  }

  async createPatientWithInvite(
    therapistId: string,
    input: CreatePatientInput,
  ): Promise<{ patient: Patient; invite: InviteToken; rawToken: string }> {
    const { data: patientRow, error: patientError } = await this.client
      .from('patients')
      .insert({
        therapist_id: therapistId,
        name: input.name,
        phone: input.phone,
        locale: input.locale,
        whatsapp_number: input.whatsapp_number,
        notes: input.notes,
        start_date: input.start_date,
        timezone: input.timezone ?? 'Africa/Cairo',
      })
      .select('*')
      .single();

    if (patientError) throw patientError;
    const patient = mapPatientRow(patientRow as PatientRow);
    const { invite, rawToken } = await this.generateInviteToken(therapistId, patient.id);
    return { patient, invite, rawToken };
  }

  async generateInviteToken(
    therapistId: string,
    patientId: string,
  ): Promise<{ invite: InviteToken; rawToken: string }> {
    const rawToken = generateRawToken();
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

    const { data, error } = await this.client
      .from('invite_tokens')
      .insert({
        patient_id: patientId,
        therapist_id: therapistId,
        token_hash: tokenHash,
        expires_at: expiresAt,
      })
      .select('*')
      .single();

    if (error) throw error;
    const row = data as InviteTokenRow;
    return {
      invite: { ...row, preview_token: null },
      rawToken,
    };
  }

  async revokeInviteToken(inviteId: string): Promise<void> {
    const { error } = await this.client
      .from('invite_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', inviteId);

    if (error) throw error;
  }

  async listInviteTokens(patientId: string): Promise<InviteToken[]> {
    const { data, error } = await this.client
      .from('invite_tokens')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return ((data ?? []) as InviteTokenRow[]).map((row) => ({
      ...row,
      preview_token: null,
    }));
  }

  async getPatientPrograms(patientId: string): Promise<ProgramBundle[]> {
    const { data, error } = await this.client
      .from('programs')
      .select('*')
      .eq('patient_id', patientId)
      .eq('is_template', false)
      .order('phase', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    const programs = (data ?? []) as ProgramRow[];
    return Promise.all(programs.map((p) => this.assembleProgramBundle(p)));
  }

  async listTemplates(therapistId: string): Promise<ProgramBundle[]> {
    const { data, error } = await this.client
      .from('programs')
      .select('*')
      .eq('therapist_id', therapistId)
      .eq('is_template', true)
      .order('created_at', { ascending: true });

    if (error) throw error;
    const templates = (data ?? []) as ProgramRow[];
    return Promise.all(templates.map((p) => this.assembleProgramBundle(p)));
  }

  async saveProgramBundle(therapistId: string, input: SaveProgramInput): Promise<ProgramBundle> {
    const isActive = input.is_template ? false : input.active;
    const patientId = input.is_template ? null : input.patient_id;

    if (isActive && !input.is_template && patientId) {
      let deactivateQuery = this.client
        .from('programs')
        .update({ active: false })
        .eq('patient_id', patientId)
        .eq('is_template', false)
        .eq('active', true);

      if (input.id) {
        deactivateQuery = deactivateQuery.neq('id', input.id);
      }

      const { error: deactError } = await deactivateQuery;
      if (deactError) throw deactError;
    }

    let savedProgram: ProgramRow;
    const existingSessionIds = new Set<string>();

    if (input.id) {
      const { data, error } = await this.client
        .from('programs')
        .upsert(
          {
            id: input.id,
            patient_id: patientId,
            therapist_id: therapistId,
            is_template: input.is_template,
            name_ar: input.name_ar,
            name_en: input.name_en,
            phase: input.phase,
            active: isActive,
          },
          { onConflict: 'id' },
        )
        .select('*')
        .single();

      if (error) throw error;
      savedProgram = data as ProgramRow;

      const { data: existingSessions, error: existingSessError } = await this.client
        .from('sessions')
        .select('id')
        .eq('program_id', savedProgram.id);
      if (existingSessError) throw existingSessError;

      for (const row of (existingSessions ?? []) as Array<{ id: string }>) {
        existingSessionIds.add(row.id);
      }

      const retainedSessionIds = new Set(
        input.sessions
          .map((sess) => sess.id)
          .filter((id): id is string => Boolean(id && existingSessionIds.has(id))),
      );

      const sessionIdsToDelete = Array.from(existingSessionIds).filter(
        (id) => !retainedSessionIds.has(id),
      );

      if (sessionIdsToDelete.length > 0) {
        const { error: delSessError } = await this.client
          .from('sessions')
          .delete()
          .in('id', sessionIdsToDelete);
        if (delSessError) throw delSessError;
      }
    } else {
      const { data, error } = await this.client
        .from('programs')
        .insert({
          patient_id: patientId,
          therapist_id: therapistId,
          is_template: input.is_template,
          name_ar: input.name_ar,
          name_en: input.name_en,
          phase: input.phase,
          active: isActive,
        })
        .select('*')
        .single();

      if (error) throw error;
      savedProgram = data as ProgramRow;
    }

    for (const sessInput of input.sessions) {
      const isRetained = Boolean(sessInput.id && existingSessionIds.has(sessInput.id));
      const sessionPayload = {
        program_id: savedProgram.id,
        name_ar: sessInput.name_ar,
        name_en: sessInput.name_en,
        habit_cue_ar: sessInput.habit_cue_ar,
        habit_cue_en: sessInput.habit_cue_en,
        days_of_week: sessInput.days_of_week,
        reminder_times: sessInput.reminder_times,
        target_minutes: sessInput.target_minutes,
        short_version_exercise_ids: sessInput.short_version_exercise_ids,
        order_index: sessInput.order_index,
      };

      const { data: sessRow, error: sessError } = isRetained
        ? await this.client
            .from('sessions')
            .upsert({ id: sessInput.id, ...sessionPayload }, { onConflict: 'id' })
            .select('*')
            .single()
        : await this.client.from('sessions').insert(sessionPayload).select('*').single();

      if (sessError) throw sessError;
      const savedSession = sessRow as SessionRow;

      if (isRetained) {
        const { error: delItemsError } = await this.client
          .from('session_items')
          .delete()
          .eq('session_id', savedSession.id);
        if (delItemsError) throw delItemsError;
      }

      if (sessInput.items.length > 0) {
        const { error: itemError } = await this.client.from('session_items').insert(
          sessInput.items.map((item) => ({
            session_id: savedSession.id,
            exercise_id: item.exercise_id,
            order_index: item.order_index,
            sets: item.sets,
            reps: item.reps,
            hold_sec: item.hold_sec,
            rest_sec: item.rest_sec,
            side: item.side,
            duration_override_sec: item.duration_override_sec,
            notes_ar: item.notes_ar,
            notes_en: item.notes_en,
          })),
        );
        if (itemError) throw itemError;
      }
    }

    return this.assembleProgramBundle(savedProgram);
  }

  async duplicateAsNextPhase(programId: string, patientId: string): Promise<ProgramBundle> {
    const { data: sourceRow, error } = await this.client
      .from('programs')
      .select('*')
      .eq('id', programId)
      .single();

    if (error) throw error;
    const sourceProgram = sourceRow as ProgramRow;
    const sourceBundle = await this.assembleProgramBundle(sourceProgram);

    return this.saveProgramBundle(sourceProgram.therapist_id, {
      patient_id: patientId,
      is_template: false,
      name_ar: sourceProgram.name_ar,
      name_en: sourceProgram.name_en,
      phase: sourceProgram.phase + 1,
      active: true,
      sessions: sourceBundle.sessions.map((sess) => ({
        name_ar: sess.name_ar,
        name_en: sess.name_en,
        habit_cue_ar: sess.habit_cue_ar,
        habit_cue_en: sess.habit_cue_en,
        days_of_week: [...sess.days_of_week],
        reminder_times: [...sess.reminder_times],
        target_minutes: sess.target_minutes,
        short_version_exercise_ids: [...sess.short_version_exercise_ids],
        order_index: sess.order_index,
        items: sess.items.map((item) => ({
          exercise_id: item.exercise_id,
          order_index: item.order_index,
          sets: item.sets,
          reps: item.reps,
          hold_sec: item.hold_sec,
          rest_sec: item.rest_sec,
          side: item.side,
          duration_override_sec: item.duration_override_sec,
          notes_ar: item.notes_ar,
          notes_en: item.notes_en,
        })),
      })),
    });
  }

  // Red Flags

  async listRedFlags(patientId?: string): Promise<RedFlag[]> {
    let query = this.client.from('red_flags').select('*').order('created_at', { ascending: false });

    if (patientId) {
      query = query.eq('patient_id', patientId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as RedFlagRow[];
  }

  async markRedFlagSeen(redFlagId: string): Promise<void> {
    const { error } = await this.client
      .from('red_flags')
      .update({ seen_by_therapist: true })
      .eq('id', redFlagId);

    if (error) throw error;
  }

  // Exercise Library

  async listExercises(includeDrafts = true): Promise<Exercise[]> {
    let query = this.client.from('exercises').select('*').order('code', { ascending: true });
    if (!includeDrafts) {
      query = query.eq('status', 'reviewed');
    }
    const { data, error } = await query;
    if (error) throw error;
    return ((data ?? []) as ExerciseRow[]).map(mapExerciseRow);
  }

  async getExerciseById(exerciseId: string): Promise<Exercise | null> {
    const { data, error } = await this.client
      .from('exercises')
      .select('*')
      .eq('id', exerciseId)
      .maybeSingle();

    if (error) throw error;
    return data ? mapExerciseRow(data as ExerciseRow) : null;
  }

  async saveExercise(input: SaveExerciseInput): Promise<Exercise> {
    const parsedAnimation = JSON.parse(input.animation_json) as Record<string, unknown>;
    const payload = {
      ...(input.id ? { id: input.id } : {}),
      code: input.code,
      name_ar: input.name_ar,
      name_en: input.name_en,
      type: input.type,
      body_area: input.body_area,
      steps_ar: input.steps_ar,
      steps_en: input.steps_en,
      goal_ar: input.goal_ar,
      goal_en: input.goal_en,
      muscles: input.muscles,
      mistakes_ar: input.mistakes_ar,
      mistakes_en: input.mistakes_en,
      breathing_ar: input.breathing_ar,
      breathing_en: input.breathing_en,
      default_sets: input.default_sets,
      default_reps: input.default_reps,
      default_hold_sec: input.default_hold_sec,
      default_rest_sec: input.default_rest_sec,
      tempo: input.tempo,
      left_right: input.left_right,
      equipment: input.equipment,
      animation_json: parsedAnimation,
      video_url: input.video_url,
      status: input.status,
      source_notes: input.source_notes,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.client
      .from('exercises')
      .upsert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return mapExerciseRow(data as ExerciseRow);
  }

  async setExerciseStatus(exerciseId: string, status: ApprovalStatus): Promise<Exercise> {
    const { data, error } = await this.client
      .from('exercises')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', exerciseId)
      .select('*')
      .single();

    if (error) throw error;
    return mapExerciseRow(data as ExerciseRow);
  }

  async uploadExerciseVideo(exerciseId: string, file: File): Promise<string> {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4';
    const path = `${exerciseId}/${Date.now()}.${ext}`;

    const { error: uploadError } = await this.client.storage
      .from('exercise-videos')
      .upload(path, file, { upsert: true, contentType: file.type || 'video/mp4' });

    if (uploadError) throw uploadError;

    const { data: publicUrlData } = this.client.storage.from('exercise-videos').getPublicUrl(path);
    const videoUrl = publicUrlData.publicUrl;

    const { error: updateError } = await this.client
      .from('exercises')
      .update({ video_url: videoUrl, updated_at: new Date().toISOString() })
      .eq('id', exerciseId);

    if (updateError) throw updateError;
    return videoUrl;
  }
}
