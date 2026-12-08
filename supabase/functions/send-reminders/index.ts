import { createClient } from 'npm:@supabase/supabase-js@2';

export type DispatchKind = 'primary' | 'nudge';

export interface PatientRecord {
  id: string;
  locale: 'ar' | 'en';
  timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  start_date: string;
}

export interface ProgramRecord {
  id: string;
  patient_id: string | null;
  is_template: boolean;
  active: boolean;
}

export interface SessionRecord {
  id: string;
  program_id: string;
  name_ar: string;
  name_en: string;
  habit_cue_ar: string;
  habit_cue_en: string;
  days_of_week: number[];
  reminder_times: string[];
  order_index: number;
}

export interface SessionLogRecord {
  id: string;
  patient_id: string;
  session_id: string;
  started_at: string;
  completed_at: string | null;
  status: 'completed' | 'partial' | 'skipped';
  pain_score: number | null;
}

export interface PushSubscriptionRow {
  id: string;
  patient_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface ReminderDispatchRow {
  patient_id: string;
  session_id: string;
  dispatch_date: string;
  kind: DispatchKind;
}

export interface RedFlagRow {
  id: string;
  patient_id: string;
  type: 'pain_increased' | 'numbness_tingling' | 'missed_3_days' | 'high_pain_twice';
  created_at: string;
  seen_by_therapist: boolean;
}

export interface LocalDateParts {
  dateKey: string;
  dayOfWeek: number;
  minutesOfDay: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const MAX_DISPATCHES_PER_DAY_PER_SESSION = 2;
const WINDOW_DURATION_MINUTES = 15;
const NUDGE_OFFSET_MINUTES = 60;
const MINUTES_PER_DAY = 1440;
const MISSED_DAYS_LOOKBACK_LIMIT = 14;
const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000;

export function parseHHmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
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
  quietStart: string,
  quietEnd: string,
): boolean {
  const start = parseHHmmToMinutes(quietStart);
  const end = parseHHmmToMinutes(quietEnd);
  if (start === null || end === null || start === end) {
    return false;
  }
  if (start < end) {
    return nowMinutes >= start && nowMinutes < end;
  }
  return nowMinutes >= start || nowMinutes < end;
}

export function getLocalDateParts(now: Date, timeZone: string): LocalDateParts {
  const resolvedTz = timeZone.trim() || 'Africa/Cairo';
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: resolvedTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  const parts = formatter.formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const weekday = getPart('weekday');
  const rawHour = Number(getPart('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(getPart('minute'));

  return {
    dateKey: `${year}-${month}-${day}`,
    dayOfWeek: WEEKDAY_MAP[weekday] ?? now.getUTCDay(),
    minutesOfDay: hour * 60 + minute,
  };
}

export function evaluateSessionDispatchWindow(params: {
  session: SessionRecord;
  nowParts: LocalDateParts;
  quietStart: string;
  quietEnd: string;
  settledToday: boolean;
  dispatchedKindsToday: DispatchKind[];
}): DispatchKind | null {
  const { session, nowParts, quietStart, quietEnd, settledToday, dispatchedKindsToday } = params;

  if (settledToday) {
    return null;
  }
  if (!session.days_of_week.includes(nowParts.dayOfWeek)) {
    return null;
  }
  if (isWithinQuietHours(nowParts.minutesOfDay, quietStart, quietEnd)) {
    return null;
  }
  if (dispatchedKindsToday.length >= MAX_DISPATCHES_PER_DAY_PER_SESSION) {
    return null;
  }

  for (const rawTime of session.reminder_times) {
    const reminderMin = parseHHmmToMinutes(rawTime);
    if (reminderMin === null) continue;

    const primaryDelta = (nowParts.minutesOfDay - reminderMin + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (
      primaryDelta >= 0 &&
      primaryDelta < WINDOW_DURATION_MINUTES &&
      !dispatchedKindsToday.includes('primary')
    ) {
      return 'primary';
    }

    const nudgeTargetMin = (reminderMin + NUDGE_OFFSET_MINUTES) % MINUTES_PER_DAY;
    const nudgeDelta = (nowParts.minutesOfDay - nudgeTargetMin + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (
      nudgeDelta >= 0 &&
      nudgeDelta < WINDOW_DURATION_MINUTES &&
      !dispatchedKindsToday.includes('nudge')
    ) {
      return 'nudge';
    }
  }

  return null;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  utcDate.setUTCDate(utcDate.getUTCDate() + deltaDays);
  const yy = utcDate.getUTCFullYear();
  const mm = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function dayOfWeekForDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  return utcDate.getUTCDay();
}

export function detectMissedThreeDays(params: {
  sessions: SessionRecord[];
  logs: SessionLogRecord[];
  patientStartDate: string;
  todayDateKey: string;
  timeZone: string;
  existingFlags: RedFlagRow[];
  now: Date;
}): boolean {
  const { sessions, logs, patientStartDate, todayDateKey, timeZone, existingFlags, now } = params;
  if (sessions.length === 0) {
    return false;
  }

  const recentMissedFlag = existingFlags.some(
    (flag) =>
      flag.type === 'missed_3_days' &&
      now.getTime() - Date.parse(flag.created_at) < SEVENTY_TWO_HOURS_MS,
  );
  if (recentMissedFlag) {
    return false;
  }

  const settledDateKeys = new Set<string>();
  for (const log of logs) {
    if (log.status !== 'completed' && log.status !== 'skipped') continue;
    const ts = log.completed_at ?? log.started_at;
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      settledDateKeys.add(getLocalDateParts(parsed, timeZone).dateKey);
    }
  }

  const scheduledDaysChecked: string[] = [];
  for (let offset = 1; offset <= MISSED_DAYS_LOOKBACK_LIMIT; offset += 1) {
    const dateKey = shiftDateKey(todayDateKey, -offset);
    if (dateKey < patientStartDate) {
      break;
    }
    const dow = dayOfWeekForDateKey(dateKey);
    const hasScheduledSession = sessions.some((s) => s.days_of_week.includes(dow));
    if (hasScheduledSession) {
      scheduledDaysChecked.push(dateKey);
      if (scheduledDaysChecked.length === 3) {
        break;
      }
    }
  }

  if (scheduledDaysChecked.length < 3) {
    return false;
  }

  return scheduledDaysChecked.every((dateKey) => !settledDateKeys.has(dateKey));
}

export function detectHighPainTwice(params: {
  logs: SessionLogRecord[];
  existingFlags: RedFlagRow[];
}): { trigger: boolean; latestLogId: string | null; latestPainScores: [number, number] | null } {
  const { logs, existingFlags } = params;
  const painLogs = logs
    .filter((l): l is SessionLogRecord & { pain_score: number } => l.pain_score !== null)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

  const latest = painLogs[0];
  const previous = painLogs[1];
  if (!latest || !previous) {
    return { trigger: false, latestLogId: null, latestPainScores: null };
  }

  if (latest.pain_score < 7 || previous.pain_score < 7) {
    return { trigger: false, latestLogId: null, latestPainScores: null };
  }

  const latestLogMs = Date.parse(latest.started_at);
  const alreadyFlagged = existingFlags.some(
    (flag) => flag.type === 'high_pain_twice' && Date.parse(flag.created_at) >= latestLogMs,
  );

  if (alreadyFlagged) {
    return { trigger: false, latestLogId: null, latestPainScores: null };
  }

  return {
    trigger: true,
    latestLogId: latest.id,
    latestPainScores: [latest.pain_score, previous.pain_score],
  };
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (input.length % 4)) % 4);
  const base64 = (input + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buf = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const buf = new ArrayBuffer(total);
  const out = new Uint8Array(buf);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hmacSha256(
  keyBytes: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, data);
  return new Uint8Array(sig);
}

async function hkdfExpand(
  prk: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const input = concatBytes(info, new Uint8Array([1]));
  const hash = await hmacSha256(prk, input);
  const buf = new ArrayBuffer(length);
  const out = new Uint8Array(buf);
  out.set(hash.subarray(0, length));
  return out;
}

async function createVapidJwt(
  audience: string,
  subject: string,
  vapidPublicKey: string,
  vapidPrivateKey: string,
): Promise<string> {
  const pubBytes = base64UrlToBytes(vapidPublicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
    throw new Error('Invalid VAPID public key format');
  }
  const x = bytesToBase64Url(pubBytes.subarray(1, 33));
  const y = bytesToBase64Url(pubBytes.subarray(33, 65));

  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x,
    y,
    d: vapidPrivateKey,
  };

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const enc = new TextEncoder();
  const headerB64 = bytesToBase64Url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payloadB64 = bytesToBase64Url(
    enc.encode(JSON.stringify({ aud: audience, exp, sub: subject })),
  );
  const unsigned = `${headerB64}.${payloadB64}`;
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    enc.encode(unsigned),
  );
  return `${unsigned}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

async function encryptWebPushPayload(
  payloadJson: string,
  p256dh: string,
  auth: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublicBytes = base64UrlToBytes(p256dh);
  const authSecretBytes = base64UrlToBytes(auth);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const asKeyPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);

  const asPublicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  const enc = new TextEncoder();
  const prkKey = await hmacSha256(authSecretBytes, sharedSecret);
  const keyInfo = concatBytes(enc.encode('WebPush: info\0'), uaPublicBytes, asPublicRaw);
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  crypto.getRandomValues(salt);

  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpand(prk, concatBytes(enc.encode('Content-Encoding: aes128gcm\0')), 16);
  const nonce = await hkdfExpand(prk, concatBytes(enc.encode('Content-Encoding: nonce\0')), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const plaintext = concatBytes(enc.encode(payloadJson), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext),
  );

  const headerBuf = new ArrayBuffer(21);
  const header = new Uint8Array(headerBuf);
  header.set(salt, 0);
  const view = new DataView(headerBuf);
  view.setUint32(16, 4096, false);
  header[20] = asPublicRaw.length;

  return concatBytes(header, asPublicRaw, ciphertext);
}

async function sendWebPushNotification(params: {
  subscription: PushSubscriptionRow;
  payload: Record<string, string>;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
}): Promise<{ ok: boolean; status: number }> {
  const { subscription, payload, vapidPublicKey, vapidPrivateKey, vapidSubject } = params;
  const endpointUrl = new URL(subscription.endpoint);
  const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
  const jwt = await createVapidJwt(audience, vapidSubject, vapidPublicKey, vapidPrivateKey);
  const body = await encryptWebPushPayload(
    JSON.stringify(payload),
    subscription.p256dh,
    subscription.auth,
  );

  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapidPublicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
    },
    body,
  });

  return { ok: response.ok, status: response.status };
}

function buildReminderCopy(
  session: SessionRecord,
  locale: 'ar' | 'en',
  kind: DispatchKind,
): { title: string; body: string } {
  if (locale === 'en') {
    const title = kind === 'nudge' ? `Gentle reminder — ${session.name_en}` : session.name_en;
    const body =
      kind === 'nudge'
        ? `${session.habit_cue_en || session.name_en}. Your session is ready whenever you feel comfortable.`
        : session.habit_cue_en || `Time for your calm ${session.name_en} session.`;
    return { title, body };
  }

  const title = kind === 'nudge' ? `تذكير لطيف — ${session.name_ar}` : session.name_ar;
  const body =
    kind === 'nudge'
      ? `${session.habit_cue_ar || session.name_ar}. جلستك متاحة متى ما كنت مستعداً بهدوء.`
      : session.habit_cue_ar || `حان وقت جلسة «${session.name_ar}» بهدوء.`;
  return { title, body };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }), { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@tamreenak.app';

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'SERVER_MISCONFIGURED' }), { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const now = new Date();
  const pushConfigured = Boolean(vapidPublicKey && vapidPrivateKey);

  const [patientsRes, programsRes, subsRes] = await Promise.all([
    supabase
      .from('patients')
      .select('id, locale, timezone, quiet_hours_start, quiet_hours_end, start_date'),
    supabase
      .from('programs')
      .select('id, patient_id, is_template, active')
      .eq('is_template', false)
      .eq('active', true),
    supabase.from('push_subscriptions').select('id, patient_id, endpoint, p256dh, auth'),
  ]);

  if (patientsRes.error || programsRes.error || subsRes.error) {
    return new Response(JSON.stringify({ error: 'QUERY_FAILED' }), { status: 500 });
  }

  const patients = (patientsRes.data ?? []) as PatientRecord[];
  const activePrograms = (programsRes.data ?? []) as ProgramRecord[];
  const subscriptions = (subsRes.data ?? []) as PushSubscriptionRow[];

  const programIds = activePrograms.map((p) => p.id);
  const sessionsRes =
    programIds.length > 0
      ? await supabase
          .from('sessions')
          .select(
            'id, program_id, name_ar, name_en, habit_cue_ar, habit_cue_en, days_of_week, reminder_times, order_index',
          )
          .in('program_id', programIds)
      : { data: [] as SessionRecord[], error: null };

  if (sessionsRes.error) {
    return new Response(JSON.stringify({ error: 'SESSIONS_QUERY_FAILED' }), { status: 500 });
  }

  const allSessions = (sessionsRes.data ?? []) as SessionRecord[];
  const fourteenDaysAgoIso = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();

  const [logsRes, flagsRes] = await Promise.all([
    supabase
      .from('session_logs')
      .select('id, patient_id, session_id, started_at, completed_at, status, pain_score')
      .gte('started_at', fourteenDaysAgoIso),
    supabase
      .from('red_flags')
      .select('id, patient_id, type, created_at, seen_by_therapist')
      .in('type', ['missed_3_days', 'high_pain_twice']),
  ]);

  const allLogs = (logsRes.data ?? []) as SessionLogRecord[];
  const allFlags = (flagsRes.data ?? []) as RedFlagRow[];

  let sentPrimary = 0;
  let sentNudge = 0;
  let createdRedFlags = 0;

  for (const patient of patients) {
    const patientProgram = activePrograms.find((p) => p.patient_id === patient.id);
    const patientSessions = patientProgram
      ? allSessions
          .filter((s) => s.program_id === patientProgram.id)
          .sort((a, b) => a.order_index - b.order_index)
      : [];

    const patientLogs = allLogs.filter((l) => l.patient_id === patient.id);
    const patientFlags = allFlags.filter((f) => f.patient_id === patient.id);
    const nowParts = getLocalDateParts(now, patient.timezone);

    // 1. Automated Red-Flag Detection
    if (
      detectMissedThreeDays({
        sessions: patientSessions,
        logs: patientLogs,
        patientStartDate: patient.start_date,
        todayDateKey: nowParts.dateKey,
        timeZone: patient.timezone,
        existingFlags: patientFlags,
        now,
      })
    ) {
      const { error: rfError } = await supabase.from('red_flags').insert({
        patient_id: patient.id,
        session_log_id: null,
        type: 'missed_3_days',
        details: 'No completed or skipped session logged over 3 consecutive scheduled days.',
      });
      if (!rfError) createdRedFlags += 1;
    }

    const highPainCheck = detectHighPainTwice({ logs: patientLogs, existingFlags: patientFlags });
    if (highPainCheck.trigger && highPainCheck.latestPainScores) {
      const { error: hpError } = await supabase.from('red_flags').insert({
        patient_id: patient.id,
        session_log_id: highPainCheck.latestLogId,
        type: 'high_pain_twice',
        details: `Reported pain scores >= 7 on two consecutive check-ins (${highPainCheck.latestPainScores[1]}/10, ${highPainCheck.latestPainScores[0]}/10).`,
      });
      if (!hpError) createdRedFlags += 1;
    }

    // 2. Scheduled Push Reminders (max 2/day/session)
    if (!pushConfigured || patientSessions.length === 0) {
      continue;
    }

    const patientSubs = subscriptions.filter((sub) => sub.patient_id === patient.id);
    if (patientSubs.length === 0) {
      continue;
    }

    const yesterdayDateKey = shiftDateKey(nowParts.dateKey, -1);
    const yesterdayParts: LocalDateParts = {
      dateKey: yesterdayDateKey,
      dayOfWeek: dayOfWeekForDateKey(yesterdayDateKey),
      minutesOfDay: nowParts.minutesOfDay,
    };

    const { data: dispatchesRecentData } = await supabase
      .from('reminder_dispatches')
      .select('patient_id, session_id, dispatch_date, kind')
      .eq('patient_id', patient.id)
      .in('dispatch_date', [yesterdayDateKey, nowParts.dateKey]);

    const dispatchesRecent = (dispatchesRecentData ?? []) as ReminderDispatchRow[];

    const settledTodaySessionIds = new Set<string>();
    const settledYesterdaySessionIds = new Set<string>();
    for (const log of patientLogs) {
      if (log.status !== 'completed' && log.status !== 'skipped') continue;
      const logDate = getLocalDateParts(
        new Date(log.completed_at ?? log.started_at),
        patient.timezone,
      ).dateKey;
      if (logDate === nowParts.dateKey) {
        settledTodaySessionIds.add(log.session_id);
      } else if (logDate === yesterdayDateKey) {
        settledYesterdaySessionIds.add(log.session_id);
      }
    }

    for (const session of patientSessions) {
      const sameDayTimes: string[] = [];
      const wrappedYesterdayTimes: string[] = [];
      for (const rawTime of session.reminder_times) {
        const reminderMin = parseHHmmToMinutes(rawTime);
        if (reminderMin === null) continue;
        if (reminderMin <= nowParts.minutesOfDay) {
          sameDayTimes.push(rawTime);
        } else {
          wrappedYesterdayTimes.push(rawTime);
        }
      }

      const dispatchedKindsToday = dispatchesRecent
        .filter((d) => d.session_id === session.id && d.dispatch_date === nowParts.dateKey)
        .map((d) => d.kind);
      const dispatchedKindsYesterday = dispatchesRecent
        .filter((d) => d.session_id === session.id && d.dispatch_date === yesterdayDateKey)
        .map((d) => d.kind);

      let dispatchDate = nowParts.dateKey;
      let kind =
        sameDayTimes.length > 0
          ? evaluateSessionDispatchWindow({
              session: { ...session, reminder_times: sameDayTimes },
              nowParts,
              quietStart: patient.quiet_hours_start,
              quietEnd: patient.quiet_hours_end,
              settledToday: settledTodaySessionIds.has(session.id),
              dispatchedKindsToday,
            })
          : null;

      if (!kind && wrappedYesterdayTimes.length > 0) {
        kind = evaluateSessionDispatchWindow({
          session: { ...session, reminder_times: wrappedYesterdayTimes },
          nowParts: yesterdayParts,
          quietStart: patient.quiet_hours_start,
          quietEnd: patient.quiet_hours_end,
          settledToday:
            settledTodaySessionIds.has(session.id) || settledYesterdaySessionIds.has(session.id),
          dispatchedKindsToday: dispatchedKindsYesterday,
        });
        if (kind) {
          dispatchDate = yesterdayDateKey;
        }
      }

      if (!kind) continue;

      const { error: dispatchInsertError } = await supabase.from('reminder_dispatches').insert({
        patient_id: patient.id,
        session_id: session.id,
        dispatch_date: dispatchDate,
        kind,
      });

      if (dispatchInsertError) {
        continue;
      }

      const copy = buildReminderCopy(session, patient.locale, kind);
      const pushPayload = {
        title: copy.title,
        body: copy.body,
        url: `/play/${session.id}`,
        sessionId: session.id,
      };

      let anyDelivered = false;
      for (const sub of patientSubs) {
        try {
          const result = await sendWebPushNotification({
            subscription: sub,
            payload: pushPayload,
            vapidPublicKey,
            vapidPrivateKey,
            vapidSubject,
          });
          if (result.ok) {
            anyDelivered = true;
          } else if (result.status === 404 || result.status === 410) {
            await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          }
        } catch {
          // Ignore individual push delivery failures so other patients continue cleanly
        }
      }

      if (anyDelivered) {
        if (kind === 'primary') sentPrimary += 1;
        else sentNudge += 1;
      }
    }
  }

  return new Response(
    JSON.stringify({
      processedPatients: patients.length,
      sentPrimary,
      sentNudge,
      createdRedFlags,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    },
  );
});
