import type http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEMO_CLINICIAN_EMAIL,
  DEMO_CLINICIAN_PASSWORD,
  DEMO_INVITE_CODE,
  EXERCISE_IDS,
} from '@tamreenak/content';
import { openDatabase } from '../db.ts';
import { createDevApiServer } from '../app.ts';

let server: http.Server;
let baseUrl = '';
const db = openDatabase(':memory:');

beforeAll(async () => {
  server = createDevApiServer(db, process.cwd());
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('dev-api auth isolation, settings sync, and phased plans', () => {
  it('enforces patient vs clinician RBAC, syncs clinician settings to /api/patient/me, and sorts phases', async () => {
    // 1. Patient redeems demo invite
    const redeemRes = await fetch(`${baseUrl}/api/auth/patient/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: DEMO_INVITE_CODE }),
    });
    expect(redeemRes.status).toBe(200);
    const redeemJson = (await redeemRes.json()) as {
      session: { token: string; patient_id: string };
      profile: { doctor: { display_name: string; clinic_name: string } };
    };
    expect(redeemJson.profile.doctor.display_name).toBe('Dr. Demo');

    // 2. Patient token receives 403 on ALL /api/clinic/* routes
    const forbiddenClinic = await fetch(`${baseUrl}/api/clinic/patients`, {
      headers: { Authorization: `Bearer ${redeemJson.session.token}` },
    });
    expect(forbiddenClinic.status).toBe(403);

    // 3. Clinician signs in and updates Settings -> immediately reflected in /api/patient/me
    const loginRes = await fetch(`${baseUrl}/api/auth/clinician/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEMO_CLINICIAN_EMAIL, password: DEMO_CLINICIAN_PASSWORD }),
    });
    expect(loginRes.status).toBe(200);
    const { token: clinicToken } = (await loginRes.json()) as { token: string };

    const putSettings = await fetch(`${baseUrl}/api/clinic/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clinicToken}`,
      },
      body: JSON.stringify({
        display_name: 'Dr. Test Clinic',
        clinic_name: 'Central Rehab Unit',
      }),
    });
    expect(putSettings.status).toBe(200);

    const meRes = await fetch(`${baseUrl}/api/patient/me`, {
      headers: { Authorization: `Bearer ${redeemJson.session.token}` },
    });
    expect(meRes.status).toBe(200);
    const meJson = (await meRes.json()) as {
      doctor: { display_name: string; clinic_name: string };
    };
    expect(meJson.doctor.display_name).toBe('Dr. Test Clinic');
    expect(meJson.doctor.clinic_name).toBe('Central Rehab Unit');

    // 4. Clinician saves deliberately unsorted phase items -> dev-api persists canonical phased order
    const savePlanRes = await fetch(
      `${baseUrl}/api/clinic/plans/${redeemJson.session.patient_id}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clinicToken}`,
        },
        body: JSON.stringify({
          name_ar: 'خطة اختبار',
          name_en: 'Test Program',
          phase: 1,
          sessions: [
            {
              name_ar: 'جلسة',
              name_en: 'Session',
              habit_cue_ar: '',
              habit_cue_en: '',
              days_of_week: [0, 1, 2, 3, 4, 5, 6],
              reminder_times: ['08:00'],
              target_minutes: 10,
              items: [
                {
                  exercise_id: EXERCISE_IDS.S1,
                  phase: 'cool_down',
                  order_index: 0,
                  sets: 2,
                  reps: 7,
                },
                {
                  exercise_id: EXERCISE_IDS.M1,
                  phase: 'wake_up',
                  order_index: 1,
                  sets: 1,
                  reps: 8,
                },
              ],
            },
          ],
        }),
      },
    );
    expect(savePlanRes.status).toBe(200);
    const savedPlan = (await savePlanRes.json()) as {
      sessions: Array<{ items: Array<{ phase: string }> }>;
    };
    expect(savedPlan.sessions[0]?.items.map((x) => x.phase)).toEqual(['wake_up', 'cool_down']);
  });
});
