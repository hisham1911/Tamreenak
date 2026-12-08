import { describe, expect, it } from 'vitest';
import type { Session, SessionLog } from '@/types/domain';
import { generateSessionIcs } from '../icsGenerator';
import {
  evaluateInAppReminder,
  isWithinQuietHours,
  parseHHmmToMinutes,
  subscribeToWebPush,
} from '../reminderService';
import {
  buildPatientQuestionWhatsAppMessage,
  buildSafetyStopWhatsAppMessage,
  buildTherapistCheckInWhatsAppMessage,
  buildTherapistWhatsAppUrl,
  sanitizeWhatsAppNumber,
} from '../whatsappLinks';

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 'session-morning',
    program_id: 'prog-1',
    name_ar: 'روتين الصباح في السرير',
    name_en: 'Morning In-Bed Routine',
    habit_cue_ar: 'قبل أن تنهض من السرير: 5 دقائق هادئة',
    habit_cue_en: 'Before you get up: 5 calm minutes',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['07:30'],
    target_minutes: 5,
    short_version_exercise_ids: ['ex-m1'],
    order_index: 0,
    ...overrides,
  };
}

function makeLog(overrides: Partial<SessionLog> = {}): SessionLog {
  return {
    id: 'log-1',
    patient_id: 'patient-1',
    session_id: 'session-morning',
    started_at: '2026-12-07T07:40:00',
    completed_at: '2026-12-07T07:45:00',
    status: 'completed',
    skip_reason: null,
    used_short_version: false,
    pain_score: 2,
    feeling: 'same',
    note: '',
    ...overrides,
  };
}

