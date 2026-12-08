import type { Locale, Session } from '@/types/domain';

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

export interface GenerateIcsOptions {
  now?: Date;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

function formatFloatingLocalDate(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

function parseReminderHHmm(raw: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) {
    return { hour: 8, minute: 0 };
  }
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return { hour, minute };
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const maxLen = 75;
  if (line.length <= maxLen) {
    return line;
  }
  const segments: string[] = [];
  let cursor = 0;
  segments.push(line.slice(0, maxLen));
  cursor = maxLen;
  while (cursor < line.length) {
    segments.push(` ${line.slice(cursor, cursor + maxLen - 1)}`);
    cursor += maxLen - 1;
  }
  return segments.join('\r\n');
}

function mapDaysToByDay(daysOfWeek: number[]): string {
  const uniqueValidDays = Array.from(
    new Set(daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)),
  ).sort((a, b) => a - b);

  const normalized = uniqueValidDays.length > 0 ? uniqueValidDays : [0, 1, 2, 3, 4, 5, 6];
  return normalized.map((d) => ICS_WEEKDAYS[d] ?? 'SU').join(',');
}

export function generateSessionIcs(
  session: Session,
  locale: Locale,
  options: GenerateIcsOptions = {},
): string {
  const now = options.now ?? new Date();
  const dtStamp = formatUtcStamp(now);
  const localDateStr = formatFloatingLocalDate(now);
  const byDay = mapDaysToByDay(session.days_of_week);
  const durationMinutes = Math.max(1, Math.round(session.target_minutes || 5));

  const title =
    locale === 'en'
      ? session.name_en || session.name_ar || 'Tamreenak Session'
      : session.name_ar || session.name_en || 'جلسة تمرينك';

  const habitCue =
    locale === 'en'
      ? session.habit_cue_en || session.habit_cue_ar
      : session.habit_cue_ar || session.habit_cue_en;

  const durationLine =
    locale === 'en'
      ? `Estimated duration: ${durationMinutes} min. Move slowly with control.`
      : `المدة التقديرية: ${durationMinutes} دقائق. تحرّك ببطء وتحكّم.`;

  const descriptionParts = [habitCue, durationLine].filter(Boolean);
  const description = descriptionParts.join('\n');

  const times = session.reminder_times.length > 0 ? session.reminder_times : ['08:00'];

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tamreenak//Home Exercise Adherence//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  times.forEach((rawTime, index) => {
    const { hour, minute } = parseReminderHHmm(rawTime);
    const dtStart = `${localDateStr}T${pad2(hour)}${pad2(minute)}00`;
    const uid = `tamreenak-${session.id}-${index}@tamreenak.app`;

    lines.push('BEGIN:VEVENT');
    lines.push(foldIcsLine(`UID:${uid}`));
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DURATION:PT${durationMinutes}M`);
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`);
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(title)}`));
    lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(description)}`));
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadSessionIcs(session: Session, locale: Locale): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }

  const icsContent = generateSessionIcs(session, locale);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const safeSlug = (session.name_en || session.id || 'session')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `tamreenak-${safeSlug || 'session'}.ics`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
