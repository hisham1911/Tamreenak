import type { Locale, Session, SessionLog } from '@tamreenak/core';
import { formatLocalDateKey } from '@/features/patient/streak';

export type ReminderDispatchKind = 'primary' | 'nudge';

export interface InAppReminderCandidate {
  session: Session;
  kind: ReminderDispatchKind;
  reminderTime: string;
}

export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent ?? '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return window.matchMedia?.('(display-mode: standalone)')?.matches === true;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return Number(h ?? 0) * 60 + Number(m ?? 0);
}

function isInQuietHours(nowMin: number, startHHmm: string, endHHmm: string): boolean {
  const start = parseMinutes(startHHmm);
  const end = parseMinutes(endHHmm);
  if (start === end) return false;
  if (start < end) return nowMin >= start && nowMin < end;
  return nowMin >= start || nowMin < end;
}

export function evaluateInAppReminders(
  sessions: Session[],
  logs: SessionLog[],
  now = new Date(),
  quietStart = '22:00',
  quietEnd = '07:00',
): InAppReminderCandidate | null {
  const todayKey = formatLocalDateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (isInQuietHours(nowMin, quietStart, quietEnd)) return null;

  const dow = now.getDay();
  const completedSessionIdsToday = new Set(
    logs
      .filter(
        (l) =>
          (l.status === 'completed' || l.status === 'partial') &&
          formatLocalDateKey(new Date(l.completed_at ?? l.started_at)) === todayKey,
      )
      .map((l) => l.session_id),
  );

  for (const session of sessions) {
    if (!session.days_of_week.includes(dow)) continue;
    if (completedSessionIdsToday.has(session.id)) continue;
    const primaryTime = session.reminder_times[0] ?? '08:00';
    const remMin = parseMinutes(primaryTime);
    if (nowMin >= remMin && nowMin - remMin <= 60) {
      return { session, kind: 'primary', reminderTime: primaryTime };
    }
    if (nowMin - remMin > 60 && nowMin - remMin <= 180) {
      return { session, kind: 'nudge', reminderTime: primaryTime };
    }
  }
  return null;
}

export async function requestBrowserNotificationPermission(
  _locale: Locale,
): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}
