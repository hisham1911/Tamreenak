import { getRepository } from '@/repositories';
import type { Session, SessionLog } from '@/types/domain';

export type ReminderDispatchKind = 'primary' | 'nudge';

export type WebPushSubscribeReason =
  'subscribed' | 'ios_needs_install' | 'unsupported' | 'missing_vapid_key' | 'denied' | 'error';

export interface WebPushSubscribeResult {
  ok: boolean;
  reason: WebPushSubscribeReason;
  endpoint?: string;
  errorMessage?: string;
}

export interface EvaluateInAppReminderOptions {
  quietHoursStart?: string;
  quietHoursEnd?: string;
  dispatchedToday?: Record<string, ReminderDispatchKind[]>;
}

export interface InAppReminderCandidate {
  session: Session;
  kind: ReminderDispatchKind;
  reminderTime: string;
  habitCueAr: string;
  habitCueEn: string;
}

export const MAX_REMINDERS_PER_DAY_PER_SESSION = 2;

export function getVapidPublicKey(): string | null {
  const raw = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  const trimmed = raw?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

export function isIosBrowser(userAgentOverride?: string, maxTouchPointsOverride?: number): boolean {
  if (typeof navigator === 'undefined' && typeof userAgentOverride !== 'string') {
    return false;
  }
  const ua = userAgentOverride ?? navigator.userAgent ?? '';
  if (/iPad|iPhone|iPod/i.test(ua)) {
    return true;
  }
  const touchPoints = maxTouchPointsOverride ?? navigator.maxTouchPoints ?? 0;
  return /Macintosh/i.test(ua) && touchPoints > 1;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) {
    return true;
  }
  return window.matchMedia?.('(display-mode: standalone)')?.matches === true;
}

export function isIosNeedingHomeScreen(): boolean {
  return isIosBrowser() && !isStandalonePwa();
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function subscribeToWebPush(patientId: string): Promise<WebPushSubscribeResult> {
  if (isIosNeedingHomeScreen()) {
    return { ok: false, reason: 'ios_needs_install' };
  }

  if (!isWebPushSupported()) {
    return { ok: false, reason: 'unsupported' };
  }

  const vapidPublicKey = getVapidPublicKey();
  if (!vapidPublicKey) {
    return { ok: false, reason: 'missing_vapid_key' };
  }

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      return { ok: false, reason: 'denied' };
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = subscription.toJSON();
    const p256dhBuffer = subscription.getKey('p256dh');
    const authBuffer = subscription.getKey('auth');

    const p256dh = json.keys?.p256dh ?? (p256dhBuffer ? arrayBufferToBase64Url(p256dhBuffer) : '');
    const auth = json.keys?.auth ?? (authBuffer ? arrayBufferToBase64Url(authBuffer) : '');

    if (!subscription.endpoint || !p256dh || !auth) {
      return {
        ok: false,
        reason: 'error',
        errorMessage: 'Incomplete push subscription keys',
      };
    }

    const repo = await getRepository();
    await repo.savePushSubscription(patientId, {
      endpoint: subscription.endpoint,
      p256dh,
      auth,
    });

    return {
      ok: true,
      reason: 'subscribed',
      endpoint: subscription.endpoint,
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      errorMessage: err instanceof Error ? err.message : 'Failed to subscribe to Web Push',
    };
  }
}

export function parseHHmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

export function isWithinQuietHours(
  nowMinutes: number,
  quietHoursStart: string,
  quietHoursEnd: string,
): boolean {
  const start = parseHHmmToMinutes(quietHoursStart);
  const end = parseHHmmToMinutes(quietHoursEnd);
  if (start === null || end === null || start === end) {
    return false;
  }
  if (start < end) {
    return nowMinutes >= start && nowMinutes < end;
  }
  return nowMinutes >= start || nowMinutes < end;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateInAppReminder(
  sessions: Session[],
  logs: SessionLog[],
  now: Date = new Date(),
  options: EvaluateInAppReminderOptions = {},
): InAppReminderCandidate | null {
  const quietStart = options.quietHoursStart ?? '22:00';
  const quietEnd = options.quietHoursEnd ?? '07:00';
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (isWithinQuietHours(nowMinutes, quietStart, quietEnd)) {
    return null;
  }

  const todayDay = now.getDay();
  const todayKey = toLocalDateKey(now);

  const settledTodayIds = new Set<string>();
  for (const log of logs) {
    if (log.status !== 'completed' && log.status !== 'skipped') {
      continue;
    }
    const timestamp = log.completed_at ?? log.started_at;
    const parsed = new Date(timestamp);
    if (!Number.isNaN(parsed.getTime()) && toLocalDateKey(parsed) === todayKey) {
      settledTodayIds.add(log.session_id);
    }
  }

  const orderedSessions = [...sessions].sort((a, b) => a.order_index - b.order_index);

  for (const session of orderedSessions) {
    if (!session.days_of_week.includes(todayDay)) {
      continue;
    }
    if (settledTodayIds.has(session.id)) {
      continue;
    }

    const dispatched = options.dispatchedToday?.[session.id] ?? [];
    if (dispatched.length >= MAX_REMINDERS_PER_DAY_PER_SESSION) {
      continue;
    }

    const validTimes = session.reminder_times
      .map((raw) => ({ raw, minutes: parseHHmmToMinutes(raw) }))
      .filter((entry): entry is { raw: string; minutes: number } => entry.minutes !== null)
      .sort((a, b) => a.minutes - b.minutes);

    const dueTimes = validTimes.filter((entry) => entry.minutes <= nowMinutes);
    const latestDue = dueTimes[dueTimes.length - 1];
    if (!latestDue) {
      continue;
    }

    const elapsedMinutes = nowMinutes - latestDue.minutes;
    const candidateKind: ReminderDispatchKind = elapsedMinutes >= 60 ? 'nudge' : 'primary';

    if (dispatched.includes(candidateKind)) {
      if (candidateKind === 'nudge' && !dispatched.includes('primary')) {
        return {
          session,
          kind: 'nudge',
          reminderTime: latestDue.raw,
          habitCueAr: session.habit_cue_ar || session.name_ar,
          habitCueEn: session.habit_cue_en || session.name_en,
        };
      }
      continue;
    }

    return {
      session,
      kind: candidateKind,
      reminderTime: latestDue.raw,
      habitCueAr: session.habit_cue_ar || session.name_ar,
      habitCueEn: session.habit_cue_en || session.name_en,
    };
  }

  return null;
}
