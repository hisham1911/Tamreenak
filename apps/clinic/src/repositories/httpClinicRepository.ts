import type {
  AlertSettings,
  ClinicRepository,
  ClinicianAuthSession,
  ClinicianNote,
  ClinicianProfile,
  CreatePatientInput,
  Exercise,
  ExerciseAnalyticsRow,
  ExerciseLog,
  InviteToken,
  Patient,
  PatientSummary,
  ProgramBundle,
  RedFlag,
  SaveProgramPlanInput,
  SessionLog,
} from '@tamreenak/core';

const CLINIC_SESSION_KEY = 'tamreenak:clinic:session';
const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class HttpClinicRepository implements ClinicRepository {
  readonly mode = 'dev-api' as const;

  getStoredSession(): ClinicianAuthSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(CLINIC_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ClinicianAuthSession;
      if (parsed.role !== 'clinician' || !parsed.token || !parsed.clinician_id) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private setStoredSession(session: ClinicianAuthSession | null): void {
    if (typeof window === 'undefined') return;
    if (!session) {
      window.localStorage.removeItem(CLINIC_SESSION_KEY);
      return;
    }
    window.localStorage.setItem(CLINIC_SESSION_KEY, JSON.stringify(session));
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
        // ignore
      }
      throw new Error(msg);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async signInWithEmail(email: string, password: string): Promise<ClinicianAuthSession> {
    const data = await this.request<{ token: string; clinician: ClinicianProfile }>(
      '/api/auth/clinician/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    );
    const session: ClinicianAuthSession = {
      token: data.token,
      role: 'clinician',
      clinician_id: data.clinician.id,
      clinician: data.clinician,
    };
    this.setStoredSession(session);
    return session;
  }

  async signInWithDemoMagicLink(): Promise<ClinicianAuthSession> {
    const data = await this.request<{ token: string; clinician: ClinicianProfile }>(
      '/api/auth/clinician/login',
      { method: 'POST', body: JSON.stringify({ magic_link_demo: true }) },
    );
    const session: ClinicianAuthSession = {
      token: data.token,
      role: 'clinician',
      clinician_id: data.clinician.id,
      clinician: data.clinician,
    };
    this.setStoredSession(session);
    return session;
  }

  async signOut(): Promise<void> {
    this.setStoredSession(null);
  }

  async getSettings(): Promise<ClinicianProfile> {
    return this.request<ClinicianProfile>('/api/clinic/settings');
  }

  async updateSettings(
    patch: Partial<
      Pick<ClinicianProfile, 'display_name' | 'clinic_name' | 'whatsapp_number' | 'locale'>
    >,
  ): Promise<ClinicianProfile> {
    const updated = await this.request<ClinicianProfile>('/api/clinic/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    const current = this.getStoredSession();
    if (current) {
      this.setStoredSession({ ...current, clinician: updated });
    }
    return updated;
  }

  async listPatients(): Promise<PatientSummary[]> {
    return this.request<PatientSummary[]>('/api/clinic/patients');
  }

  async createPatientWithInvite(input: CreatePatientInput): Promise<{
    patient: Patient;
    invite: InviteToken;
    rawToken: string;
  }> {
    return this.request('/api/clinic/patients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async generateInvite(patientId: string): Promise<{ invite: InviteToken; rawToken: string }> {
    return this.request(`/api/clinic/patients/${patientId}/invites`, {
      method: 'POST',
      body: '{}',
    });
  }

  async revokeInvite(inviteId: string): Promise<void> {
    await this.request(`/api/clinic/invites/${inviteId}`, { method: 'DELETE' });
  }

  async listInvites(patientId: string): Promise<InviteToken[]> {
    return this.request<InviteToken[]>(`/api/clinic/patients/${patientId}/invites`);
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
    return this.request(`/api/clinic/patients/${patientId}`);
  }

  async savePatientPlan(input: SaveProgramPlanInput): Promise<ProgramBundle> {
    return this.request<ProgramBundle>(`/api/clinic/plans/${input.patient_id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  async copyPlanFromPatient(
    sourcePatientId: string,
    targetPatientId: string,
  ): Promise<ProgramBundle> {
    return this.request<ProgramBundle>(
      `/api/clinic/plans/${targetPatientId}/copy-from/${sourcePatientId}`,
      { method: 'POST', body: '{}' },
    );
  }

  async listTemplates(): Promise<ProgramBundle[]> {
    return this.request<ProgramBundle[]>('/api/clinic/templates');
  }

  async saveAsTemplate(programId: string, nameAr: string, nameEn: string): Promise<ProgramBundle> {
    return this.request<ProgramBundle>('/api/clinic/templates', {
      method: 'POST',
      body: JSON.stringify({ program_id: programId, name_ar: nameAr, name_en: nameEn }),
    });
  }

  async listExercises(): Promise<Exercise[]> {
    return this.request<Exercise[]>('/api/clinic/exercises');
  }

  async upsertExercise(exercise: Partial<Exercise> & { code: string }): Promise<Exercise> {
    return this.request<Exercise>('/api/clinic/exercises', {
      method: 'POST',
      body: JSON.stringify(exercise),
    });
  }

  async uploadExerciseMedia(
    code: string,
    kind: 'poster' | 'frame_start' | 'frame_peak' | 'video_mp4' | 'video_webm',
    dataBase64: string,
  ): Promise<Exercise> {
    return this.request<Exercise>(`/api/clinic/exercises/${encodeURIComponent(code)}/media`, {
      method: 'POST',
      body: JSON.stringify({ kind, data_base64: dataBase64 }),
    });
  }

  async markRedFlagSeen(flagId: string): Promise<void> {
    await this.request(`/api/clinic/red-flags/${flagId}/seen`, { method: 'POST', body: '{}' });
  }

  async replyToNote(input: {
    patient_id: string;
    exercise_log_id?: string | null;
    exercise_id?: string | null;
    patient_note?: string | null;
    body: string;
    visible_to_patient?: boolean;
  }): Promise<ClinicianNote> {
    return this.request<ClinicianNote>('/api/clinic/notes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async markNoteReviewed(noteId: string): Promise<ClinicianNote> {
    return this.request<ClinicianNote>(`/api/clinic/notes/${noteId}/reviewed`, {
      method: 'POST',
      body: '{}',
    });
  }

  async updateAlertSettings(settings: AlertSettings): Promise<AlertSettings> {
    return this.request<AlertSettings>(`/api/clinic/alerts/${settings.patient_id}`, {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  async listInboxNotes(): Promise<Array<ClinicianNote & { patient_name: string }>> {
    return this.request<Array<ClinicianNote & { patient_name: string }>>('/api/clinic/inbox');
  }
}

export const clinicRepository = new HttpClinicRepository();
