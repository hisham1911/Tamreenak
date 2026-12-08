import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEMO_INVITE_CODE,
  DEMO_PATIENT_ID,
  DEMO_THERAPIST_ID,
  EXERCISE_IDS,
} from '@/data/catalog/exercises.seed';
import {
  GLOBAL_BREATHING,
  GLOBAL_GENERAL_TIPS,
  GLOBAL_STOP_WARNINGS,
  MEDICAL_DISCLAIMER,
} from '@/data/catalog/guidance.seed';
import { getRepository } from '@/repositories';
import { closeLocalDb, DB_NAME, getLocalDb } from '@/repositories/local/db';
import { LocalIndexedDbRepository } from '@/repositories/local/indexedDbRepository';

async function resetIndexedDb(): Promise<void> {
  await closeLocalDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete test database'));
    req.onblocked = () => resolve();
  });
}

describe('LocalIndexedDbRepository', () => {
  let repo: LocalIndexedDbRepository;

  beforeEach(async () => {
    await resetIndexedDb();
    repo = new LocalIndexedDbRepository();
  });

  it('pre-seeds all 16 exercises, global guidance, demo patient, 2-session program, and 2 templates', async () => {
    const exercises = await repo.listExercises(true);
    expect(exercises).toHaveLength(16);

    const leftRightCodes = exercises
      .filter((ex) => ex.left_right)
      .map((ex) => ex.code)
      .sort();
    expect(leftRightCodes).toEqual(['B4', 'G4', 'S1', 'S3', 'S4']);

    const m1 = exercises.find((ex) => ex.code === 'M1');
    expect(m1).toBeDefined();
    expect(m1?.left_right).toBe(false);
    expect(m1?.goal_ar).toBe('TODO_THERAPIST_REVIEW');
    expect(m1?.source_notes).toContain('TODO_THERAPIST_REVIEW');

    for (const ex of exercises) {
      const byteLength = new TextEncoder().encode(ex.animation_json).length;
      expect(byteLength).toBeLessThan(5120);
      const parsed = JSON.parse(ex.animation_json) as { status: string; keyframes: unknown[] };
      expect(ex.status).toBe('reviewed');
      expect(parsed.status).toBe('reviewed');
      expect(parsed.keyframes.length).toBeGreaterThanOrEqual(3);
      expect(ex.mistakes_ar).toContain('TODO_THERAPIST_REVIEW');
      expect(ex.mistakes_en).toContain('TODO_THERAPIST_REVIEW');
    }

    expect(GLOBAL_GENERAL_TIPS).toHaveLength(5);
    expect(GLOBAL_STOP_WARNINGS).toHaveLength(3);
    expect(GLOBAL_BREATHING.ar.length).toBeGreaterThan(10);
    expect(MEDICAL_DISCLAIMER.en.length).toBeGreaterThan(10);

    const therapist = await repo.getProfile(DEMO_THERAPIST_ID);
    expect(therapist?.name).toBe('أ. علياء السيد — مركز فيزيو كير (تجريبي)');

    const patient = await repo.getPatient(DEMO_PATIENT_ID);
    expect(patient?.name).toBe('أحمد المنصور');
    expect(patient?.whatsapp_number).toBe('+201000000000');

    const activeProgram = await repo.getActiveProgramBundle(DEMO_PATIENT_ID);
    expect(activeProgram).not.toBeNull();
    expect(activeProgram?.program.active).toBe(true);
    expect(activeProgram?.sessions).toHaveLength(2);
    expect(activeProgram?.sessions[0]?.target_minutes).toBe(5);
    expect(activeProgram?.sessions[0]?.items).toHaveLength(2);
    expect(activeProgram?.sessions[1]?.items).toHaveLength(14);

    const templates = await repo.listTemplates(DEMO_THERAPIST_ID);
    expect(templates).toHaveLength(2);
    expect(templates.every((tpl) => tpl.program.is_template)).toBe(true);
  });

  it('factory returns LocalIndexedDbRepository when Supabase env vars are unset', async () => {
    const resolved = await getRepository();
    expect(resolved.mode).toBe('local');
  });

  it('redeems TAMREENAK-DEMO invite token and persists auth session', async () => {
    const auth = await repo.redeemInviteToken(DEMO_INVITE_CODE);
    expect(auth.role).toBe('patient');
    expect(auth.patient_id).toBe(DEMO_PATIENT_ID);

    const current = await repo.getCurrentAuthSession();
    expect(current).toEqual(auth);
  });

  it('rejects invalid, revoked, and expired invite tokens cleanly', async () => {
    await expect(repo.redeemInviteToken('WRONG-CODE')).rejects.toThrow('INVALID_OR_EXPIRED_INVITE');
    await expect(repo.redeemInviteToken('   ')).rejects.toThrow('INVALID_OR_EXPIRED_INVITE');

    const { invite, rawToken } = await repo.generateInviteToken(DEMO_THERAPIST_ID, DEMO_PATIENT_ID);
    await repo.revokeInviteToken(invite.id);
    await expect(repo.redeemInviteToken(rawToken)).rejects.toThrow('INVALID_OR_EXPIRED_INVITE');

    // Create an expired token and verify rate-limit lockout after 5 attempts
    const { invite: expInvite, rawToken: expToken } = await repo.generateInviteToken(
      DEMO_THERAPIST_ID,
      DEMO_PATIENT_ID,
    );
    const db = await getLocalDb();
    await db.put('invite_tokens', {
      ...expInvite,
      expires_at: '2020-01-01T00:00:00.000Z',
    });

    for (let i = 0; i < 5; i += 1) {
      await expect(repo.redeemInviteToken(expToken)).rejects.toThrow('INVALID_OR_EXPIRED_INVITE');
    }
    await expect(repo.redeemInviteToken(expToken)).rejects.toThrow('TOO_MANY_ATTEMPTS');
  });

  it('records consent acceptance idempotently', async () => {
    const before = await repo.getPatient(DEMO_PATIENT_ID);
    expect(before?.consent_accepted_at).toBeNull();

    await repo.acceptConsent(DEMO_PATIENT_ID);
    const afterFirst = await repo.getPatient(DEMO_PATIENT_ID);
    expect(afterFirst?.consent_accepted_at).not.toBeNull();

    await repo.acceptConsent(DEMO_PATIENT_ID);
    const afterSecond = await repo.getPatient(DEMO_PATIENT_ID);
    expect(afterSecond?.consent_accepted_at).toBe(afterFirst?.consent_accepted_at);
  });

  it('saves session completion logs and red flags and updates therapist patient summary', async () => {
    const bundle = await repo.getActiveProgramBundle(DEMO_PATIENT_ID);
    const morningSession = bundle?.sessions[0];
    expect(morningSession).toBeDefined();

    const nowIso = new Date().toISOString();
    const savedLog = await repo.saveSessionCompletion({
      session_log: {
        patient_id: DEMO_PATIENT_ID,
        session_id: morningSession!.id,
        started_at: nowIso,
        completed_at: nowIso,
        status: 'partial',
        skip_reason: null,
        used_short_version: false,
        pain_score: 7,
        feeling: 'harder',
        note: 'Pain increased during M2',
      },
      exercise_logs: [
        {
          exercise_id: EXERCISE_IDS.M1,
          sets_done: 2,
          reps_done: 8,
          stopped_reason: null,
        },
        {
          exercise_id: EXERCISE_IDS.M2,
          sets_done: 1,
          reps_done: 3,
          stopped_reason: 'pain_increased',
        },
      ],
      red_flag: {
        patient_id: DEMO_PATIENT_ID,
        type: 'pain_increased',
        details: 'Pain spread down left leg',
      },
    });

    const logs = await repo.getSessionLogs(DEMO_PATIENT_ID);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.id).toBe(savedLog.id);

    const exLogs = await repo.getExerciseLogs(savedLog.id);
    expect(exLogs).toHaveLength(2);

    const redFlags = await repo.listRedFlags(DEMO_PATIENT_ID);
    expect(redFlags).toHaveLength(1);
    expect(redFlags[0]?.seen_by_therapist).toBe(false);

    const summaries = await repo.listTherapistPatients(DEMO_THERAPIST_ID);
    const demoSummary = summaries.find((s) => s.patient.id === DEMO_PATIENT_ID);
    expect(demoSummary?.unseen_red_flags_count).toBe(1);
    expect(demoSummary?.last_pain_score).toBe(7);
    expect(demoSummary?.adherence_7d_pct).toBeGreaterThan(0);

    await repo.markRedFlagSeen(redFlags[0]!.id);
    const updatedSummaries = await repo.listTherapistPatients(DEMO_THERAPIST_ID);
    const updatedDemo = updatedSummaries.find((s) => s.patient.id === DEMO_PATIENT_ID);
    expect(updatedDemo?.unseen_red_flags_count).toBe(0);
  });

  it('enforces single active non-template program invariant in saveProgramBundle and duplicateAsNextPhase', async () => {
    const initialActive = await repo.getActiveProgramBundle(DEMO_PATIENT_ID);
    expect(initialActive).not.toBeNull();
    const initialProgramId = initialActive!.program.id;

    const customBundle = await repo.saveProgramBundle(DEMO_THERAPIST_ID, {
      patient_id: DEMO_PATIENT_ID,
      is_template: false,
      name_ar: 'برنامج مخصص',
      name_en: 'Custom Program',
      phase: 1,
      active: true,
      sessions: [
        {
          name_ar: 'جلسة مسائية',
          name_en: 'Evening Session',
          habit_cue_ar: 'بعد العشاء',
          habit_cue_en: 'After dinner',
          days_of_week: [0, 2, 4],
          reminder_times: ['20:00'],
          target_minutes: 10,
          short_version_exercise_ids: [EXERCISE_IDS.G5],
          order_index: 0,
          items: [
            {
              exercise_id: EXERCISE_IDS.G5,
              order_index: 0,
              sets: 3,
              reps: 10,
              hold_sec: 3,
              rest_sec: 30,
              side: 'none',
              duration_override_sec: null,
              notes_ar: '',
              notes_en: '',
            },
          ],
        },
      ],
    });

    const allProgramsAfterSave = await repo.getPatientPrograms(DEMO_PATIENT_ID);
    expect(allProgramsAfterSave).toHaveLength(2);
    expect(allProgramsAfterSave.filter((b) => b.program.active)).toHaveLength(1);
    expect(
      allProgramsAfterSave.find((b) => b.program.id === initialProgramId)?.program.active,
    ).toBe(false);

    const activeNow = await repo.getActiveProgramBundle(DEMO_PATIENT_ID);
    expect(activeNow?.program.id).toBe(customBundle.program.id);

    const nextPhase = await repo.duplicateAsNextPhase(customBundle.program.id, DEMO_PATIENT_ID);
    expect(nextPhase.program.phase).toBe(2);
    expect(nextPhase.program.active).toBe(true);
    expect(nextPhase.sessions).toHaveLength(1);
    expect(nextPhase.sessions[0]?.items).toHaveLength(1);

    const allProgramsAfterDup = await repo.getPatientPrograms(DEMO_PATIENT_ID);
    expect(allProgramsAfterDup).toHaveLength(3);
    expect(allProgramsAfterDup.filter((b) => b.program.active)).toHaveLength(1);
    expect(allProgramsAfterDup.find((b) => b.program.active)?.program.id).toBe(
      nextPhase.program.id,
    );
  });

  it('uploads exercise video locally and updates exercise video_url', async () => {
    const file = new File([new Uint8Array([0, 1, 2, 3])], 'bridge-demo.mp4', {
      type: 'video/mp4',
    });
    const videoUrl = await repo.uploadExerciseVideo(EXERCISE_IDS.G5, file);
    expect(videoUrl.startsWith('data:video/mp4')).toBe(true);

    const updated = await repo.getExerciseById(EXERCISE_IDS.G5);
    expect(updated?.video_url).toBe(videoUrl);
  });

  it('exports full patient data and permanently deletes patient data on deletePatientData', async () => {
    await repo.redeemInviteToken(DEMO_INVITE_CODE);
    const bundle = await repo.getActiveProgramBundle(DEMO_PATIENT_ID);
    const sessionId = bundle!.sessions[0]!.id;

    await repo.saveSessionCompletion({
      session_log: {
        patient_id: DEMO_PATIENT_ID,
        session_id: sessionId,
        started_at: '2026-01-02T07:30:00.000Z',
        completed_at: '2026-01-02T07:35:00.000Z',
        status: 'completed',
        skip_reason: null,
        used_short_version: false,
        pain_score: 2,
        feeling: 'easier',
        note: 'Felt calm',
      },
      exercise_logs: [
        {
          exercise_id: EXERCISE_IDS.M1,
          sets_done: 2,
          reps_done: 8,
          stopped_reason: null,
        },
      ],
    });

    await repo.logMessage({
      patient_id: DEMO_PATIENT_ID,
      therapist_id: DEMO_THERAPIST_ID,
      direction: 'patient_to_therapist',
      channel: 'whatsapp',
      body: 'Quick check-in',
    });

    const exported = await repo.exportPatientData(DEMO_PATIENT_ID);
    expect(exported.patient.id).toBe(DEMO_PATIENT_ID);
    expect(exported.programs).toHaveLength(1);
    expect(exported.session_logs).toHaveLength(1);
    expect(exported.exercise_logs).toHaveLength(1);
    expect(exported.messages).toHaveLength(1);

    await repo.deletePatientData(DEMO_PATIENT_ID);

    expect(await repo.getPatient(DEMO_PATIENT_ID)).toBeNull();
    expect(await repo.getActiveProgramBundle(DEMO_PATIENT_ID)).toBeNull();
    expect(await repo.getSessionLogs(DEMO_PATIENT_ID)).toHaveLength(0);
    expect(await repo.getMessages(DEMO_PATIENT_ID)).toHaveLength(0);
    expect(await repo.listInviteTokens(DEMO_PATIENT_ID)).toHaveLength(0);
    expect(await repo.getCurrentAuthSession()).toBeNull();

    // Templates and exercise catalog must remain intact
    expect(await repo.listExercises(true)).toHaveLength(16);
    expect(await repo.listTemplates(DEMO_THERAPIST_ID)).toHaveLength(2);
  });
});
