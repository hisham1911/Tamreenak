import {
  DEMO_INVITE_TOKEN,
  DEMO_PATIENT,
  DEMO_PATIENT_PROFILE,
  DEMO_PROGRAMS,
  DEMO_SESSIONS,
  DEMO_SESSION_ITEMS,
  DEMO_THERAPIST_ID,
  DEMO_THERAPIST_PROFILE,
  EXERCISES_SEED,
} from '@/data/catalog/exercises.seed';
import type {
  ApprovalStatus,
  Exercise,
  ExerciseLog,
  InviteToken,
  Patient,
  PatientDataExport,
  PatientMessage,
  PatientSummary,
  Profile,
  Program,
  ProgramBundle,
  PushSubscriptionRecord,
  RedFlag,
  Session,
  SessionItem,
  SessionLog,
  SessionWithItems,
  UserPreferences,
} from '@/types/domain';
import type {
  AppRepository,
  AuthSession,
  CompleteSessionInput,
  CreatePatientInput,
  SaveExerciseInput,
  SaveProgramInput,
} from '@/repositories/types';
import { getLocalDb, type TamreenakDBSchema } from './db';
import type { IDBPDatabase } from 'idb';

const SYNC_CHANNEL_NAME = 'tamreenak-sync';
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  locale: 'ar',
  numeral_style: 'western',
  text_size: 'sm',
  theme: 'light',
  sound_enabled: true,
  voice_enabled: false,
  vibration_enabled: true,
  pin_hash: null,
  install_guide_dismissed: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
};

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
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

async function fileToDataUrl(file: File): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to read file as data URL'));
        }
      };
      reader.onerror = () => {
        reject(reader.error ?? new Error('Failed to read file'));
      };
      reader.readAsDataURL(file);
    });
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const mime = file.type || 'video/mp4';
  return `data:${mime};base64,${btoa(binary)}`;
}

function toLocalDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class LocalIndexedDbRepository implements AppRepository {
  readonly mode = 'local' as const;

  private seedInFlight: Promise<void> | null = null;
  private syncChannel: BroadcastChannel | null = null;

  private notifySync(topic: string): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      if (!this.syncChannel) {
        this.syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      }
      this.syncChannel.postMessage({ topic, timestamp: new Date().toISOString() });
    } catch {
      // Ignore BroadcastChannel errors in restricted environments
    }
  }

  private async getDb(): Promise<IDBPDatabase<TamreenakDBSchema>> {
    const db = await getLocalDb();
    await this.ensureSeeded(db);
    return db;
  }

  private async ensureSeeded(db: IDBPDatabase<TamreenakDBSchema>): Promise<void> {
    const marker = await db.get('meta', 'seeded_v1');
    if (marker && marker.key === 'seeded_v1' && marker.value) {
      return;
    }

    if (!this.seedInFlight) {
      this.seedInFlight = (async () => {
        const recheck = await db.get('meta', 'seeded_v1');
        if (recheck && recheck.key === 'seeded_v1' && recheck.value) {
          return;
        }

        const tx = db.transaction(
          [
            'profiles',
            'patients',
            'invite_tokens',
            'exercises',
            'programs',
            'sessions',
            'session_items',
            'meta',
          ],
          'readwrite',
        );

        await Promise.all([
          tx.objectStore('profiles').put(DEMO_THERAPIST_PROFILE),
          tx.objectStore('profiles').put(DEMO_PATIENT_PROFILE),
          tx.objectStore('patients').put(DEMO_PATIENT),
          tx.objectStore('invite_tokens').put(DEMO_INVITE_TOKEN),
          ...EXERCISES_SEED.map((ex) => tx.objectStore('exercises').put(ex)),
          ...DEMO_PROGRAMS.map((prog) => tx.objectStore('programs').put(prog)),
          ...DEMO_SESSIONS.map((sess) => tx.objectStore('sessions').put(sess)),
          ...DEMO_SESSION_ITEMS.map((item) => tx.objectStore('session_items').put(item)),
        ]);

        const existingPrefs = await tx.objectStore('meta').get('user_preferences');
        if (!existingPrefs) {
          await tx.objectStore('meta').put({
            key: 'user_preferences',
            value: { ...DEFAULT_USER_PREFERENCES },
          });
        }

        await tx.objectStore('meta').put({ key: 'seeded_v1', value: true });
        await tx.done;
      })().finally(() => {
        this.seedInFlight = null;
      });
    }

    await this.seedInFlight;
  }

  private async assembleProgramBundle(
    db: IDBPDatabase<TamreenakDBSchema>,
    program: Program,
  ): Promise<ProgramBundle> {
    const sessions = await db.getAllFromIndex('sessions', 'by_program', program.id);
    sessions.sort((a, b) => a.order_index - b.order_index);

    const allExercises = await db.getAll('exercises');
    const exerciseMap = new Map(allExercises.map((ex) => [ex.id, ex]));

    const sessionsWithItems: SessionWithItems[] = await Promise.all(
      sessions.map(async (session) => {
        const items = await db.getAllFromIndex('session_items', 'by_session', session.id);
        items.sort((a, b) => a.order_index - b.order_index);
        const joinedItems = items
          .map((item) => {
            const exercise = exerciseMap.get(item.exercise_id);
            if (!exercise) return null;
            return { ...item, exercise };
          })
          .filter((item): item is SessionItem & { exercise: Exercise } => item !== null);

        return {
          ...session,
          items: joinedItems,
        };
      }),
    );

    return {
      program,
      sessions: sessionsWithItems,
    };
  }

  // Auth & Invite

  async getCurrentAuthSession(): Promise<AuthSession | null> {
    const db = await this.getDb();
    const record = await db.get('meta', 'auth_session');
    if (record && record.key === 'auth_session') {
      return record.value;
    }
    return null;
  }

  async signInWithDemoPatient(): Promise<AuthSession> {
    const db = await this.getDb();
    const patient = await db.get('patients', DEMO_PATIENT.id);
    if (!patient) {
      throw new Error('Demo patient is not available');
    }
    const profileId = patient.profile_id ?? DEMO_PATIENT_PROFILE.id;
    const session: AuthSession = {
      user_id: profileId,
      role: 'patient',
      patient_id: patient.id,
      therapist_id: null,
      display_name: patient.name,
    };
    await db.put('meta', { key: 'auth_session', value: session });
    this.notifySync('auth');
    return session;
  }

  async signInAsTherapistDemo(): Promise<AuthSession> {
    const db = await this.getDb();
    const profile = await db.get('profiles', DEMO_THERAPIST_ID);
    const displayName = profile?.name ?? DEMO_THERAPIST_PROFILE.name;
    const session: AuthSession = {
      user_id: DEMO_THERAPIST_ID,
      role: 'therapist',
      patient_id: null,
      therapist_id: DEMO_THERAPIST_ID,
      display_name: displayName,
    };
    await db.put('meta', { key: 'auth_session', value: session });
    this.notifySync('auth');
    return session;
  }

  async redeemInviteToken(rawToken: string): Promise<AuthSession> {
    const db = await this.getDb();
    const normalized = rawToken.trim();
    if (!normalized) {
      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    const tokenHash = await sha256Hex(normalized);
    const invite = await db.getFromIndex('invite_tokens', 'by_token_hash', tokenHash);
    if (!invite) {
      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const withinWindow =
      invite.last_attempt_at !== null &&
      nowMs - Date.parse(invite.last_attempt_at) < FIFTEEN_MINUTES_MS;
    const currentAttempts = withinWindow ? invite.attempts : 0;

    if (currentAttempts >= 5) {
      await db.put('invite_tokens', {
        ...invite,
        attempts: currentAttempts,
        last_attempt_at: nowIso,
      });
      throw new Error('TOO_MANY_ATTEMPTS');
    }

    const isExpired = Date.parse(invite.expires_at) <= nowMs;
    const isRevoked = invite.revoked_at !== null;
    if (isExpired || isRevoked) {
      await db.put('invite_tokens', {
        ...invite,
        attempts: currentAttempts + 1,
        last_attempt_at: nowIso,
      });
      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    const patient = await db.get('patients', invite.patient_id);
    if (!patient) {
      throw new Error('INVALID_OR_EXPIRED_INVITE');
    }

    let profileId = patient.profile_id;
    if (!profileId) {
      profileId = generateUuid();
      const newProfile: Profile = {
        id: profileId,
        role: 'patient',
        name: patient.name,
        phone: patient.phone,
        locale: patient.locale,
        created_at: nowIso,
      };
      await db.put('profiles', newProfile);
      await db.put('patients', { ...patient, profile_id: profileId });
    }

    await db.put('invite_tokens', {
      ...invite,
      redeemed_at: nowIso,
      attempts: 0,
      last_attempt_at: nowIso,
    });

    const authSession: AuthSession = {
      user_id: profileId,
      role: 'patient',
      patient_id: patient.id,
      therapist_id: null,
      display_name: patient.name,
    };
    await db.put('meta', { key: 'auth_session', value: authSession });
    this.notifySync('auth');
    return authSession;
  }

  async signOut(): Promise<void> {
    const db = await this.getDb();
    await db.put('meta', { key: 'auth_session', value: null });
    this.notifySync('auth');
  }

  async acceptConsent(patientId: string): Promise<void> {
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }
    const updated: Patient = {
      ...patient,
      consent_accepted_at: patient.consent_accepted_at ?? new Date().toISOString(),
    };
    await db.put('patients', updated);
    this.notifySync('patients');
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const db = await this.getDb();
    const profile = await db.get('profiles', userId);
    return profile ?? null;
  }

  // Patient Today & Logs

  async getPatient(patientId: string): Promise<Patient | null> {
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    return patient ?? null;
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
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }
    const updated: Patient = { ...patient, ...patch };
    await db.put('patients', updated);
    this.notifySync('patients');
    return updated;
  }

  async getActiveProgramBundle(patientId: string): Promise<ProgramBundle | null> {
    const db = await this.getDb();
    const programs = await db.getAllFromIndex('programs', 'by_patient', patientId);
    const activePrograms = programs.filter((p) => p.active && !p.is_template);
    if (activePrograms.length === 0) {
      return null;
    }
    activePrograms.sort((a, b) => b.phase - a.phase || b.created_at.localeCompare(a.created_at));
    const activeProgram = activePrograms[0];
    if (!activeProgram) return null;
    return this.assembleProgramBundle(db, activeProgram);
  }

  async getSessionLogs(patientId: string, limitDays?: number): Promise<SessionLog[]> {
    const db = await this.getDb();
    let logs = await db.getAllFromIndex('session_logs', 'by_patient', patientId);
    if (typeof limitDays === 'number' && limitDays > 0) {
      const cutoffMs = Date.now() - limitDays * 24 * 60 * 60 * 1000;
      logs = logs.filter((log) => Date.parse(log.started_at) >= cutoffMs);
    }
    logs.sort((a, b) => b.started_at.localeCompare(a.started_at));
    return logs;
  }

  async getExerciseLogs(sessionLogId: string): Promise<ExerciseLog[]> {
    const db = await this.getDb();
    return db.getAllFromIndex('exercise_logs', 'by_session_log', sessionLogId);
  }

  async saveSessionCompletion(input: CompleteSessionInput): Promise<SessionLog> {
    const db = await this.getDb();
    const nowIso = new Date().toISOString();
    const sessionLogId = generateUuid();

    const sessionLog: SessionLog = {
      ...input.session_log,
      id: sessionLogId,
    };

    const exerciseLogs: ExerciseLog[] = input.exercise_logs.map((el) => ({
      ...el,
      id: generateUuid(),
      session_log_id: sessionLogId,
    }));

    const redFlag: RedFlag | null = input.red_flag
      ? {
          ...input.red_flag,
          id: generateUuid(),
          session_log_id: sessionLogId,
          created_at: nowIso,
          seen_by_therapist: false,
        }
      : null;

    const tx = db.transaction(['session_logs', 'exercise_logs', 'red_flags'], 'readwrite');
    await tx.objectStore('session_logs').put(sessionLog);
    for (const exLog of exerciseLogs) {
      await tx.objectStore('exercise_logs').put(exLog);
    }
    if (redFlag) {
      await tx.objectStore('red_flags').put(redFlag);
    }
    await tx.done;

    this.notifySync(redFlag ? 'red_flags' : 'session_logs');
    return sessionLog;
  }

  async updateSessionReminderTimes(sessionId: string, reminderTimes: string[]): Promise<void> {
    const db = await this.getDb();
    const session = await db.get('sessions', sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    await db.put('sessions', { ...session, reminder_times: [...reminderTimes] });
    this.notifySync('programs');
  }

  // Push & Messages

  async savePushSubscription(
    patientId: string,
    sub: Omit<PushSubscriptionRecord, 'id' | 'patient_id' | 'created_at'>,
  ): Promise<void> {
    const db = await this.getDb();
    const existing = await db.getAllFromIndex('push_subscriptions', 'by_patient', patientId);
    const match = existing.find((item) => item.endpoint === sub.endpoint);
    const record: PushSubscriptionRecord = {
      id: match?.id ?? generateUuid(),
      patient_id: patientId,
      endpoint: sub.endpoint,
      p256dh: sub.p256dh,
      auth: sub.auth,
      created_at: match?.created_at ?? new Date().toISOString(),
    };
    await db.put('push_subscriptions', record);
    this.notifySync('push_subscriptions');
  }

  async getMessages(patientId: string): Promise<PatientMessage[]> {
    const db = await this.getDb();
    const msgs = await db.getAllFromIndex('patient_messages', 'by_patient', patientId);
    msgs.sort((a, b) => a.created_at.localeCompare(b.created_at));
    return msgs;
  }

  async logMessage(msg: Omit<PatientMessage, 'id' | 'created_at'>): Promise<PatientMessage> {
    const db = await this.getDb();
    const record: PatientMessage = {
      ...msg,
      id: generateUuid(),
      created_at: new Date().toISOString(),
    };
    await db.put('patient_messages', record);
    this.notifySync('messages');
    return record;
  }

  // Privacy Export & Delete

  async exportPatientData(patientId: string): Promise<PatientDataExport> {
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }

    const programs = await this.getPatientPrograms(patientId);
    const sessionLogs = await this.getSessionLogs(patientId);

    const exerciseLogsNested = await Promise.all(
      sessionLogs.map((sl) => db.getAllFromIndex('exercise_logs', 'by_session_log', sl.id)),
    );
    const exerciseLogs = exerciseLogsNested.flat();
    const redFlags = await db.getAllFromIndex('red_flags', 'by_patient', patientId);
    const messages = await this.getMessages(patientId);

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
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    if (!patient) {
      return;
    }

    const programs = await db.getAllFromIndex('programs', 'by_patient', patientId);
    const nonTemplatePrograms = programs.filter((p) => !p.is_template);
    const sessionsNested = await Promise.all(
      nonTemplatePrograms.map((p) => db.getAllFromIndex('sessions', 'by_program', p.id)),
    );
    const sessions = sessionsNested.flat();
    const sessionItemsNested = await Promise.all(
      sessions.map((s) => db.getAllFromIndex('session_items', 'by_session', s.id)),
    );
    const sessionItems = sessionItemsNested.flat();

    const sessionLogs = await db.getAllFromIndex('session_logs', 'by_patient', patientId);
    const exerciseLogsNested = await Promise.all(
      sessionLogs.map((sl) => db.getAllFromIndex('exercise_logs', 'by_session_log', sl.id)),
    );
    const exerciseLogs = exerciseLogsNested.flat();

    const redFlags = await db.getAllFromIndex('red_flags', 'by_patient', patientId);
    const pushSubs = await db.getAllFromIndex('push_subscriptions', 'by_patient', patientId);
    const messages = await db.getAllFromIndex('patient_messages', 'by_patient', patientId);
    const invites = await db.getAllFromIndex('invite_tokens', 'by_patient', patientId);
    const currentAuth = await this.getCurrentAuthSession();

    const tx = db.transaction(
      [
        'patients',
        'profiles',
        'invite_tokens',
        'programs',
        'sessions',
        'session_items',
        'session_logs',
        'exercise_logs',
        'red_flags',
        'push_subscriptions',
        'patient_messages',
        'meta',
      ],
      'readwrite',
    );

    await Promise.all([
      ...exerciseLogs.map((el) => tx.objectStore('exercise_logs').delete(el.id)),
      ...sessionLogs.map((sl) => tx.objectStore('session_logs').delete(sl.id)),
      ...redFlags.map((rf) => tx.objectStore('red_flags').delete(rf.id)),
      ...pushSubs.map((ps) => tx.objectStore('push_subscriptions').delete(ps.id)),
      ...messages.map((m) => tx.objectStore('patient_messages').delete(m.id)),
      ...invites.map((inv) => tx.objectStore('invite_tokens').delete(inv.id)),
      ...sessionItems.map((item) => tx.objectStore('session_items').delete(item.id)),
      ...sessions.map((sess) => tx.objectStore('sessions').delete(sess.id)),
      ...nonTemplatePrograms.map((prog) => tx.objectStore('programs').delete(prog.id)),
      tx.objectStore('patients').delete(patientId),
    ]);

    if (patient.profile_id && patient.profile_id !== DEMO_THERAPIST_ID) {
      await tx.objectStore('profiles').delete(patient.profile_id);
    }

    if (currentAuth && currentAuth.patient_id === patientId) {
      await tx.objectStore('meta').put({ key: 'auth_session', value: null });
    }

    await tx.done;
    this.notifySync('patients');
  }

  // Preferences (device-local)

  async getUserPreferences(): Promise<UserPreferences> {
    const db = await this.getDb();
    const record = await db.get('meta', 'user_preferences');
    if (record && record.key === 'user_preferences') {
      return { ...DEFAULT_USER_PREFERENCES, ...record.value };
    }
    return { ...DEFAULT_USER_PREFERENCES };
  }

  async saveUserPreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    const db = await this.getDb();
    const current = await this.getUserPreferences();
    const updated: UserPreferences = { ...current, ...patch };
    await db.put('meta', { key: 'user_preferences', value: updated });
    this.notifySync('preferences');
    return updated;
  }

  // Therapist Dashboard

  async listTherapistPatients(therapistId: string): Promise<PatientSummary[]> {
    const db = await this.getDb();
    const patients = await db.getAllFromIndex('patients', 'by_therapist', therapistId);
    patients.sort((a, b) => a.created_at.localeCompare(b.created_at));

    const nowMs = Date.now();
    const sevenDaysAgoMs = nowMs - SEVEN_DAYS_MS;

    return Promise.all(
      patients.map(async (patient) => {
        const [activeBundle, logs, redFlags] = await Promise.all([
          this.getActiveProgramBundle(patient.id),
          this.getSessionLogs(patient.id),
          db.getAllFromIndex('red_flags', 'by_patient', patient.id),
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
        const unseenRedFlagsCount = redFlags.filter((rf) => !rf.seen_by_therapist).length;

        return {
          patient,
          adherence_7d_pct: adherence7dPct,
          last_pain_score: latestWithPain?.pain_score ?? null,
          last_active_at: latestLog ? (latestLog.completed_at ?? latestLog.started_at) : null,
          unseen_red_flags_count: unseenRedFlagsCount,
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
    const db = await this.getDb();
    const nowIso = new Date().toISOString();
    const patientId = generateUuid();

    const patient: Patient = {
      id: patientId,
      therapist_id: therapistId,
      profile_id: null,
      name: input.name,
      phone: input.phone,
      locale: input.locale,
      notes: input.notes,
      whatsapp_number: input.whatsapp_number,
      timezone: input.timezone ?? 'Africa/Cairo',
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      text_size: 'sm',
      numeral_style: 'western',
      consent_accepted_at: null,
      start_date: input.start_date,
      created_at: nowIso,
    };

    const rawToken = generateRawToken();
    const tokenHash = await sha256Hex(rawToken);
    const invite: InviteToken = {
      id: generateUuid(),
      patient_id: patientId,
      therapist_id: therapistId,
      token_hash: tokenHash,
      preview_token: rawToken,
      expires_at: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
      revoked_at: null,
      redeemed_at: null,
      attempts: 0,
      last_attempt_at: null,
      created_at: nowIso,
    };

    const tx = db.transaction(['patients', 'invite_tokens'], 'readwrite');
    await tx.objectStore('patients').put(patient);
    await tx.objectStore('invite_tokens').put(invite);
    await tx.done;

    this.notifySync('patients');
    return { patient, invite, rawToken };
  }

  async generateInviteToken(
    therapistId: string,
    patientId: string,
  ): Promise<{ invite: InviteToken; rawToken: string }> {
    const db = await this.getDb();
    const patient = await db.get('patients', patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }
    const nowIso = new Date().toISOString();
    const rawToken = generateRawToken();
    const tokenHash = await sha256Hex(rawToken);
    const invite: InviteToken = {
      id: generateUuid(),
      patient_id: patientId,
      therapist_id: therapistId,
      token_hash: tokenHash,
      preview_token: rawToken,
      expires_at: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
      revoked_at: null,
      redeemed_at: null,
      attempts: 0,
      last_attempt_at: null,
      created_at: nowIso,
    };
    await db.put('invite_tokens', invite);
    this.notifySync('invite_tokens');
    return { invite, rawToken };
  }

  async revokeInviteToken(inviteId: string): Promise<void> {
    const db = await this.getDb();
    const invite = await db.get('invite_tokens', inviteId);
    if (!invite) {
      throw new Error(`Invite token not found: ${inviteId}`);
    }
    await db.put('invite_tokens', {
      ...invite,
      revoked_at: invite.revoked_at ?? new Date().toISOString(),
    });
    this.notifySync('invite_tokens');
  }

  async listInviteTokens(patientId: string): Promise<InviteToken[]> {
    const db = await this.getDb();
    const tokens = await db.getAllFromIndex('invite_tokens', 'by_patient', patientId);
    tokens.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return tokens;
  }

  async getPatientPrograms(patientId: string): Promise<ProgramBundle[]> {
    const db = await this.getDb();
    const programs = await db.getAllFromIndex('programs', 'by_patient', patientId);
    const nonTemplate = programs.filter((p) => !p.is_template);
    nonTemplate.sort((a, b) => b.phase - a.phase || b.created_at.localeCompare(a.created_at));
    return Promise.all(nonTemplate.map((p) => this.assembleProgramBundle(db, p)));
  }

  async listTemplates(therapistId: string): Promise<ProgramBundle[]> {
    const db = await this.getDb();
    const programs = await db.getAllFromIndex('programs', 'by_therapist', therapistId);
    const templates = programs.filter((p) => p.is_template);
    templates.sort((a, b) => a.created_at.localeCompare(b.created_at));
    return Promise.all(templates.map((p) => this.assembleProgramBundle(db, p)));
  }

  async saveProgramBundle(therapistId: string, input: SaveProgramInput): Promise<ProgramBundle> {
    const db = await this.getDb();
    const nowIso = new Date().toISOString();
    const programId = input.id ?? generateUuid();
    const existingProgram = input.id ? await db.get('programs', input.id) : undefined;

    const program: Program = {
      id: programId,
      patient_id: input.is_template ? null : input.patient_id,
      therapist_id: therapistId,
      is_template: input.is_template,
      name_ar: input.name_ar,
      name_en: input.name_en,
      phase: input.phase,
      active: input.is_template ? false : input.active,
      created_at: existingProgram?.created_at ?? nowIso,
    };

    // Enforce single active non-template program invariant per patient_id
    const programsToDeactivate: Program[] = [];
    if (program.active && !program.is_template && program.patient_id) {
      const siblingPrograms = await db.getAllFromIndex(
        'programs',
        'by_patient',
        program.patient_id,
      );
      for (const sibling of siblingPrograms) {
        if (sibling.id !== programId && !sibling.is_template && sibling.active) {
          programsToDeactivate.push({ ...sibling, active: false });
        }
      }
    }

    const oldSessions = await db.getAllFromIndex('sessions', 'by_program', programId);
    const oldItemsNested = await Promise.all(
      oldSessions.map((s) => db.getAllFromIndex('session_items', 'by_session', s.id)),
    );
    const oldItems = oldItemsNested.flat();

    const newSessions: Session[] = [];
    const newItems: SessionItem[] = [];

    for (const sessInput of input.sessions) {
      const sessionId = sessInput.id ?? generateUuid();
      newSessions.push({
        id: sessionId,
        program_id: programId,
        name_ar: sessInput.name_ar,
        name_en: sessInput.name_en,
        habit_cue_ar: sessInput.habit_cue_ar,
        habit_cue_en: sessInput.habit_cue_en,
        days_of_week: [...sessInput.days_of_week],
        reminder_times: [...sessInput.reminder_times],
        target_minutes: sessInput.target_minutes,
        short_version_exercise_ids: [...sessInput.short_version_exercise_ids],
        order_index: sessInput.order_index,
      });

      for (const itemInput of sessInput.items) {
        const itemId = itemInput.id ?? generateUuid();
        newItems.push({
          id: itemId,
          session_id: sessionId,
          exercise_id: itemInput.exercise_id,
          order_index: itemInput.order_index,
          sets: itemInput.sets,
          reps: itemInput.reps,
          hold_sec: itemInput.hold_sec,
          rest_sec: itemInput.rest_sec,
          side: itemInput.side,
          duration_override_sec: itemInput.duration_override_sec,
          notes_ar: itemInput.notes_ar,
          notes_en: itemInput.notes_en,
        });
      }
    }

    const tx = db.transaction(['programs', 'sessions', 'session_items'], 'readwrite');
    for (const p of programsToDeactivate) {
      await tx.objectStore('programs').put(p);
    }
    for (const oldItem of oldItems) {
      await tx.objectStore('session_items').delete(oldItem.id);
    }
    for (const oldSess of oldSessions) {
      await tx.objectStore('sessions').delete(oldSess.id);
    }
    await tx.objectStore('programs').put(program);
    for (const sess of newSessions) {
      await tx.objectStore('sessions').put(sess);
    }
    for (const item of newItems) {
      await tx.objectStore('session_items').put(item);
    }
    await tx.done;

    this.notifySync('programs');
    return this.assembleProgramBundle(db, program);
  }

  async duplicateAsNextPhase(programId: string, patientId: string): Promise<ProgramBundle> {
    const db = await this.getDb();
    const sourceProgram = await db.get('programs', programId);
    if (!sourceProgram) {
      throw new Error(`Program not found: ${programId}`);
    }
    const sourceBundle = await this.assembleProgramBundle(db, sourceProgram);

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
    const db = await this.getDb();
    const flags = patientId
      ? await db.getAllFromIndex('red_flags', 'by_patient', patientId)
      : await db.getAll('red_flags');
    flags.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return flags;
  }

  async markRedFlagSeen(redFlagId: string): Promise<void> {
    const db = await this.getDb();
    const flag = await db.get('red_flags', redFlagId);
    if (!flag) {
      throw new Error(`RedFlag not found: ${redFlagId}`);
    }
    await db.put('red_flags', { ...flag, seen_by_therapist: true });
    this.notifySync('red_flags');
  }

  // Exercise Library

  async listExercises(includeDrafts = true): Promise<Exercise[]> {
    const db = await this.getDb();
    let exercises = await db.getAll('exercises');
    if (!includeDrafts) {
      exercises = exercises.filter((ex) => ex.status === 'reviewed');
    }
    exercises.sort((a, b) => a.code.localeCompare(b.code));
    return exercises;
  }

  async getExerciseById(exerciseId: string): Promise<Exercise | null> {
    const db = await this.getDb();
    const ex = await db.get('exercises', exerciseId);
    return ex ?? null;
  }

  async saveExercise(input: SaveExerciseInput): Promise<Exercise> {
    const db = await this.getDb();
    const nowIso = new Date().toISOString();
    const existing = input.id ? await db.get('exercises', input.id) : undefined;
    const exercise: Exercise = {
      ...input,
      id: input.id ?? generateUuid(),
      created_at: existing?.created_at ?? nowIso,
      updated_at: nowIso,
    };
    await db.put('exercises', exercise);
    this.notifySync('exercises');
    return exercise;
  }

  async setExerciseStatus(exerciseId: string, status: ApprovalStatus): Promise<Exercise> {
    const db = await this.getDb();
    const ex = await db.get('exercises', exerciseId);
    if (!ex) {
      throw new Error(`Exercise not found: ${exerciseId}`);
    }
    const updated: Exercise = {
      ...ex,
      status,
      updated_at: new Date().toISOString(),
    };
    await db.put('exercises', updated);
    this.notifySync('exercises');
    return updated;
  }

  async uploadExerciseVideo(exerciseId: string, file: File): Promise<string> {
    const db = await this.getDb();
    const ex = await db.get('exercises', exerciseId);
    if (!ex) {
      throw new Error(`Exercise not found: ${exerciseId}`);
    }
    const nowIso = new Date().toISOString();
    const dataUrl = await fileToDataUrl(file);
    await db.put('videos', {
      exercise_id: exerciseId,
      mime_type: file.type || 'video/mp4',
      data_url: dataUrl,
      updated_at: nowIso,
    });
    await db.put('exercises', {
      ...ex,
      video_url: dataUrl,
      updated_at: nowIso,
    });
    this.notifySync('exercises');
    return dataUrl;
  }
}
