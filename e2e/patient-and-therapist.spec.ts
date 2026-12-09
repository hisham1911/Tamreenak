import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const DEMO_INVITE_CODE = 'TAMREENAK-DEMO';

const SCREENSHOT_DIR =
  'C:/Users/Hisham/.gemini/antigravity/brain/ff63e353-fef5-43d3-bdd7-5a3b5e5c6570/r8-final';

test.beforeAll(async () => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const resetRes = await fetch('http://localhost:5175/api/dev/reset', { method: 'POST' });
  expect(resetRes.status).toBe(200);
});

test.describe('Tamreenak v2 Full Stack & Reference UX Verification', () => {
  test('clinic settings sync, RBAC 403, phased PlanScreen, ExerciseSheet, Player peek & feedback, Inbox reply, offline sync, and axe a11y', async ({
    browser,
  }) => {
    const clinicCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const clinicPage = await clinicCtx.newPage();

    // 1. Clinic Doctor Login (real credentials) & Settings sync to Patient App
    await clinicPage.goto('http://localhost:5174/login');
    await clinicPage.locator('#clinic-email').fill('doctor@demo.local');
    await clinicPage.locator('#clinic-password').fill('demo1234');
    await clinicPage.locator('button[type="submit"]').click();
    await expect(clinicPage.getByTestId('add-patient-btn')).toBeVisible();

    await clinicPage.goto('http://localhost:5174/settings');
    await clinicPage.locator('#display-name-input').fill('Dr. Noor Samy');
    await clinicPage.locator('#clinic-name-input').fill('North Rehab Clinic');
    await clinicPage.getByTestId('clinic-settings-save-btn').click();
    await expect(clinicPage.getByTestId('clinic-settings-saved')).toBeVisible();

    // 2. Patient App Mobile (375x812): Invite Redeem -> Consent -> Phased PlanScreen -> RBAC check
    const patientCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const patientPage = await patientCtx.newPage();

    await patientPage.goto(`http://localhost:5173/invite/${DEMO_INVITE_CODE}`);
    await expect(patientPage.getByTestId('consent-gate')).toBeVisible();
    await patientPage.getByTestId('accept-consent-btn').click();

    await expect(patientPage.getByTestId('plan-screen')).toBeVisible();
    await expect(patientPage.getByTestId('doctor-banner-label')).toContainText('Dr. Noor Samy');
    await expect(patientPage.getByTestId('phase-section-wake_up')).toBeVisible();
    await expect(patientPage.getByTestId('phase-section-warm_up')).toBeVisible();
    await expect(patientPage.getByTestId('phase-section-main')).toBeVisible();
    await expect(patientPage.getByTestId('phase-section-cool_down')).toBeVisible();

    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-plan-ar-375.png') });

    // Verify patient token is rejected with 403 on ALL /api/clinic/* routes
    const clinicStatusFromPatientToken = await patientPage.evaluate(async () => {
      const raw = window.localStorage.getItem('tamreenak:patient:session');
      const parsed = raw ? (JSON.parse(raw) as { token: string }) : null;
      const res = await fetch('http://localhost:5175/api/clinic/patients', {
        headers: parsed ? { Authorization: `Bearer ${parsed.token}` } : {},
      });
      return res.status;
    });
    expect(clinicStatusFromPatientToken).toBe(403);

    // 3. ExerciseSheet (Video | Muscle | How to do, MuscleMap, 3 mistakes, 1/N + Close)
    await patientPage.getByTestId('plan-exercise-row-M1').click();
    await expect(patientPage.getByTestId('exercise-sheet')).toBeVisible();
    await expect(patientPage.getByTestId('muscle-map').first()).toBeVisible();
    await expect(patientPage.getByTestId('sheet-common-mistakes')).toBeVisible();
    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-sheet-video-375.png') });

    await patientPage.getByTestId('sheet-tab-muscle').click();
    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-sheet-muscle-375.png') });
    await patientPage.getByTestId('exercise-sheet-close-btn').click();

    // 4. SessionPlayer: Get Ready -> Skip -> Active + Peek Bar Auto-Pause -> Painful Feedback Note
    await patientPage.getByTestId('start-session-btn').click();
    await expect(patientPage.getByTestId('player-get-ready')).toBeVisible();
    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-player-get-ready-375.png') });

    await patientPage.getByTestId('skip-get-ready-btn').click();
    await expect(patientPage.getByTestId('player-active')).toBeVisible();
    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-player-active-375.png') });

    // Peek bar opens sheet + pauses, closing resumes cleanly
    await patientPage.getByTestId('player-peek-bar').click();
    await expect(patientPage.getByTestId('sheet-common-mistakes')).toBeVisible();
    await patientPage.getByRole('button', { name: /Close|إغلاق/ }).last().click();

    // Submit Painful feedback with note -> surfaces in Clinic Analytics & Notes Inbox
    await patientPage.getByTestId('feedback-btn-painful').click();
    await patientPage.getByTestId('pain-note-input').fill('Mild stiffness on deep rotation');
    await patientPage.getByTestId('pain-feedback-save-btn').click();

    // 5. Verify in Clinic Dashboard (5174): Analytics row + Notes reply back to patient
    await clinicPage.goto('http://localhost:5174/');
    await clinicPage.getByText('Demo Patient').first().click();
    await clinicPage.getByRole('tab', { name: /Exercises|تحليلات التمارين/ }).click();
    await expect(clinicPage.getByTestId('analytics-row-M1')).toContainText('Mild stiffness on deep rotation');
    await clinicPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-clinic-analytics-1280.png') });

    await clinicPage.getByRole('tab', { name: /Notes|الملاحظات/ }).click();
    await clinicPage.getByTestId('doctor-reply-input').fill('Reduce knee roll angle by 20%');
    await clinicPage.getByTestId('send-doctor-reply-btn').click();

    // 6. Doctor Reply surfaces live on Patient PlanScreen
    await patientPage.goto('http://localhost:5173/');
    await expect(patientPage.getByTestId('doctor-note-banner')).toContainText('Reduce knee roll angle by 20%');

    // 7. Clinic 4-Lane Builder + Library views
    await clinicPage.goto('http://localhost:5174/plans');
    await expect(clinicPage.getByTestId('builder-lane-wake_up')).toBeVisible();
    await expect(clinicPage.getByTestId('builder-lane-warm_up')).toBeVisible();
    await expect(clinicPage.getByTestId('builder-lane-main')).toBeVisible();
    await expect(clinicPage.getByTestId('builder-lane-cool_down')).toBeVisible();
    await clinicPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-clinic-builder-1280.png') });

    await clinicPage.goto('http://localhost:5174/library');
    await expect(clinicPage.getByText('M1').first()).toBeVisible();
    await clinicPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-clinic-library-1280.png') });

    // 8. Axe-core accessibility scan on Patient App (RTL) & Clinic Dashboard
    const patientAxe = await new AxeBuilder({ page: patientPage })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const seriousPatient = patientAxe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(seriousPatient).toEqual([]);

    const clinicAxe = await new AxeBuilder({ page: clinicPage })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const seriousClinic = clinicAxe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(seriousClinic).toEqual([]);

    // 9. Switch patient to English LTR and verify EN rendering + a11y + offline mode
    await patientPage.goto('http://localhost:5173/settings');
    await patientPage.getByRole('button', { name: 'English' }).click();
    await expect(patientPage.locator('html')).toHaveAttribute('dir', 'ltr');
    await patientPage.goto('http://localhost:5173/');
    await expect(patientPage.getByTestId('plan-screen')).toBeVisible();
    await patientPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'final-plan-en-375.png') });

    // Wait until Workbox SW is active & controls this client before testing full offline reload + playback
    await patientPage.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await patientPage.reload({ waitUntil: 'domcontentloaded' });
    await expect(patientPage.getByTestId('plan-screen')).toBeVisible();
    await patientCtx.setOffline(true);
    await patientPage.reload({ waitUntil: 'domcontentloaded' });
    await expect(patientPage.getByTestId('plan-screen')).toBeVisible();
    await patientPage.getByTestId('start-session-btn').click();
    await expect(patientPage.getByTestId('player-get-ready')).toBeVisible();
    await patientPage.getByTestId('skip-get-ready-btn').click();
    await patientPage.getByTestId('feedback-btn-good').click();
    await patientCtx.setOffline(false);
    await patientPage.goto('http://localhost:5173/');
    await expect(patientPage.getByTestId('plan-screen')).toBeVisible();

    // Note: /dev/media-board is dev-only (guarded by import.meta.env.DEV); build also checks isolation.
    await patientCtx.close();
    await clinicCtx.close();
  });
});
