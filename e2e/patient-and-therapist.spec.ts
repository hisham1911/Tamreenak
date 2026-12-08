import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertPatientAccessibilityAndTargets,
  assertTherapistAccessibility,
  completeInviteAndConsent,
  DAILY_SESSION_ID,
  DEMO_PATIENT_ID,
  ensurePatientLocale,
  MORNING_SESSION_ID,
  resetAppState,
  SCREENSHOT_DIR,
} from './fixtures';

const ALL_EXERCISE_CODES = [
  'M1',
  'M2',
  'G1',
  'G2',
  'G3',
  'G4',
  'G5',
  'G6',
  'B1',
  'B2',
  'B3',
  'B4',
  'S1',
  'S2',
  'S3',
  'S4',
] as const;

test.describe('Tamreenak E2E Acceptance, Accessibility & Visual Suite', () => {
  test.beforeEach(async ({ page }) => {
    await resetAppState(page);
  });

  test('Flow 1 — Invite sign-in and plain-language Arabic consent', async ({ page }) => {
    await completeInviteAndConsent(page);

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByRole('heading', { name: 'تمارين اليوم' })).toBeVisible();
    await expect(page.getByTestId(`session-pill-${MORNING_SESSION_ID}`)).toBeVisible();
    await expect(page.getByTestId(`session-pill-${DAILY_SESSION_ID}`)).toBeVisible();
    await expect(page.getByTestId('today-exercise-row-M1')).toBeVisible();
    await expect(page.getByTestId('today-exercise-row-M2')).toBeVisible();
  });

  test('Flow 2 — 1-tap session start, 3s hold, tempo ceiling & post-session check-in', async ({
    page,
  }) => {
    await completeInviteAndConsent(page);

    // 1-tap start for Morning In-Bed Routine
    await page.getByTestId('today-start-link').click();
    await expect(page).toHaveURL(new RegExp(`/play/${MORNING_SESSION_ID}`));
    await expect(page.getByTestId('session-player-page')).toBeVisible();

    // Skip 5s Get Ready
    await expect(page.getByTestId('player-get-ready-overlay')).toBeVisible();
    await page.getByTestId('player-skip-get-ready').click();
    await expect(page.getByTestId('player-get-ready-overlay')).toBeHidden();

    // Switch to manual mode and verify tempo ceiling rejects immediate tap
    await page.getByTestId('player-mode-manual').click();
    await page.getByTestId('player-manual-rep-btn').click();
    await expect(page.getByTestId('player-tempo-notice')).toBeVisible();
    await expect(page.getByTestId('player-rep-counter')).toContainText('1 / 8');

    // Switch back to auto tempo, verify 3s hold ring appears and rep 1 completes after full cycle
    await page.getByTestId('player-mode-auto').click();
    const holdRing = page.getByTestId('player-hold-ring');
    await expect(holdRing).toBeVisible({ timeout: 6_000 });
    await expect(holdRing).toContainText(/[1-3]/);

    // Full rep cycle (2.5s concentric + 3s hold + 2.5s eccentric = 8s) advances rep 1 -> rep 2
    await expect(page.getByTestId('player-rep-counter')).toContainText('2 / 8', {
      timeout: 12_000,
    });

    // Advance cleanly through remaining exercises to completion screen
    await page.getByTestId('player-next-btn').click();
    await page.getByTestId('player-next-btn').click();
    await expect(page.getByTestId('player-complete-screen')).toBeVisible();

    // Adjust 0-10 pain slider via keyboard and select feeling
    const painSlider = page.getByRole('slider');
    await painSlider.focus();
    await painSlider.press('ArrowUp');
    await expect(painSlider).toHaveAttribute('aria-valuenow', '3');

    await page.getByRole('button', { name: 'أسهل' }).click();
    await page.getByLabel('ملاحظة اختيارية للأخصائي...').fill('أداء مريح في الصباح');
    await page.getByTestId('player-save-checkin').click();

    // Verify Today screen marks Morning session done and increments streak
    await expect(page).toHaveURL(/\/\?done=1$/);
    await page.getByTestId(`session-pill-${MORNING_SESSION_ID}`).click();
    await expect(page.getByTestId('today-hero-card')).toContainText('تمّت اليوم');
    await expect(page.getByTestId('today-streak-section')).toContainText('1 سلسلة الأيام');
  });

  test('Flow 3 — Pain stop logs red flag, shows calm safety screen, WhatsApp link & therapist alert', async ({
    page,
  }) => {
    await completeInviteAndConsent(page);

    // Select Daily Rehab Program and start
    await page.getByTestId(`session-pill-${DAILY_SESSION_ID}`).click();
    await page.getByTestId('today-start-link').click();
    await expect(page.getByTestId('session-player-page')).toBeVisible();

    // Always-visible Stop / I feel pain works in GetReady and during active movement
    await expect(page.getByTestId('player-stop-pain-btn')).toBeVisible();
    await page.getByTestId('player-skip-get-ready').click();
    await expect(page.getByTestId('player-stop-pain-btn')).toBeVisible();

    await page.getByTestId('player-stop-pain-btn').click();
    await expect(page.getByTestId('pain-stop-modal')).toBeVisible();

    await page.getByTestId('pain-stop-pain-increased').click();
    await expect(page.getByTestId('safety-stop-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'توقّفنا حرصاً على سلامتك' })).toBeVisible();

    const whatsappHref = await page.getByTestId('safety-whatsapp-link').getAttribute('href');
    expect(whatsappHref).toMatch(/^https:\/\/wa\.me\/201000000000\?text=/);

    // Verify red flag appears on Therapist Dashboard patients roster
    await page.goto('/therapist/patients');
    const patientRow = page.locator('tbody tr', { hasText: 'أحمد المنصور' });
    await expect(patientRow).toBeVisible();
    await expect(patientRow).toContainText('1 جديد');
  });

  test('Flow 4 — Offline airplane-mode session execution via Service Worker and IndexedDB', async ({
    context,
    page,
  }) => {
    await completeInviteAndConsent(page);

    // Wait for Workbox Service Worker registration and precache activation
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 10_000)),
      ]);
      return Boolean(reg?.active);
    });
    expect(swReady).toBe(true);

    try {
      await context.setOffline(true);
      await page.reload();

      // Offline banner & Today exercises render from cache + IndexedDB
      await expect(page.getByRole('status')).toContainText('تعمل الآن دون اتصال بالإنترنت');
      await expect(page.getByTestId('today-page')).toBeVisible();
      await expect(page.getByTestId('today-exercise-row-M1')).toBeVisible();

      // Open Session Player offline and run it
      await page.getByTestId('today-start-link').click();
      await expect(page.getByTestId('session-player-page')).toBeVisible();
      await page.getByTestId('player-skip-get-ready').click();
      await expect(page.getByTestId('player-hold-ring')).toBeVisible({ timeout: 6_000 });

      // Complete check-in offline cleanly
      await page.getByTestId('player-next-btn').click();
      await page.getByTestId('player-next-btn').click();
      await expect(page.getByTestId('player-complete-screen')).toBeVisible();
      await page.getByTestId('player-save-checkin').click();
      await expect(page).toHaveURL(/\/\?done=1$/);
      await page.getByTestId(`session-pill-${MORNING_SESSION_ID}`).click();
      await expect(page.getByTestId('today-hero-card')).toContainText('تمّت اليوم');
    } finally {
      await context.setOffline(false);
    }
  });

  test('Flow 5 — Therapist dashboard adherence, red flag triage & Program Builder update', async ({
    page,
  }) => {
    await completeInviteAndConsent(page);

    // Trigger a red flag so the therapist dashboard displays both adherence % and an active red flag
    await page.getByTestId('today-start-link').click();
    await page.getByTestId('player-stop-pain-btn').click();
    await page.getByTestId('pain-stop-pain-increased').click();
    await expect(page.getByTestId('safety-stop-screen')).toBeVisible();

    await page.goto('/therapist');
    const patientRow = page.locator('tbody tr', { hasText: 'أحمد المنصور' });
    await expect(patientRow).toBeVisible();
    await expect(patientRow).toContainText('%');
    await expect(patientRow).toContainText('1 جديد');

    // Open Program Builder for demo patient
    await patientRow.getByRole('link', { name: 'البرنامج' }).click();
    await expect(page).toHaveURL(new RegExp(`/therapist/programs/${DEMO_PATIENT_ID}`));

    // Apply Morning template, adjust sets/reps/side on first item, and save
    await page.getByLabel('تطبيق قالب جاهز').selectOption({ label: 'قالب روتين الصباح في السرير' });
    await page.getByRole('button', { name: 'تطبيق القالب' }).click();
    await expect(page.getByRole('status')).toContainText('تم تطبيق القالب');

    const firstExerciseCard = page.locator('section ul li', { hasText: 'M1' }).last();
    await firstExerciseCard.getByLabel('المجموعات').fill('4');
    await firstExerciseCard.getByLabel('التكرارات').fill('12');
    await firstExerciseCard.getByLabel('الجانب').selectOption('both');

    await page.getByRole('button', { name: 'حفظ البرنامج' }).click();
    await expect(page.getByRole('status')).toContainText(
      'تم حفظ البرنامج وتحديثه لدى المريض بنجاح',
    );

    // Switch back to demo patient session and verify updated program dose reflects on Today screen
    await page.goto('/invite/TAMREENAK-DEMO');
    await expect(page.getByTestId('today-page')).toBeVisible();
    await expect(page.getByTestId('today-exercise-row-M1')).toContainText('4×12');
  });

  test('Accessibility (axe-core WCAG 2A/2AA, 48px targets, 18px+ body) in AR & EN', async ({
    page,
  }) => {
    await completeInviteAndConsent(page);

    for (const locale of ['ar', 'en'] as const) {
      await ensurePatientLocale(page, locale);

      // Today screen
      await expect(page.getByTestId('today-page')).toBeVisible();
      await assertPatientAccessibilityAndTargets(page, `Today (${locale})`);

      // Exercise Detail Sheet (all 3 tabs)
      await page.getByTestId('today-exercise-row-M1').click();
      await expect(page.getByTestId('exercise-detail-sheet')).toBeVisible();
      await assertPatientAccessibilityAndTargets(page, `Exercise Detail Sheet (${locale})`);
      const musclesTabLabel = locale === 'ar' ? 'العضلات' : 'Muscles';
      await page.getByRole('tab', { name: musclesTabLabel }).click();
      await assertPatientAccessibilityAndTargets(page, `Detail Sheet Muscles Tab (${locale})`);
      const howToTabLabel = locale === 'ar' ? 'طريقة الأداء' : 'How to do';
      await page.getByRole('tab', { name: howToTabLabel }).click();
      await assertPatientAccessibilityAndTargets(page, `Detail Sheet How-To Tab (${locale})`);
      await page.getByRole('button', { name: locale === 'ar' ? 'إغلاق' : 'Close' }).click();

      // Settings screen
      await page.goto('/settings');
      await expect(page.getByTestId('settings-page')).toBeVisible();
      await assertPatientAccessibilityAndTargets(page, `Settings (${locale})`);

      // Session Player screen (active movement phase; clear any prior player snapshot so GetReady appears)
      await page.evaluate(() => {
        window.localStorage.removeItem('tamreenak:active-player-snapshot');
      });
      await page.goto(`/play/${MORNING_SESSION_ID}`);
      await expect(page.getByTestId('session-player-page')).toBeVisible();
      await page.getByTestId('player-skip-get-ready').click();
      await assertPatientAccessibilityAndTargets(page, `Session Player (${locale})`);

      // Return to Today for next locale iteration
      await page.goto('/');
    }

    // Therapist Dashboard in AR & EN
    await page.goto('/therapist/patients');
    await expect(page.locator('tbody tr', { hasText: 'أحمد المنصور' })).toBeVisible();
    await assertTherapistAccessibility(page, 'Therapist Dashboard (ar)');

    await page.getByRole('button', { name: /Switch to English|التبديل للعربية/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await assertTherapistAccessibility(page, 'Therapist Dashboard (en)');
  });

  test('Visual screenshots at 375x812 & 1280x800 (AR/EN) + 16-exercise Contact Sheet', async ({
    page,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await completeInviteAndConsent(page);

    // 1. Mobile 375x812 (AR)
    await page.setViewportSize({ width: 375, height: 812 });
    await ensurePatientLocale(page, 'ar');
    await expect(page.getByTestId('today-exercise-row-M1')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'today-ar-375.png'),
      fullPage: true,
    });

    // Exercise Detail Sheet (AR 375x812)
    await page.getByTestId('today-exercise-row-M1').click();
    await expect(page.getByTestId('exercise-detail-sheet')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'detail-sheet-ar-375.png'),
    });
    await page.getByRole('button', { name: 'إغلاق' }).click();

    // Session Player (AR 375x812)
    await page.getByTestId('today-start-link').click();
    await expect(page.getByTestId('session-player-page')).toBeVisible();
    await page.getByTestId('player-skip-get-ready').click();
    await expect(page.getByTestId('player-hold-ring')).toBeVisible({ timeout: 6_000 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'player-ar-375.png'),
    });

    // Mobile 375x812 (EN)
    await page.goto('/');
    await ensurePatientLocale(page, 'en');
    await expect(page.getByRole('heading', { name: "Today's Plan" })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'today-en-375.png'),
      fullPage: true,
    });

    // 2. Desktop 1280x800 (AR & EN)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'today-en-1280.png'),
      fullPage: true,
    });

    await ensurePatientLocale(page, 'ar');
    await expect(page.getByRole('heading', { name: 'تمارين اليوم' })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'today-ar-1280.png'),
      fullPage: true,
    });

    // Therapist Dashboard 1280x800 (AR & EN)
    await page.goto('/therapist/patients');
    await expect(page.locator('tbody tr', { hasText: 'أحمد المنصور' })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'therapist-ar-1280.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: /Switch to English/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('tbody tr', { hasText: 'أحمد المنصور' })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'therapist-en-1280.png'),
      fullPage: true,
    });

    // 3. Contact Sheet verifying all 16 reviewed exercises
    await page.goto('/dev/contact-sheet');
    await expect(
      page.getByRole('heading', { name: 'MotionFigure Contact Sheet (Dev)' }),
    ).toBeVisible();
    await expect(page.getByText('Reviewed: 16')).toBeVisible();
    await expect(page.getByText('Draft: 0')).toBeVisible();
    for (const code of ALL_EXERCISE_CODES) {
      await expect(page.getByRole('heading', { name: new RegExp(`^${code}\\s—`) })).toBeVisible();
    }
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'contact-sheet-16.png'),
      fullPage: true,
    });
  });
});
