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
  SessionLog,
} from '@tamreenak/core';
import {
  appendOutbox,
  cacheExerciseLogs,
  cacheProfileBundle,
  cacheProgramBundle,
  cacheSessionLogs,
  clearPatientOfflineCache,
  getCachedExerciseLogs,
  getCachedProfileBundle,
  getCachedProgramBundle,
  getCachedSessionLogs,
  listOutbox,
  removeOutboxItem,
} from './offlineQueue';

const SESSION_STORAGE_KEY = 'tamreenak:patient:session';
const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return err instanceof TypeError;
}

export class HttpPatientRepository implements PatientRepository {
  readonly mode = 'dev-api' as const;
  private syncing = false;

  getStoredSession(): PatientAuthSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PatientAuthSession;
      if (parsed.role !== 'patient' || !parsed.token || !parsed.patient_id) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private setStoredSession(session: PatientAuthSession | null): void {
    if (typeof window === 'undefined') return;
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const session = this.getStoredSession();
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (session?.token) {
      headers.set('Authorization', `Bearer ${session.token}`);
    }

    const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data?.error) msg = data.error;
      } catch {
        // ignore JSON parse failure
      }
      if (res.status === 429) {
        throw new Error('TOO_MANY_ATTEMPTS');
      }
      throw new Error(msg);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  async flushOutbox(): Promise<void> {
    if (this.syncing) return;
    if (!this.getStoredSession()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    this.syncing = true;
    try {
      const items = await listOutbox();
      for (const item of items) {
        try {
          if (item.kind === 'consent') {
            await this.request('/api/patient/consent', { method: 'POST', body: '{}' });
          } else if (item.kind === 'preferences') {
            await this.request('/api/patient/preferences', {
              method: 'PATCH',
              body: JSON.stringify(item.payload),
            });
          } else if (item.kind === 'session_log') {
            await this.request('/api/patient/session-logs', {
              method: 'POST',
              body: JSON.stringify(item.payload),
            });
          } else if (item.kind === 'exercise_log') {
            await this.request('/api/patient/exercise-logs', {
              method: 'POST',
              body: JSON.stringify(item.payload),
            });
          } else if (item.kind === 'red_flag') {
            await this.request('/api/patient/red-flags', {
              method: 'POST',
              body: JSON.stringify(item.payload),
            });
          }
          await removeOutboxItem(item.id);
        } catch (err) {
          if (isNetworkFailure(err)) break;
        }
      }
    } finally {
      this.syncing = false;
    }
  }

  async redeemInvite(
    token: string,
  ): Promise<{ session: PatientAuthSession; profile: PatientProfileBundle }> {
    const result = await this.request<{
      session: PatientAuthSession;
      profile: PatientProfileBundle;
    }>('/api/auth/patient/redeem', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    this.setStoredSession(result.session);
    await cacheProfileBundle(result.profile);
    return result;
  }

  async signOut(): Promise<void> {
    this.setStoredSession(null);
    await clearPatientOfflineCache();
  }

  async getProfileBundle(): Promise<PatientProfileBundle> {
    try {
      await this.flushOutbox();
      const bundle = await this.request<PatientProfileBundle>('/api/patient/me');
      await cacheProfileBundle(bundle);
      return bundle;
    } catch (err) {
      if (isNetworkFailure(err)) {
        const cached = await getCachedProfileBundle();
        if (cached) return cached;
      }
      throw err;
    }
  }

  async acceptConsent(): Promise<Patient> {
    try {
      const patient = await this.request<Patient>('/api/patient/consent', {
        method: 'POST',
        body: '{}',
      });
      const cached = await getCachedProfileBundle();
      if (cached) {
        await cacheProfileBundle({ ...cached, patient });
      }
      return patient;
    } catch (err) {
      if (isNetworkFailure(err)) {
        await appendOutbox({ kind: 'consent', payload: {} });
        const cached = await getCachedProfileBundle();
        if (cached) {
          const updated: Patient = {
            ...cached.patient,
            consent_accepted_at: new Date().toISOString(),
          };
          await cacheProfileBundle({ ...cached, patient: updated });
          return updated;
        }
      }
      throw err;
    }
  }

  async updatePreferences(patch: Partial<PatientPreferences>): Promise<PatientPreferences> {
    try {
      const updated = await this.request<PatientPreferences>('/api/patient/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const cached = await getCachedProfileBundle();
      if (cached) {
        await cacheProfileBundle({ ...cached, preferences: updated });
      }
      return updated;
    } catch (err) {
      if (isNetworkFailure(err)) {
        await appendOutbox({ kind: 'preferences', payload: patch });
        const cached = await getCachedProfileBundle();
        if (cached) {
          const updated = { ...cached.preferences, ...patch };
          await cacheProfileBundle({ ...cached, preferences: updated });
          return updated;
        }
      }
      throw err;
    }
  }

  async getActiveProgramBundle(): Promise<ProgramBundle | null> {
    try {
      await this.flushOutbox();
      const bundle = await this.request<ProgramBundle | null>('/api/patient/plan');
      await cacheProgramBundle(bundle);
      return bundle;
    } catch (err) {
      if (isNetworkFailure(err)) {
        return getCachedProgramBundle();
      }
      throw err;
    }
  }

  async getSessionLogs(limit = 60): Promise<SessionLog[]> {
    try {
      await this.flushOutbox();
      const logs = await this.request<SessionLog[]>(`/api/patient/session-logs?limit=${limit}`);
      await cacheSessionLogs(logs);
      return logs;
    } catch (err) {
      if (isNetworkFailure(err)) {
        return getCachedSessionLogs();
      }
      throw err;
    }
  }

  async getExerciseLogs(limit = 120): Promise<ExerciseLog[]> {
    try {
      await this.flushOutbox();
      const logs = await this.request<ExerciseLog[]>(`/api/patient/exercise-logs?limit=${limit}`);
      await cacheExerciseLogs(logs);
      return logs;
    } catch (err) {
      if (isNetworkFailure(err)) {
        return getCachedExerciseLogs();
      }
      throw err;
    }
  }

  async saveSessionLog(input: CompleteSessionInput): Promise<SessionLog> {
    try {
      const log = await this.request<SessionLog>('/api/patient/session-logs', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const existing = await getCachedSessionLogs();
      await cacheSessionLogs([log, ...existing.filter((x) => x.id !== log.id)]);
      return log;
    } catch (err) {
      if (isNetworkFailure(err)) {
        await appendOutbox({
          kind: 'session_log',
          payload: input as unknown as Record<string, unknown>,
        });
        const optimistic: SessionLog = {
          id: crypto.randomUUID(),
          patient_id: this.getStoredSession()?.patient_id ?? '',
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
        const existing = await getCachedSessionLogs();
        await cacheSessionLogs([optimistic, ...existing]);
        return optimistic;
      }
      throw err;
    }
  }

  async saveExerciseLog(input: SaveExerciseLogInput): Promise<ExerciseLog> {
    try {
      const log = await this.request<ExerciseLog>('/api/patient/exercise-logs', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const existing = await getCachedExerciseLogs();
      await cacheExerciseLogs([log, ...existing.filter((x) => x.id !== log.id)]);
      return log;
    } catch (err) {
      if (isNetworkFailure(err)) {
        await appendOutbox({
          kind: 'exercise_log',
          payload: input as unknown as Record<string, unknown>,
        });
        const optimistic: ExerciseLog = {
          id: crypto.randomUUID(),
          session_log_id: input.session_log_id,
          patient_id: this.getStoredSession()?.patient_id ?? '',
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
          created_at: new Date().toISOString(),
        };
        const existing = await getCachedExerciseLogs();
        await cacheExerciseLogs([optimistic, ...existing]);
        return optimistic;
      }
      throw err;
    }
  }

  async createRedFlag(input: {
    session_log_id: string | null;
    type: RedFlag['type'];
    details: string;
  }): Promise<RedFlag> {
    try {
      return await this.request<RedFlag>('/api/patient/red-flags', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    } catch (err) {
      if (isNetworkFailure(err)) {
        await appendOutbox({ kind: 'red_flag', payload: input });
        return {
          id: crypto.randomUUID(),
          patient_id: this.getStoredSession()?.patient_id ?? '',
          session_log_id: input.session_log_id,
          type: input.type,
          details: input.details,
          created_at: new Date().toISOString(),
          seen_by_clinician: false,
        };
      }
      throw err;
    }
  }

  async exportMyData(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/patient/export');
  }

  async deleteMyData(): Promise<void> {
    await this.request<void>('/api/patient/me', { method: 'DELETE' });
    this.setStoredSession(null);
    await clearPatientOfflineCache();
  }
}

export const patientRepository = new HttpPatientRepository();