describe('icsGenerator', () => {
  it('generates RFC 5545 VCALENDAR with weekly BYDAY RRULE and CRLF endings', () => {
    const session = makeSession({
      days_of_week: [0, 2, 5],
      reminder_times: ['07:30'],
      target_minutes: 5,
    });
    const fixedNow = new Date(2026, 11, 7, 6, 0, 0);

    const ics = generateSessionIcs(session, 'ar', { now: fixedNow });

    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART:20261207T073000\r\n');
    expect(ics).toContain('DURATION:PT5M\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU,TU,FR\r\n');
    expect(ics).toContain('SUMMARY:روتين الصباح في السرير\r\n');
    expect(ics).toContain('DESCRIPTION:قبل أن تنهض من السرير: 5 دقائق هادئة');
    expect(ics).toContain('END:VEVENT\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('escapes commas and semicolons and creates one VEVENT per reminder time', () => {
    const session = makeSession({
      name_en: 'Morning, Calm; Routine',
      habit_cue_en: 'Before getting up, breathe; move slowly',
      reminder_times: ['07:30', '18:00'],
      target_minutes: 10,
    });
    const fixedNow = new Date(2026, 11, 7, 6, 0, 0);

    const ics = generateSessionIcs(session, 'en', { now: fixedNow });

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261207T073000\r\n');
    expect(ics).toContain('DTSTART:20261207T180000\r\n');
    expect(ics).toContain('SUMMARY:Morning\\, Calm\\; Routine\r\n');
    expect(ics).toContain('DURATION:PT10M\r\n');
  });
});

describe('whatsappLinks', () => {
  it('sanitizes phone numbers and builds a valid wa.me URL', () => {
    expect(sanitizeWhatsAppNumber('+20 100-000 (0000)')).toBe('201000000000');
    expect(sanitizeWhatsAppNumber('00201000000000')).toBe('201000000000');

    const url = buildTherapistWhatsAppUrl({
      whatsappNumber: '+20 100 000 0000',
      message: 'أوقفت التمرين بسبب ألم',
    });

    expect(url).toBe(
      `https://wa.me/201000000000?text=${encodeURIComponent('أوقفت التمرين بسبب ألم')}`,
    );
  });

  it('builds prefilled AR and EN templates for safety stop, patient question, and therapist check-in', () => {
    const safetyAr = buildSafetyStopWhatsAppMessage({
      locale: 'ar',
      reason: 'numbness_tingling',
      exerciseName: 'رفع الحوض',
      patientName: 'أحمد المنصور',
    });
    expect(safetyAr).toContain('أحمد المنصور');
    expect(safetyAr).toContain('تنميل أو وخز');

    const safetyEn = buildSafetyStopWhatsAppMessage({
      locale: 'en',
      reason: 'pain_increased',
    });
    expect(safetyEn).toContain('back pain increased');

    const questionEn = buildPatientQuestionWhatsAppMessage({
      locale: 'en',
      sessionName: 'Morning In-Bed Routine',
    });
    expect(questionEn).toContain('Morning In-Bed Routine');

    const therapistAr = buildTherapistCheckInWhatsAppMessage({
      locale: 'ar',
      patientName: 'أحمد',
      therapistName: 'أ. علياء السيد',
    });
    expect(therapistAr).toContain('أحمد');
    expect(therapistAr).toContain('النسخة المختصرة');
  });
});

describe('evaluateInAppReminder & quiet hours', () => {
  it('handles overnight and same-day quiet hours accurately', () => {
    expect(parseHHmmToMinutes('22:00')).toBe(1320);
    expect(isWithinQuietHours(23 * 60 + 15, '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(6 * 60 + 45, '22:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(7 * 60, '22:00', '07:00')).toBe(false);
    expect(isWithinQuietHours(14 * 60, '13:00', '15:00')).toBe(true);
    expect(isWithinQuietHours(15 * 60, '13:00', '15:00')).toBe(false);
  });

  it('returns primary reminder after reminder time and +60m nudge after 60 minutes', () => {
    const session = makeSession({ reminder_times: ['07:30'] });

    // Before reminder time (07:15)
    expect(evaluateInAppReminder([session], [], new Date(2026, 11, 7, 7, 15, 0))).toBeNull();

    // Primary window (07:45)
    const primary = evaluateInAppReminder([session], [], new Date(2026, 11, 7, 7, 45, 0));
    expect(primary?.kind).toBe('primary');
    expect(primary?.habitCueAr).toBe('قبل أن تنهض من السرير: 5 دقائق هادئة');

    // +60m smart nudge (08:35)
    const nudge = evaluateInAppReminder([session], [], new Date(2026, 11, 7, 8, 35, 0), {
      dispatchedToday: { [session.id]: ['primary'] },
    });
    expect(nudge?.kind).toBe('nudge');
  });

  it('suppresses reminders during quiet hours, on rest days, when completed/skipped, or at 2/day cap', () => {
    const session = makeSession({
      days_of_week: [1], // Monday only (2026-12-07 is Monday)
      reminder_times: ['07:30'],
    });

    // Quiet hours suppression (22:30)
    expect(
      evaluateInAppReminder([session], [], new Date(2026, 11, 7, 22, 30, 0), {
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
      }),
    ).toBeNull();

    // Rest day suppression (Tuesday 2026-12-08)
    expect(evaluateInAppReminder([session], [], new Date(2026, 11, 8, 9, 0, 0))).toBeNull();

    // Completed today suppresses reminder
    const completedLog = makeLog({
      session_id: session.id,
      status: 'completed',
      completed_at: new Date(2026, 11, 7, 7, 50, 0).toISOString(),
    });
    expect(
      evaluateInAppReminder([session], [completedLog], new Date(2026, 11, 7, 9, 0, 0)),
    ).toBeNull();

    // Skipped today suppresses reminder
    const skippedLog = makeLog({
      session_id: session.id,
      status: 'skipped',
      completed_at: new Date(2026, 11, 7, 8, 0, 0).toISOString(),
    });
    expect(
      evaluateInAppReminder([session], [skippedLog], new Date(2026, 11, 7, 9, 0, 0)),
    ).toBeNull();

    // Partial log keeps reminder active
    const partialLog = makeLog({
      session_id: session.id,
      status: 'partial',
      completed_at: new Date(2026, 11, 7, 7, 50, 0).toISOString(),
    });
    const stillDue = evaluateInAppReminder([session], [partialLog], new Date(2026, 11, 7, 9, 0, 0));
    expect(stillDue?.kind).toBe('nudge');

    // Max 2 dispatches/day/session cap
    const capped = evaluateInAppReminder([session], [], new Date(2026, 11, 7, 9, 0, 0), {
      dispatchedToday: { [session.id]: ['primary', 'nudge'] },
    });
    expect(capped).toBeNull();
  });

  it('degrades gracefully when Web Push is unsupported in jsdom/missing VAPID', async () => {
    const result = await subscribeToWebPush('patient-1');
    expect(result.ok).toBe(false);
    expect(['unsupported', 'missing_vapid_key']).toContain(result.reason);
  });
});
