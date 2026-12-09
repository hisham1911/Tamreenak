import type { Locale, Session } from '@tamreenak/core';

const ICS_DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function generateSessionIcs(session: Session, locale: Locale, now = new Date()): string {
  const title = locale === 'en' ? `Tamreenak: ${session.name_en}` : `تمرينك: ${session.name_ar}`;
  const habit =
    locale === 'en'
      ? session.habit_cue_en || session.name_en
      : session.habit_cue_ar || session.name_ar;

  const hhmm = session.reminder_times[0] ?? '08:00';
  const [hStr, mStr] = hhmm.split(':');
  const hour = Number(hStr ?? 8);
  const minute = Number(mStr ?? 0);

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
  const durationMin = Math.max(5, session.target_minutes || 10);
  const end = new Date(start.getTime() + durationMin * 60_000);

  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;

  const days = session.days_of_week
    .map((d) => ICS_DAY_CODES[d])
    .filter((x): x is (typeof ICS_DAY_CODES)[number] => Boolean(x));
  const rrule =
    days.length > 0 && days.length < 7
      ? `RRULE:FREQ=WEEKLY;BYDAY=${days.join(',')}`
      : 'RRULE:FREQ=DAILY';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tamreenak//Patient//EN',
    'BEGIN:VEVENT',
    `UID:${session.id}@tamreenak.local`,
    `DTSTAMP:${fmtLocal(now)}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    rrule,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(habit)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadSessionIcs(session: Session, locale: Locale): void {
  const content = generateSessionIcs(session, locale);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tamreenak-${session.id.slice(0, 8)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
