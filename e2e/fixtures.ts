import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import path from 'node:path';

export const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'screenshots');

export const DEMO_INVITE_CODE = 'TAMREENAK-DEMO';
export const DEMO_PATIENT_ID = '00000000-0000-4000-8000-000000000002';
export const MORNING_SESSION_ID = '00000000-0000-4000-8300-000000000001';
export const DAILY_SESSION_ID = '00000000-0000-4000-8300-000000000002';

export interface TouchTargetViolation {
  tag: string;
  text: string;
  width: number;
  height: number;
}

export interface PatientUiAuditResult {
  bodyFontSizePx: number;
  violations: TouchTargetViolation[];
}

/**
 * Resets browser-local persistence (IndexedDB, localStorage, sessionStorage,
 * CacheStorage, and Service Workers) so a page can start from a clean seeded state.
 */
export async function resetAppState(page: Page): Promise<void> {
  if (!page.url().startsWith('http://localhost:4173')) {
    await page.goto('/invite');
  }

  await page.evaluate(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();

    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }

    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }

    const deleteDb = (name: string) =>
      new Promise<void>((resolve) => {
        const req = window.indexedDB.deleteDatabase(name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
        window.setTimeout(resolve, 1000);
      });

    if (typeof window.indexedDB.databases === 'function') {
      const dbs = await window.indexedDB.databases();
      await Promise.all(dbs.map((db) => (db.name ? deleteDb(db.name) : Promise.resolve())));
    } else {
      await deleteDb('tamreenak-local-db');
    }
  });
}

/**
 * Redeems the passwordless invite link, verifies plain-language Arabic consent
 * + medical disclaimer, accepts consent, and waits for Today screen (`/`).
 */
export async function completeInviteAndConsent(
  page: Page,
  inviteCode: string = DEMO_INVITE_CODE,
): Promise<void> {
  await page.goto(`/invite/${encodeURIComponent(inviteCode)}`);

  const consentGate = page.getByTestId('consent-gate');
  await expect(consentGate).toBeVisible();

  await expect(page.getByRole('heading', { name: 'الموافقة والتنبيه الطبي' })).toBeVisible();
  await expect(page.getByTestId('consent-medical-disclaimer')).toContainText(
    'يدعم هذا التطبيق برنامج أخصائي العلاج الطبيعي ولا يغني عن الاستشارة أو الفحص الطبي.',
  );

  await page.getByTestId('consent-accept-btn').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('today-page')).toBeVisible();
}

/**
 * Switches the patient UI language cleanly on Today or Settings and waits for
 * document direction (`rtl` / `ltr`) and `lang` to update.
 */
export async function ensurePatientLocale(page: Page, locale: 'ar' | 'en'): Promise<void> {
  const expectedDir = locale === 'ar' ? 'rtl' : 'ltr';
  const currentLang = await page.evaluate(() => document.documentElement.lang);
  if (currentLang === locale) {
    await expect(page.locator('html')).toHaveAttribute('dir', expectedDir);
    return;
  }

  const todayToggle = page.getByTestId('today-language-toggle');
  if (await todayToggle.isVisible()) {
    await todayToggle.click();
  } else {
    await page.goto('/settings');
    await page.getByTestId(`setting-locale-${locale}`).click();
  }

  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.locator('html')).toHaveAttribute('dir', expectedDir);
}

/**
 * Audits visible patient interactive controls for >= 48x48px bounding boxes
 * and verifies computed body fontSize >= 18px.
 */
export async function auditPatientTouchTargetsAndFontSize(
  page: Page,
): Promise<PatientUiAuditResult> {
  return page.evaluate(() => {
    const bodyStyle = window.getComputedStyle(document.body);
    const bodyFontSizePx = Number.parseFloat(bodyStyle.fontSize);

    const selector = [
      'button',
      'a[href]',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      '[role="button"]',
      '[role="tab"]',
      '[role="switch"]',
      '[role="slider"]',
    ].join(',');

    const elements = Array.from(document.querySelectorAll<HTMLElement>(selector));
    const violations: TouchTargetViolation[] = [];

    for (const el of elements) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }

      // Skip inline text-level prose links inside paragraphs if none exist; patient controls must be >= 48px
      const roundedWidth = Math.round(rect.width * 10) / 10;
      const roundedHeight = Math.round(rect.height * 10) / 10;

      if (roundedWidth < 47.5 || roundedHeight < 47.5) {
        const label =
          el.getAttribute('aria-label') ??
          el.getAttribute('data-testid') ??
          el.innerText?.trim() ??
          '';
        violations.push({
          tag: el.tagName.toLowerCase(),
          text: label.slice(0, 80),
          width: roundedWidth,
          height: roundedHeight,
        });
      }
    }

    return { bodyFontSizePx, violations };
  });
}

export async function assertPatientAccessibilityAndTargets(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const axeResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

  const seriousOrCritical = axeResult.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(
    seriousOrCritical,
    `Expected zero critical/serious axe violations on ${contextLabel}, found:\n${JSON.stringify(
      seriousOrCritical.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        nodes: v.nodes.map((n) => n.html),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);

  const uiAudit = await auditPatientTouchTargetsAndFontSize(page);
  expect(
    uiAudit.bodyFontSizePx,
    `Expected body fontSize >= 18px on ${contextLabel}, got ${uiAudit.bodyFontSizePx}px`,
  ).toBeGreaterThanOrEqual(18);

  expect(
    uiAudit.violations,
    `Expected all visible patient controls >= 48x48px on ${contextLabel}, found:\n${JSON.stringify(
      uiAudit.violations,
      null,
      2,
    )}`,
  ).toEqual([]);
}

export async function assertTherapistAccessibility(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const axeResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

  const seriousOrCritical = axeResult.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(
    seriousOrCritical,
    `Expected zero critical/serious axe violations on ${contextLabel}, found:\n${JSON.stringify(
      seriousOrCritical.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        nodes: v.nodes.map((n) => n.html),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);
}
