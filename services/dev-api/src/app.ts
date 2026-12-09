import crypto from 'node:crypto';
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  type AlertSettings,
  type ClinicianNote,
  type ClinicianProfile,
  type Exercise,
  type ExerciseAnalyticsRow,
  type ExerciseLog,
  type InviteToken,
  type Patient,
  type PatientPreferences,
  type PatientSummary,
  type Program,
  type ProgramBundle,
  type RedFlag,
  type Session,
  type SessionItem,
  type SessionItemWithExercise,
  type SessionLog,
  type SessionPhase,
  type SessionWithItems,
  exerciseLogInputSchema,
  sessionItemInputSchema,
  sortPlanItemsByPhase,
} from '@tamreenak/core';
import { DEMO_ALERT_SETTINGS, DEMO_CLINICIAN_EMAIL } from '@tamreenak/content';
import {
  extractBearerToken,
  sha256Hex,
  signAuthToken,
  verifyAuthToken,
  type AuthTokenClaims,
} from './auth.ts';
import { resetDatabase } from './db.ts';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  });
  res.end(json);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function mapPatientRow(row: Record<string, unknown>): Patient {
  return {
    id: String(row.id),
    clinician_id: String(row.clinician_id),
    name: String(row.name),
    phone: row.phone ? String(row.phone) : null,
    locale: row.locale === 'en' ? 'en' : 'ar',
    notes: String(row.notes ?? ''),
    whatsapp_number: String(row.whatsapp_number ?? ''),
    timezone: String(row.timezone ?? 'Africa/Cairo'),
    quiet_hours_start: String(row.quiet_hours_start ?? '22:00'),
    quiet_hours_end: String(row.quiet_hours_end ?? '07:00'),
    text_size: row.text_size === 'md' || row.text_size === 'lg' ? row.text_size : 'sm',
    numeral_style: row.numeral_style === 'eastern' ? 'eastern' : 'western',
    consent_accepted_at: row.consent_accepted_at ? String(row.consent_accepted_at) : null,
    start_date: String(row.start_date),
    created_at: String(row.created_at),
  };
}

function mapPreferencesRow(row: Record<string, unknown>): PatientPreferences {
  return {
    locale: row.locale === 'en' ? 'en' : 'ar',
    numeral_style: row.numeral_style === 'eastern' ? 'eastern' : 'western',
    text_size: row.text_size === 'md' || row.text_size === 'lg' ? row.text_size : 'sm',
    theme: row.theme === 'dark' || row.theme === 'system' ? row.theme : 'light',
    sound_enabled: Boolean(row.sound_enabled),
    voice_enabled: Boolean(row.voice_enabled),
    vibration_enabled: Boolean(row.vibration_enabled),
    quiet_hours_start: String(row.quiet_hours_start ?? '22:00'),
    quiet_hours_end: String(row.quiet_hours_end ?? '07:00'),
    pin_hash: row.pin_hash ? String(row.pin_hash) : null,
  };
}

function mapClinicianRow(row: Record<string, unknown>): ClinicianProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    display_name: String(row.display_name),
    clinic_name: String(row.clinic_name),
    whatsapp_number: String(row.whatsapp_number ?? ''),
    locale: row.locale === 'en' ? 'en' : 'ar',
    created_at: String(row.created_at),
  };
}

function loadProgramBundle(db: DatabaseSync, programRow: Record<string, unknown>): ProgramBundle {
  const program: Program = {
    id: String(programRow.id),
    patient_id: programRow.patient_id ? String(programRow.patient_id) : null,
    clinician_id: String(programRow.clinician_id),
    is_template: Boolean(programRow.is_template),
    name_ar: String(programRow.name_ar),
    name_en: String(programRow.name_en),
    phase: Number(programRow.phase ?? 1),
    active: Boolean(programRow.active),
    created_at: String(programRow.created_at),
  };

  const sessionRows = db
    .prepare('SELECT * FROM sessions WHERE program_id = ? ORDER BY order_index ASC')
    .all(program.id) as Record<string, unknown>[];

  const exRows = db.prepare('SELECT id, data_json FROM exercises').all() as Array<{
    id: string;
    data_json: string;
  }>;
  const exMap = new Map<string, Exercise>();
  for (const r of exRows) {
    exMap.set(r.id, JSON.parse(r.data_json) as Exercise);
  }

  const sessions: SessionWithItems[] = sessionRows.map((sr) => {
    const sess: Session = {
      id: String(sr.id),
      program_id: String(sr.program_id),
      name_ar: String(sr.name_ar),
      name_en: String(sr.name_en),
      habit_cue_ar: String(sr.habit_cue_ar ?? ''),
      habit_cue_en: String(sr.habit_cue_en ?? ''),
      days_of_week: JSON.parse(String(sr.days_json)) as number[],
      reminder_times: JSON.parse(String(sr.reminder_times_json)) as string[],
      target_minutes: Number(sr.target_minutes ?? 5),
      short_version_exercise_ids: JSON.parse(String(sr.short_ids_json ?? '[]')) as string[],
      order_index: Number(sr.order_index ?? 0),
    };

    const rawItems = db
      .prepare('SELECT * FROM session_items WHERE session_id = ?')
      .all(sess.id) as Record<string, unknown>[];

    const mappedItems: SessionItemWithExercise[] = [];
    for (const ir of rawItems) {
      const exercise = exMap.get(String(ir.exercise_id));
      if (!exercise) continue;
      mappedItems.push({
        id: String(ir.id),
        session_id: String(ir.session_id),
        exercise_id: String(ir.exercise_id),
        phase: String(ir.phase) as SessionPhase,
        order_index: Number(ir.order_index),
        sets: Number(ir.sets),
        reps: Number(ir.reps),
        hold_sec: Number(ir.hold_sec),
        rest_sec: Number(ir.rest_sec),
        time_based_sec:
          ir.time_based_sec !== null && ir.time_based_sec !== undefined
            ? Number(ir.time_based_sec)
            : null,
        side_mode: String(ir.side_mode) as SessionItem['side_mode'],
        tempo_up: Number(ir.tempo_up ?? 2.5),
        tempo_hold: Number(ir.tempo_hold ?? 3),
        tempo_down: Number(ir.tempo_down ?? 2.5),
        notes_ar: String(ir.notes_ar ?? ''),
        notes_en: String(ir.notes_en ?? ''),
        short_version: Boolean(ir.short_version),
        exercise,
      });
    }

    return {
      ...sess,
      items: sortPlanItemsByPhase(mappedItems),
    };
  });

  return { program, sessions };
}

function mapSessionLog(row: Record<string, unknown>): SessionLog {
  return {
    id: String(row.id),
    patient_id: String(row.patient_id),
    session_id: String(row.session_id),
    started_at: String(row.started_at),
    completed_at: row.completed_at ? String(row.completed_at) : null,
    status: String(row.status) as SessionLog['status'],
    skip_reason: row.skip_reason ? (String(row.skip_reason) as SessionLog['skip_reason']) : null,
    used_short_version: Boolean(row.used_short_version),
    pain_score:
      row.pain_score !== null && row.pain_score !== undefined ? Number(row.pain_score) : null,
    feeling: row.feeling ? (String(row.feeling) as SessionLog['feeling']) : null,
    note: String(row.note ?? ''),
  };
}

function mapExerciseLog(row: Record<string, unknown>): ExerciseLog {
  return {
    id: String(row.id),
    session_log_id: String(row.session_log_id),
    patient_id: String(row.patient_id),
    exercise_id: String(row.exercise_id),
    phase: String(row.phase) as SessionPhase,
    sets_prescribed: Number(row.sets_prescribed),
    sets_done: Number(row.sets_done),
    reps_prescribed: Number(row.reps_prescribed),
    reps_done: Number(row.reps_done),
    difficulty: row.difficulty ? (String(row.difficulty) as ExerciseLog['difficulty']) : null,
    pain_during:
      row.pain_during !== null && row.pain_during !== undefined ? Number(row.pain_during) : null,
    tags: JSON.parse(String(row.tags_json ?? '[]')) as string[],
    note: String(row.note ?? ''),
    stopped_early: Boolean(row.stopped_early),
    stop_reason: row.stop_reason ? String(row.stop_reason) : null,
    skipped: Boolean(row.skipped),
    skip_reason: row.skip_reason ? String(row.skip_reason) : null,
    created_at: String(row.created_at),
  };
}

function mapRedFlag(row: Record<string, unknown>): RedFlag {
  return {
    id: String(row.id),
    patient_id: String(row.patient_id),
    session_log_id: row.session_log_id ? String(row.session_log_id) : null,
    type: String(row.type) as RedFlag['type'],
    details: String(row.details ?? ''),
    created_at: String(row.created_at),
    seen_by_clinician: Boolean(row.seen_by_clinician),
  };
}

function mapInvite(row: Record<string, unknown>): InviteToken {
  return {
    id: String(row.id),
    patient_id: String(row.patient_id),
    clinician_id: String(row.clinician_id),
    token_hash: String(row.token_hash),
    preview_token: row.preview_token ? String(row.preview_token) : null,
    expires_at: String(row.expires_at),
    revoked_at: row.revoked_at ? String(row.revoked_at) : null,
    redeemed_at: row.redeemed_at ? String(row.redeemed_at) : null,
    attempts: Number(row.attempts ?? 0),
    created_at: String(row.created_at),
  };
}

function mapClinicianNote(row: Record<string, unknown>): ClinicianNote {
  return {
    id: String(row.id),
    patient_id: String(row.patient_id),
    clinician_id: String(row.clinician_id),
    exercise_log_id: row.exercise_log_id ? String(row.exercise_log_id) : null,
    exercise_id: row.exercise_id ? String(row.exercise_id) : null,
    body: String(row.body),
    patient_note: row.patient_note ? String(row.patient_note) : null,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    created_at: String(row.created_at),
  };
}

function buildExerciseAnalytics(
  program: ProgramBundle | null,
  exLogs: ExerciseLog[],
): ExerciseAnalyticsRow[] {
  const difficultyScore = (d: ExerciseLog['difficulty']): number | null => {
    if (d === 'easy') return 1;
    if (d === 'good') return 2;
    if (d === 'hard') return 3;
    if (d === 'painful') return 4;
    return null;
  };

  const rows: ExerciseAnalyticsRow[] = [];
  const items = program ? program.sessions.flatMap((s) => s.items) : [];
  const seenEx = new Set<string>();

  for (const item of items) {
    if (seenEx.has(item.exercise_id)) continue;
    seenEx.add(item.exercise_id);

    const logs = exLogs
      .filter((l) => l.exercise_id === item.exercise_id)
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

    const painVals = logs
      .map((l) => l.pain_during)
      .filter((v): v is number => typeof v === 'number');
    const diffVals = logs
      .map((l) => difficultyScore(l.difficulty))
      .filter((v): v is number => typeof v === 'number');

    const lastThree = painVals.slice(-3);
    const painRising =
      lastThree.length >= 2 &&
      (lastThree[lastThree.length - 1] ?? 0) > (lastThree[0] ?? 0) &&
      (lastThree[lastThree.length - 1] ?? 0) >= 4;

    const latestNoteLog = [...logs].reverse().find((l) => l.note.trim().length > 0);
    const lastLog = logs[logs.length - 1];

    rows.push({
      exercise_id: item.exercise_id,
      code: item.exercise.code,
      name_ar: item.exercise.name_ar,
      name_en: item.exercise.name_en,
      phase: item.phase,
      prescribed_sets: item.sets,
      prescribed_reps: item.reps,
      times_done: logs.filter((l) => !l.skipped).length,
      total_sets_done: logs.reduce((s, l) => s + l.sets_done, 0),
      total_reps_done: logs.reduce((s, l) => s + l.reps_done, 0),
      avg_difficulty_score:
        diffVals.length > 0
          ? Math.round((diffVals.reduce((a, b) => a + b, 0) / diffVals.length) * 10) / 10
          : null,
      avg_pain:
        painVals.length > 0
          ? Math.round((painVals.reduce((a, b) => a + b, 0) / painVals.length) * 10) / 10
          : null,
      pain_trend: painVals.slice(-8),
      pain_rising: painRising,
      skipped_count: logs.filter((l) => l.skipped).length,
      stopped_early_count: logs.filter((l) => l.stopped_early).length,
      last_note: latestNoteLog ? latestNoteLog.note : null,
      last_logged_at: lastLog ? lastLog.created_at : null,
    });
  }

  return rows;
}

function requireRole(
  req: IncomingMessage,
  res: ServerResponse,
  role: 'patient' | 'clinician',
): AuthTokenClaims | null {
  const token = extractBearerToken(req.headers.authorization);
  const claims = verifyAuthToken(token);
  if (!claims) {
    sendJson(res, 401, { error: 'Unauthorized' });
    return null;
  }
  if (claims.role !== role) {
    sendJson(res, 403, { error: `Forbidden: requires ${role} role` });
    return null;
  }
  return claims;
}

const MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
};

export function createDevApiServer(db: DatabaseSync, assetsRoot: string): http.Server {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      });
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;
    const method = req.method ?? 'GET';

    try {
      // Static exercise media serving (/assets/exercises/...)
      if (method === 'GET' && pathname.startsWith('/assets/exercises/')) {
        const rel = pathname.replace(/^\/assets\/exercises\//, '');
        const safePath = path.resolve(assetsRoot, rel);
        if (!safePath.startsWith(path.resolve(assetsRoot)) || !fs.existsSync(safePath)) {
          sendJson(res, 404, { error: 'Media asset not found' });
          return;
        }
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_MAP[ext] ?? 'application/octet-stream',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        });
        fs.createReadStream(safePath).pipe(res);
        return;
      }

      if (method === 'GET' && pathname === '/health') {
        sendJson(res, 200, { ok: true, mode: 'dev-api' });
        return;
      }

      if (method === 'POST' && pathname === '/api/dev/reset') {
        if (process.env.NODE_ENV === 'production') {
          sendJson(res, 403, { error: 'Reset disabled in production' });
          return;
        }
        resetDatabase(db);
        sendJson(res, 200, { ok: true });
        return;
      }

      // --- AUTH ROUTES ---
      if (method === 'POST' && pathname === '/api/auth/clinician/login') {
        const body = await readJsonBody(req);
        if (body.magic_link_demo === true) {
          const row = db
            .prepare('SELECT * FROM clinicians WHERE email = ?')
            .get(DEMO_CLINICIAN_EMAIL) as Record<string, unknown> | undefined;
          if (!row) {
            sendJson(res, 404, { error: 'Demo clinician not found' });
            return;
          }
          const clinician = mapClinicianRow(row);
          const token = signAuthToken({
            sub: clinician.id,
            role: 'clinician',
            clinician_id: clinician.id,
          });
          sendJson(res, 200, { token, clinician });
          return;
        }

        const email = String(body.email ?? '')
          .trim()
          .toLowerCase();
        const password = String(body.password ?? '');
        const row = db.prepare('SELECT * FROM clinicians WHERE lower(email) = ?').get(email) as
          Record<string, unknown> | undefined;

        if (!row || String(row.password_hash) !== sha256Hex(password)) {
          sendJson(res, 401, { error: 'Invalid clinician credentials' });
          return;
        }
        const clinician = mapClinicianRow(row);
        const token = signAuthToken({
          sub: clinician.id,
          role: 'clinician',
          clinician_id: clinician.id,
        });
        sendJson(res, 200, { token, clinician });
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/patient/redeem') {
        const body = await readJsonBody(req);
        const rawToken = String(body.token ?? '').trim();
        if (!rawToken) {
          sendJson(res, 400, { error: 'Missing invite token' });
          return;
        }
        const tokenHash = sha256Hex(rawToken);
        const inviteRow = db
          .prepare('SELECT * FROM invite_tokens WHERE token_hash = ? OR preview_token = ?')
          .get(tokenHash, rawToken) as Record<string, unknown> | undefined;

        if (!inviteRow) {
          sendJson(res, 404, { error: 'Invite token not found' });
          return;
        }
        if (inviteRow.revoked_at) {
          sendJson(res, 403, { error: 'Invite token revoked' });
          return;
        }
        if (Date.parse(String(inviteRow.expires_at)) <= Date.now()) {
          sendJson(res, 403, { error: 'Invite token expired' });
          return;
        }
        const attempts = Number(inviteRow.attempts ?? 0);
        if (attempts >= 15) {
          sendJson(res, 429, { error: 'Invite token attempts exceeded' });
          return;
        }

        const patientRow = db
          .prepare('SELECT * FROM patients WHERE id = ?')
          .get(String(inviteRow.patient_id)) as Record<string, unknown> | undefined;
        if (!patientRow) {
          sendJson(res, 404, { error: 'Patient not found' });
          return;
        }
        const clinicianRow = db
          .prepare('SELECT * FROM clinicians WHERE id = ?')
          .get(String(patientRow.clinician_id)) as Record<string, unknown> | undefined;

        db.prepare(
          'UPDATE invite_tokens SET attempts = attempts + 1, redeemed_at = COALESCE(redeemed_at, ?) WHERE id = ?',
        ).run(new Date().toISOString(), String(inviteRow.id));

        const patient = mapPatientRow(patientRow);
        const doctor = clinicianRow
          ? {
              display_name: String(clinicianRow.display_name),
              clinic_name: String(clinicianRow.clinic_name),
              whatsapp_number: String(clinicianRow.whatsapp_number || patient.whatsapp_number),
            }
          : { display_name: '', clinic_name: '', whatsapp_number: patient.whatsapp_number };

        const notes = (
          db
            .prepare(
              'SELECT * FROM clinician_notes WHERE patient_id = ? AND visible_to_patient = 1 AND length(trim(body)) > 0 ORDER BY created_at DESC LIMIT 5',
            )
            .all(patient.id) as Record<string, unknown>[]
        ).map(mapClinicianNote);

        const sessionToken = signAuthToken({
          sub: patient.id,
          role: 'patient',
          patient_id: patient.id,
        });

        sendJson(res, 200, {
          session: { token: sessionToken, role: 'patient', patient_id: patient.id },
          profile: {
            patient,
            doctor,
            preferences: mapPreferencesRow(patientRow),
            latest_doctor_notes: notes,
          },
        });
        return;
      }

      // --- PATIENT ROUTES (strictly scoped to claims.patient_id) ---
      if (pathname.startsWith('/api/patient/')) {
        const claims = requireRole(req, res, 'patient');
        if (!claims || !claims.patient_id) return;
        const patientId = claims.patient_id;

        if (method === 'GET' && pathname === '/api/patient/me') {
          const patientRow = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId) as
            Record<string, unknown> | undefined;
          if (!patientRow) {
            sendJson(res, 404, { error: 'Patient not found' });
            return;
          }
          const clinicianRow = db
            .prepare('SELECT * FROM clinicians WHERE id = ?')
            .get(String(patientRow.clinician_id)) as Record<string, unknown> | undefined;
          const notes = (
            db
              .prepare(
                'SELECT * FROM clinician_notes WHERE patient_id = ? AND visible_to_patient = 1 AND length(trim(body)) > 0 ORDER BY created_at DESC LIMIT 5',
              )
              .all(patientId) as Record<string, unknown>[]
          ).map(mapClinicianNote);

          const patient = mapPatientRow(patientRow);
          sendJson(res, 200, {
            patient,
            doctor: {
              display_name: clinicianRow ? String(clinicianRow.display_name) : '',
              clinic_name: clinicianRow ? String(clinicianRow.clinic_name) : '',
              whatsapp_number: clinicianRow
                ? String(clinicianRow.whatsapp_number || patient.whatsapp_number)
                : patient.whatsapp_number,
            },
            preferences: mapPreferencesRow(patientRow),
            latest_doctor_notes: notes,
          });
          return;
        }

        if (method === 'POST' && pathname === '/api/patient/consent') {
          const now = new Date().toISOString();
          db.prepare(
            'UPDATE patients SET consent_accepted_at = COALESCE(consent_accepted_at, ?) WHERE id = ?',
          ).run(now, patientId);
          const row = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId) as Record<
            string,
            unknown
          >;
          sendJson(res, 200, mapPatientRow(row));
          return;
        }

        if (method === 'PATCH' && pathname === '/api/patient/preferences') {
          const body = await readJsonBody(req);
          const row = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId) as Record<
            string,
            unknown
          >;
          const current = mapPreferencesRow(row);
          const next: PatientPreferences = {
            locale: body.locale === 'en' ? 'en' : body.locale === 'ar' ? 'ar' : current.locale,
            numeral_style:
              body.numeral_style === 'eastern' || body.numeral_style === 'western'
                ? body.numeral_style
                : current.numeral_style,
            text_size:
              body.text_size === 'sm' || body.text_size === 'md' || body.text_size === 'lg'
                ? body.text_size
                : current.text_size,
            theme:
              body.theme === 'light' || body.theme === 'dark' || body.theme === 'system'
                ? body.theme
                : current.theme,
            sound_enabled:
              typeof body.sound_enabled === 'boolean' ? body.sound_enabled : current.sound_enabled,
            voice_enabled:
              typeof body.voice_enabled === 'boolean' ? body.voice_enabled : current.voice_enabled,
            vibration_enabled:
              typeof body.vibration_enabled === 'boolean'
                ? body.vibration_enabled
                : current.vibration_enabled,
            quiet_hours_start:
              typeof body.quiet_hours_start === 'string'
                ? body.quiet_hours_start
                : current.quiet_hours_start,
            quiet_hours_end:
              typeof body.quiet_hours_end === 'string'
                ? body.quiet_hours_end
                : current.quiet_hours_end,
            pin_hash:
              body.pin_hash === null || typeof body.pin_hash === 'string'
                ? body.pin_hash
                : current.pin_hash,
          };

          db.prepare(
            `
            UPDATE patients SET
              locale = ?, numeral_style = ?, text_size = ?, theme = ?,
              sound_enabled = ?, voice_enabled = ?, vibration_enabled = ?,
              quiet_hours_start = ?, quiet_hours_end = ?, pin_hash = ?
            WHERE id = ?
          `,
          ).run(
            next.locale,
            next.numeral_style,
            next.text_size,
            next.theme,
            next.sound_enabled ? 1 : 0,
            next.voice_enabled ? 1 : 0,
            next.vibration_enabled ? 1 : 0,
            next.quiet_hours_start,
            next.quiet_hours_end,
            next.pin_hash,
            patientId,
          );
          sendJson(res, 200, next);
          return;
        }

        if (method === 'GET' && pathname === '/api/patient/plan') {
          const progRow = db
            .prepare(
              'SELECT * FROM programs WHERE patient_id = ? AND is_template = 0 AND active = 1 ORDER BY created_at DESC LIMIT 1',
            )
            .get(patientId) as Record<string, unknown> | undefined;
          sendJson(res, 200, progRow ? loadProgramBundle(db, progRow) : null);
          return;
        }

        if (method === 'GET' && pathname === '/api/patient/session-logs') {
          const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') ?? 60)));
          const rows = db
            .prepare(
              'SELECT * FROM session_logs WHERE patient_id = ? ORDER BY started_at DESC LIMIT ?',
            )
            .all(patientId, limit) as Record<string, unknown>[];
          sendJson(res, 200, rows.map(mapSessionLog));
          return;
        }

        if (method === 'POST' && pathname === '/api/patient/session-logs') {
          const body = await readJsonBody(req);
          const id = body.id ? String(body.id) : crypto.randomUUID();
          db.prepare(
            `
            INSERT INTO session_logs (id, patient_id, session_id, started_at, completed_at, status, skip_reason, used_short_version, pain_score, feeling, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              completed_at = excluded.completed_at,
              status = excluded.status,
              skip_reason = excluded.skip_reason,
              used_short_version = excluded.used_short_version,
              pain_score = excluded.pain_score,
              feeling = excluded.feeling,
              note = excluded.note
          `,
          ).run(
            id,
            patientId,
            String(body.session_id),
            String(body.started_at),
            body.completed_at ? String(body.completed_at) : null,
            String(body.status ?? 'completed'),
            body.skip_reason ? String(body.skip_reason) : null,
            body.used_short_version ? 1 : 0,
            typeof body.pain_score === 'number' ? body.pain_score : null,
            body.feeling ? String(body.feeling) : null,
            String(body.note ?? ''),
          );
          const saved = db.prepare('SELECT * FROM session_logs WHERE id = ?').get(id) as Record<
            string,
            unknown
          >;
          sendJson(res, 201, mapSessionLog(saved));
          return;
        }

        if (method === 'GET' && pathname === '/api/patient/exercise-logs') {
          const limit = Math.min(300, Math.max(1, Number(url.searchParams.get('limit') ?? 120)));
          const rows = db
            .prepare(
              'SELECT * FROM exercise_logs WHERE patient_id = ? ORDER BY created_at DESC LIMIT ?',
            )
            .all(patientId, limit) as Record<string, unknown>[];
          sendJson(res, 200, rows.map(mapExerciseLog));
          return;
        }

        if (method === 'POST' && pathname === '/api/patient/exercise-logs') {
          const body = await readJsonBody(req);
          const parsed = exerciseLogInputSchema.safeParse(body);
          if (!parsed.success) {
            sendJson(res, 400, {
              error: 'Invalid exercise log payload',
              issues: parsed.error.issues,
            });
            return;
          }
          const d = parsed.data;
          const id = crypto.randomUUID();
          const now = new Date().toISOString();
          const existingSessionLog = db
            .prepare('SELECT id FROM session_logs WHERE id = ?')
            .get(d.session_log_id);
          if (!existingSessionLog) {
            const activeSess = db
              .prepare(
                `
                SELECT s.id
                FROM sessions s
                JOIN programs p ON p.id = s.program_id
                WHERE p.patient_id = ? AND p.is_template = 0 AND p.active = 1
                ORDER BY s.order_index ASC
                LIMIT 1
              `,
              )
              .get(patientId) as { id: string } | undefined;
            if (activeSess) {
              db.prepare(
                `
                INSERT OR IGNORE INTO session_logs (id, patient_id, session_id, started_at, completed_at, status, used_short_version, note)
                VALUES (?, ?, ?, ?, NULL, 'partial', 0, '')
              `,
              ).run(d.session_log_id, patientId, activeSess.id, now);
            }
          }
          db.prepare(
            `
            INSERT INTO exercise_logs (
              id, session_log_id, patient_id, exercise_id, phase, sets_prescribed, sets_done,
              reps_prescribed, reps_done, difficulty, pain_during, tags_json, note,
              stopped_early, stop_reason, skipped, skip_reason, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          ).run(
            id,
            d.session_log_id,
            patientId,
            d.exercise_id,
            d.phase,
            d.sets_prescribed,
            d.sets_done,
            d.reps_prescribed,
            d.reps_done,
            d.difficulty,
            d.pain_during,
            JSON.stringify(d.tags),
            d.note,
            d.stopped_early ? 1 : 0,
            d.stop_reason,
            d.skipped ? 1 : 0,
            d.skip_reason,
            now,
          );

          if (d.difficulty === 'painful') {
            db.prepare(
              'INSERT INTO red_flags (id, patient_id, session_log_id, type, details, created_at, seen_by_clinician) VALUES (?, ?, ?, ?, ?, ?, 0)',
            ).run(
              crypto.randomUUID(),
              patientId,
              d.session_log_id,
              'painful_exercise',
              d.note || `Painful feedback (${d.pain_during ?? 'N/A'}/10)`,
              now,
            );
          }

          if (d.note.trim()) {
            const pRow = db
              .prepare('SELECT clinician_id FROM patients WHERE id = ?')
              .get(patientId) as {
              clinician_id: string;
            };
            db.prepare(
              `
              INSERT INTO clinician_notes (id, patient_id, clinician_id, exercise_log_id, exercise_id, body, patient_note, reviewed_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
            `,
            ).run(
              crypto.randomUUID(),
              patientId,
              pRow.clinician_id,
              id,
              d.exercise_id,
              '',
              d.note.trim(),
              now,
            );
          }

          const saved = db.prepare('SELECT * FROM exercise_logs WHERE id = ?').get(id) as Record<
            string,
            unknown
          >;
          sendJson(res, 201, mapExerciseLog(saved));
          return;
        }

        if (method === 'POST' && pathname === '/api/patient/red-flags') {
          const body = await readJsonBody(req);
          const id = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare(
            'INSERT INTO red_flags (id, patient_id, session_log_id, type, details, created_at, seen_by_clinician) VALUES (?, ?, ?, ?, ?, ?, 0)',
          ).run(
            id,
            patientId,
            body.session_log_id ? String(body.session_log_id) : null,
            String(body.type ?? 'pain_increased'),
            String(body.details ?? ''),
            now,
          );
          const saved = db.prepare('SELECT * FROM red_flags WHERE id = ?').get(id) as Record<
            string,
            unknown
          >;
          sendJson(res, 201, mapRedFlag(saved));
          return;
        }

        if (method === 'GET' && pathname === '/api/patient/export') {
          const patientRow = db
            .prepare('SELECT * FROM patients WHERE id = ?')
            .get(patientId) as Record<string, unknown>;
          const sessionLogs = (
            db.prepare('SELECT * FROM session_logs WHERE patient_id = ?').all(patientId) as Record<
              string,
              unknown
            >[]
          ).map(mapSessionLog);
          const exerciseLogs = (
            db.prepare('SELECT * FROM exercise_logs WHERE patient_id = ?').all(patientId) as Record<
              string,
              unknown
            >[]
          ).map(mapExerciseLog);
          sendJson(res, 200, {
            exported_at: new Date().toISOString(),
            patient: mapPatientRow(patientRow),
            session_logs: sessionLogs,
            exercise_logs: exerciseLogs,
          });
          return;
        }

        if (method === 'DELETE' && pathname === '/api/patient/me') {
          db.prepare('DELETE FROM red_flags WHERE patient_id = ?').run(patientId);
          db.prepare('DELETE FROM exercise_logs WHERE patient_id = ?').run(patientId);
          db.prepare('DELETE FROM session_logs WHERE patient_id = ?').run(patientId);
          db.prepare('DELETE FROM clinician_notes WHERE patient_id = ?').run(patientId);
          db.prepare(
            'UPDATE patients SET consent_accepted_at = NULL, pin_hash = NULL WHERE id = ?',
          ).run(patientId);
          sendJson(res, 200, { deleted: true });
          return;
        }
      }

      // --- CLINICIAN ROUTES (strictly scoped to claims.clinician_id) ---
      if (pathname.startsWith('/api/clinic/')) {
        const claims = requireRole(req, res, 'clinician');
        if (!claims || !claims.clinician_id) return;
        const clinicianId = claims.clinician_id;

        if (method === 'GET' && pathname === '/api/clinic/settings') {
          const row = db
            .prepare('SELECT * FROM clinicians WHERE id = ?')
            .get(clinicianId) as Record<string, unknown>;
          sendJson(res, 200, mapClinicianRow(row));
          return;
        }

        if (method === 'PUT' && pathname === '/api/clinic/settings') {
          const body = await readJsonBody(req);
          const cur = mapClinicianRow(
            db.prepare('SELECT * FROM clinicians WHERE id = ?').get(clinicianId) as Record<
              string,
              unknown
            >,
          );
          const displayName =
            typeof body.display_name === 'string' ? body.display_name.trim() : cur.display_name;
          const clinicName =
            typeof body.clinic_name === 'string' ? body.clinic_name.trim() : cur.clinic_name;
          const whatsapp =
            typeof body.whatsapp_number === 'string'
              ? body.whatsapp_number.trim()
              : cur.whatsapp_number;
          const locale = body.locale === 'en' || body.locale === 'ar' ? body.locale : cur.locale;

          db.prepare(
            'UPDATE clinicians SET display_name = ?, clinic_name = ?, whatsapp_number = ?, locale = ? WHERE id = ?',
          ).run(displayName, clinicName, whatsapp, locale, clinicianId);
          const updated = db
            .prepare('SELECT * FROM clinicians WHERE id = ?')
            .get(clinicianId) as Record<string, unknown>;
          sendJson(res, 200, mapClinicianRow(updated));
          return;
        }

        if (method === 'GET' && pathname === '/api/clinic/patients') {
          const rows = db
            .prepare('SELECT * FROM patients WHERE clinician_id = ? ORDER BY created_at DESC')
            .all(clinicianId) as Record<string, unknown>[];
          const now = Date.now();
          const day7 = now - 7 * 86_400_000;
          const day30 = now - 30 * 86_400_000;

          const summaries: PatientSummary[] = rows.map((pr) => {
            const patient = mapPatientRow(pr);
            const logs = (
              db
                .prepare('SELECT * FROM session_logs WHERE patient_id = ? ORDER BY started_at DESC')
                .all(patient.id) as Record<string, unknown>[]
            ).map(mapSessionLog);

            const completed7d = new Set(
              logs
                .filter((l) => l.status === 'completed' && Date.parse(l.started_at) >= day7)
                .map((l) => l.started_at.slice(0, 10)),
            ).size;
            const completed30d = new Set(
              logs
                .filter((l) => l.status === 'completed' && Date.parse(l.started_at) >= day30)
                .map((l) => l.started_at.slice(0, 10)),
            ).size;

            const lastPain = logs.find((l) => l.pain_score !== null)?.pain_score ?? null;
            const lastActive = logs[0]?.completed_at ?? logs[0]?.started_at ?? null;
            const unseenFlags = (
              db
                .prepare(
                  'SELECT COUNT(*) AS cnt FROM red_flags WHERE patient_id = ? AND seen_by_clinician = 0',
                )
                .get(patient.id) as { cnt: number }
            ).cnt;
            const prog = db
              .prepare(
                'SELECT name_ar, name_en FROM programs WHERE patient_id = ? AND active = 1 AND is_template = 0 LIMIT 1',
              )
              .get(patient.id) as { name_ar: string; name_en: string } | undefined;

            return {
              patient,
              adherence_7d_pct: Math.min(100, Math.round((completed7d / 7) * 100)),
              adherence_30d_pct: Math.min(100, Math.round((completed30d / 30) * 100)),
              last_pain_score: lastPain,
              last_active_at: lastActive,
              unseen_red_flags_count: unseenFlags,
              needs_attention: unseenFlags > 0 || (lastPain !== null && lastPain >= 7),
              active_program_name_ar: prog?.name_ar ?? null,
              active_program_name_en: prog?.name_en ?? null,
            };
          });
          sendJson(res, 200, summaries);
          return;
        }

        if (method === 'POST' && pathname === '/api/clinic/patients') {
          const body = await readJsonBody(req);
          const patientId = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare(
            `
            INSERT INTO patients (id, clinician_id, name, phone, locale, notes, whatsapp_number, start_date, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          ).run(
            patientId,
            clinicianId,
            String(body.name ?? 'Patient'),
            body.phone ? String(body.phone) : null,
            body.locale === 'en' ? 'en' : 'ar',
            String(body.notes ?? ''),
            String(body.whatsapp_number ?? ''),
            String(body.start_date ?? now.slice(0, 10)),
            now,
          );
          db.prepare('INSERT INTO alert_settings (patient_id) VALUES (?)').run(patientId);

          const rawToken = crypto.randomBytes(12).toString('base64url');
          const inviteId = crypto.randomUUID();
          const expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
          db.prepare(
            `
            INSERT INTO invite_tokens (id, patient_id, clinician_id, token_hash, preview_token, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          ).run(inviteId, patientId, clinicianId, sha256Hex(rawToken), rawToken, expiresAt, now);

          const pRow = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId) as Record<
            string,
            unknown
          >;
          const iRow = db
            .prepare('SELECT * FROM invite_tokens WHERE id = ?')
            .get(inviteId) as Record<string, unknown>;
          sendJson(res, 201, {
            patient: mapPatientRow(pRow),
            invite: mapInvite(iRow),
            rawToken,
          });
          return;
        }

        const patientDetailMatch = /^\/api\/clinic\/patients\/([^/]+)$/.exec(pathname);
        if (method === 'GET' && patientDetailMatch && patientDetailMatch[1]) {
          const pid = patientDetailMatch[1];
          const pRow = db
            .prepare('SELECT * FROM patients WHERE id = ? AND clinician_id = ?')
            .get(pid, clinicianId) as Record<string, unknown> | undefined;
          if (!pRow) {
            sendJson(res, 404, { error: 'Patient not found' });
            return;
          }
          const progRow = db
            .prepare(
              'SELECT * FROM programs WHERE patient_id = ? AND is_template = 0 AND active = 1 ORDER BY created_at DESC LIMIT 1',
            )
            .get(pid) as Record<string, unknown> | undefined;
          const program = progRow ? loadProgramBundle(db, progRow) : null;
          const sessionLogs = (
            db
              .prepare('SELECT * FROM session_logs WHERE patient_id = ? ORDER BY started_at DESC')
              .all(pid) as Record<string, unknown>[]
          ).map(mapSessionLog);
          const exerciseLogs = (
            db
              .prepare('SELECT * FROM exercise_logs WHERE patient_id = ? ORDER BY created_at DESC')
              .all(pid) as Record<string, unknown>[]
          ).map(mapExerciseLog);
          const redFlags = (
            db
              .prepare('SELECT * FROM red_flags WHERE patient_id = ? ORDER BY created_at DESC')
              .all(pid) as Record<string, unknown>[]
          ).map(mapRedFlag);
          const notes = (
            db
              .prepare(
                'SELECT * FROM clinician_notes WHERE patient_id = ? ORDER BY created_at DESC',
              )
              .all(pid) as Record<string, unknown>[]
          ).map(mapClinicianNote);
          const alertRow = db
            .prepare('SELECT * FROM alert_settings WHERE patient_id = ?')
            .get(pid) as Record<string, unknown> | undefined;
          const invites = (
            db
              .prepare('SELECT * FROM invite_tokens WHERE patient_id = ? ORDER BY created_at DESC')
              .all(pid) as Record<string, unknown>[]
          ).map(mapInvite);

          const alertSettings: AlertSettings = alertRow
            ? {
                patient_id: pid,
                pain_threshold: Number(alertRow.pain_threshold),
                high_pain_repeat_count: Number(alertRow.high_pain_repeat_count),
                missed_days_threshold: Number(alertRow.missed_days_threshold),
                notify_on_painful_feedback: Boolean(alertRow.notify_on_painful_feedback),
                notify_email: alertRow.notify_email ? String(alertRow.notify_email) : null,
              }
            : { ...DEMO_ALERT_SETTINGS, patient_id: pid };

          sendJson(res, 200, {
            patient: mapPatientRow(pRow),
            program,
            sessionLogs,
            exerciseLogs,
            exerciseAnalytics: buildExerciseAnalytics(program, exerciseLogs),
            redFlags,
            notes,
            alertSettings,
            invites,
          });
          return;
        }

        const invitesPostMatch = /^\/api\/clinic\/patients\/([^/]+)\/invites$/.exec(pathname);
        if (invitesPostMatch && invitesPostMatch[1]) {
          const pid = invitesPostMatch[1];
          const pRow = db
            .prepare('SELECT id FROM patients WHERE id = ? AND clinician_id = ?')
            .get(pid, clinicianId);
          if (!pRow) {
            sendJson(res, 404, { error: 'Patient not found' });
            return;
          }
          if (method === 'GET') {
            const rows = db
              .prepare('SELECT * FROM invite_tokens WHERE patient_id = ? ORDER BY created_at DESC')
              .all(pid) as Record<string, unknown>[];
            sendJson(res, 200, rows.map(mapInvite));
            return;
          }
          if (method === 'POST') {
            const rawToken = crypto.randomBytes(12).toString('base64url');
            const inviteId = crypto.randomUUID();
            const now = new Date().toISOString();
            const expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
            db.prepare(
              `
              INSERT INTO invite_tokens (id, patient_id, clinician_id, token_hash, preview_token, expires_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)
            `,
            ).run(inviteId, pid, clinicianId, sha256Hex(rawToken), rawToken, expiresAt, now);
            const iRow = db
              .prepare('SELECT * FROM invite_tokens WHERE id = ?')
              .get(inviteId) as Record<string, unknown>;
            sendJson(res, 201, { invite: mapInvite(iRow), rawToken });
            return;
          }
        }

        const inviteRevokeMatch = /^\/api\/clinic\/invites\/([^/]+)$/.exec(pathname);
        if (method === 'DELETE' && inviteRevokeMatch && inviteRevokeMatch[1]) {
          db.prepare(
            'UPDATE invite_tokens SET revoked_at = ? WHERE id = ? AND clinician_id = ?',
          ).run(new Date().toISOString(), inviteRevokeMatch[1], clinicianId);
          sendJson(res, 200, { revoked: true });
          return;
        }

        const planPutMatch = /^\/api\/clinic\/plans\/([^/]+)$/.exec(pathname);
        if (method === 'PUT' && planPutMatch && planPutMatch[1]) {
          const pid = planPutMatch[1];
          const pRow = db
            .prepare('SELECT id FROM patients WHERE id = ? AND clinician_id = ?')
            .get(pid, clinicianId);
          if (!pRow) {
            sendJson(res, 404, { error: 'Patient not found' });
            return;
          }
          const body = await readJsonBody(req);
          const programId = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare('UPDATE programs SET active = 0 WHERE patient_id = ? AND is_template = 0').run(
            pid,
          );
          db.prepare(
            `
            INSERT INTO programs (id, patient_id, clinician_id, is_template, name_ar, name_en, phase, active, created_at)
            VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?)
          `,
          ).run(
            programId,
            pid,
            clinicianId,
            String(body.name_ar ?? 'البرنامج العلاجي'),
            String(body.name_en ?? 'Rehab Program'),
            Number(body.phase ?? 1),
            now,
          );

          const sessionsIn = Array.isArray(body.sessions)
            ? (body.sessions as Array<Record<string, unknown>>)
            : [];
          sessionsIn.forEach((s, sIdx) => {
            const sessionId = crypto.randomUUID();
            const rawItems = Array.isArray(s.items)
              ? (s.items as Array<Record<string, unknown>>)
              : [];
            const validItems = rawItems
              .map((it) => sessionItemInputSchema.parse(it))
              .sort((a, b) => a.order_index - b.order_index);
            const sorted = sortPlanItemsByPhase(validItems);
            const shortIds = sorted.filter((i) => i.short_version).map((i) => i.exercise_id);

            db.prepare(
              `
              INSERT INTO sessions (id, program_id, name_ar, name_en, habit_cue_ar, habit_cue_en, days_json, reminder_times_json, target_minutes, short_ids_json, order_index)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            ).run(
              sessionId,
              programId,
              String(s.name_ar ?? 'جلسة'),
              String(s.name_en ?? 'Session'),
              String(s.habit_cue_ar ?? ''),
              String(s.habit_cue_en ?? ''),
              JSON.stringify(
                Array.isArray(s.days_of_week) ? s.days_of_week : [0, 1, 2, 3, 4, 5, 6],
              ),
              JSON.stringify(Array.isArray(s.reminder_times) ? s.reminder_times : ['08:00']),
              Number(s.target_minutes ?? 10),
              JSON.stringify(shortIds),
              sIdx,
            );

            sorted.forEach((item, iIdx) => {
              db.prepare(
                `
                INSERT INTO session_items (id, session_id, exercise_id, phase, order_index, sets, reps, hold_sec, rest_sec, time_based_sec, side_mode, tempo_up, tempo_hold, tempo_down, notes_ar, notes_en, short_version)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `,
              ).run(
                crypto.randomUUID(),
                sessionId,
                item.exercise_id,
                item.phase,
                iIdx,
                item.sets,
                item.reps,
                item.hold_sec,
                item.rest_sec,
                item.time_based_sec,
                item.side_mode,
                item.tempo_up,
                item.tempo_hold,
                item.tempo_down,
                item.notes_ar,
                item.notes_en,
                item.short_version ? 1 : 0,
              );
            });
          });

          const savedProg = db
            .prepare('SELECT * FROM programs WHERE id = ?')
            .get(programId) as Record<string, unknown>;
          sendJson(res, 200, loadProgramBundle(db, savedProg));
          return;
        }

        const copyPlanMatch = /^\/api\/clinic\/plans\/([^/]+)\/copy-from\/([^/]+)$/.exec(pathname);
        if (method === 'POST' && copyPlanMatch && copyPlanMatch[1] && copyPlanMatch[2]) {
          const targetPatientId = copyPlanMatch[1];
          const sourcePatientId = copyPlanMatch[2];
          const targetRow = db
            .prepare('SELECT id FROM patients WHERE id = ? AND clinician_id = ?')
            .get(targetPatientId, clinicianId);
          const sourceRow = db
            .prepare('SELECT id FROM patients WHERE id = ? AND clinician_id = ?')
            .get(sourcePatientId, clinicianId);
          if (!targetRow || !sourceRow) {
            sendJson(res, 404, { error: 'Patient not found' });
            return;
          }
          const srcProgRow = db
            .prepare(
              'SELECT * FROM programs WHERE patient_id = ? AND clinician_id = ? AND is_template = 0 AND active = 1 ORDER BY created_at DESC LIMIT 1',
            )
            .get(sourcePatientId, clinicianId) as Record<string, unknown> | undefined;
          if (!srcProgRow) {
            sendJson(res, 404, { error: 'Source patient has no active program' });
            return;
          }
          const srcBundle = loadProgramBundle(db, srcProgRow);
          const newProgramId = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare('UPDATE programs SET active = 0 WHERE patient_id = ? AND is_template = 0').run(
            targetPatientId,
          );
          db.prepare(
            `
            INSERT INTO programs (id, patient_id, clinician_id, is_template, name_ar, name_en, phase, active, created_at)
            VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?)
          `,
          ).run(
            newProgramId,
            targetPatientId,
            clinicianId,
            srcBundle.program.name_ar,
            srcBundle.program.name_en,
            srcBundle.program.phase,
            now,
          );

          srcBundle.sessions.forEach((s, sIdx) => {
            const newSessionId = crypto.randomUUID();
            const sorted = sortPlanItemsByPhase(s.items);
            const shortIds = sorted.filter((i) => i.short_version).map((i) => i.exercise_id);
            db.prepare(
              `
              INSERT INTO sessions (id, program_id, name_ar, name_en, habit_cue_ar, habit_cue_en, days_json, reminder_times_json, target_minutes, short_ids_json, order_index)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            ).run(
              newSessionId,
              newProgramId,
              s.name_ar,
              s.name_en,
              s.habit_cue_ar,
              s.habit_cue_en,
              JSON.stringify(s.days_of_week),
              JSON.stringify(s.reminder_times),
              s.target_minutes,
              JSON.stringify(shortIds),
              sIdx,
            );
            sorted.forEach((item, iIdx) => {
              db.prepare(
                `
                INSERT INTO session_items (id, session_id, exercise_id, phase, order_index, sets, reps, hold_sec, rest_sec, time_based_sec, side_mode, tempo_up, tempo_hold, tempo_down, notes_ar, notes_en, short_version)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `,
              ).run(
                crypto.randomUUID(),
                newSessionId,
                item.exercise_id,
                item.phase,
                iIdx,
                item.sets,
                item.reps,
                item.hold_sec,
                item.rest_sec,
                item.time_based_sec,
                item.side_mode,
                item.tempo_up,
                item.tempo_hold,
                item.tempo_down,
                item.notes_ar,
                item.notes_en,
                item.short_version ? 1 : 0,
              );
            });
          });

          const savedProg = db
            .prepare('SELECT * FROM programs WHERE id = ?')
            .get(newProgramId) as Record<string, unknown>;
          sendJson(res, 200, loadProgramBundle(db, savedProg));
          return;
        }

        if (method === 'GET' && pathname === '/api/clinic/templates') {
          const rows = db
            .prepare(
              'SELECT * FROM programs WHERE clinician_id = ? AND is_template = 1 ORDER BY created_at DESC',
            )
            .all(clinicianId) as Record<string, unknown>[];
          sendJson(
            res,
            200,
            rows.map((r) => loadProgramBundle(db, r)),
          );
          return;
        }

        if (method === 'POST' && pathname === '/api/clinic/templates') {
          const body = await readJsonBody(req);
          const sourceProgramId = String(body.program_id ?? '').trim();
          const srcProgRow = db
            .prepare('SELECT * FROM programs WHERE id = ? AND clinician_id = ?')
            .get(sourceProgramId, clinicianId) as Record<string, unknown> | undefined;
          if (!srcProgRow) {
            sendJson(res, 404, { error: 'Source program not found' });
            return;
          }
          const srcBundle = loadProgramBundle(db, srcProgRow);
          const templateId = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare(
            `
            INSERT INTO programs (id, patient_id, clinician_id, is_template, name_ar, name_en, phase, active, created_at)
            VALUES (?, NULL, ?, 1, ?, ?, ?, 1, ?)
          `,
          ).run(
            templateId,
            clinicianId,
            String(body.name_ar ?? srcBundle.program.name_ar),
            String(body.name_en ?? srcBundle.program.name_en),
            srcBundle.program.phase,
            now,
          );

          srcBundle.sessions.forEach((s, sIdx) => {
            const newSessionId = crypto.randomUUID();
            const sorted = sortPlanItemsByPhase(s.items);
            const shortIds = sorted.filter((i) => i.short_version).map((i) => i.exercise_id);
            db.prepare(
              `
              INSERT INTO sessions (id, program_id, name_ar, name_en, habit_cue_ar, habit_cue_en, days_json, reminder_times_json, target_minutes, short_ids_json, order_index)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            ).run(
              newSessionId,
              templateId,
              s.name_ar,
              s.name_en,
              s.habit_cue_ar,
              s.habit_cue_en,
              JSON.stringify(s.days_of_week),
              JSON.stringify(s.reminder_times),
              s.target_minutes,
              JSON.stringify(shortIds),
              sIdx,
            );
            sorted.forEach((item, iIdx) => {
              db.prepare(
                `
                INSERT INTO session_items (id, session_id, exercise_id, phase, order_index, sets, reps, hold_sec, rest_sec, time_based_sec, side_mode, tempo_up, tempo_hold, tempo_down, notes_ar, notes_en, short_version)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `,
              ).run(
                crypto.randomUUID(),
                newSessionId,
                item.exercise_id,
                item.phase,
                iIdx,
                item.sets,
                item.reps,
                item.hold_sec,
                item.rest_sec,
                item.time_based_sec,
                item.side_mode,
                item.tempo_up,
                item.tempo_hold,
                item.tempo_down,
                item.notes_ar,
                item.notes_en,
                item.short_version ? 1 : 0,
              );
            });
          });

          const savedTemplate = db
            .prepare('SELECT * FROM programs WHERE id = ?')
            .get(templateId) as Record<string, unknown>;
          sendJson(res, 201, loadProgramBundle(db, savedTemplate));
          return;
        }

        if (method === 'GET' && pathname === '/api/clinic/exercises') {
          const rows = db
            .prepare(
              "SELECT data_json FROM exercises WHERE content_status = 'reviewed' OR created_by = ? ORDER BY code ASC",
            )
            .all(clinicianId) as Array<{ data_json: string }>;
          sendJson(
            res,
            200,
            rows.map((r) => JSON.parse(r.data_json) as Exercise),
          );
          return;
        }

        if (method === 'POST' && pathname === '/api/clinic/exercises') {
          const body = await readJsonBody(req);
          const code = String(body.code ?? '')
            .trim()
            .toUpperCase();
          if (!code) {
            sendJson(res, 400, { error: 'Exercise code required' });
            return;
          }
          const existing = db.prepare('SELECT * FROM exercises WHERE code = ?').get(code) as
            { id: string; data_json: string } | undefined;
          const id = existing ? existing.id : crypto.randomUUID();
          const merged: Exercise = {
            ...(existing ? (JSON.parse(existing.data_json) as Exercise) : ({} as Exercise)),
            ...(body as Partial<Exercise>),
            id,
            code,
            created_by: existing
              ? (JSON.parse(existing.data_json) as Exercise).created_by
              : clinicianId,
          };
          if (existing) {
            db.prepare(
              'UPDATE exercises SET data_json = ?, content_status = ?, media_status = ? WHERE id = ?',
            ).run(JSON.stringify(merged), merged.content_status, merged.media_status, id);
          } else {
            db.prepare(
              'INSERT INTO exercises (id, code, data_json, content_status, media_status, created_by) VALUES (?, ?, ?, ?, ?, ?)',
            ).run(
              id,
              code,
              JSON.stringify(merged),
              merged.content_status ?? 'draft',
              merged.media_status ?? 'needs_media',
              clinicianId,
            );
          }
          sendJson(res, 200, merged);
          return;
        }

        const mediaUploadMatch = /^\/api\/clinic\/exercises\/([^/]+)\/media$/.exec(pathname);
        if (method === 'POST' && mediaUploadMatch && mediaUploadMatch[1]) {
          const code = mediaUploadMatch[1].toUpperCase();
          const exRow = db
            .prepare('SELECT id, data_json FROM exercises WHERE code = ?')
            .get(code) as { id: string; data_json: string } | undefined;
          if (!exRow) {
            sendJson(res, 404, { error: 'Exercise not found' });
            return;
          }
          const body = await readJsonBody(req);
          const kind = String(body.kind ?? 'poster');
          const base64Data = String(body.data_base64 ?? '');
          const cleaned = base64Data.replace(/^data:[^;]+;base64,/, '');
          const allowedExt: Record<string, string> = {
            poster: 'poster.webp',
            frame_start: 'frame-start.webp',
            frame_peak: 'frame-peak.webp',
            video_mp4: 'loop.mp4',
            video_webm: 'loop.webm',
          };
          const fileName = allowedExt[kind];
          if (!fileName || !cleaned) {
            sendJson(res, 400, { error: 'Invalid media kind or empty data_base64' });
            return;
          }
          const dir = path.join(assetsRoot, code);
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, fileName), Buffer.from(cleaned, 'base64'));

          const ex = JSON.parse(exRow.data_json) as Exercise;
          const publicUrl = `/assets/exercises/${code}/${fileName}`;
          const nextMedia = { ...ex.media };
          if (kind === 'poster') nextMedia.poster_webp = publicUrl;
          if (kind === 'frame_start') nextMedia.frame_start = publicUrl;
          if (kind === 'frame_peak') nextMedia.frame_peak = publicUrl;
          if (kind === 'video_mp4') {
            nextMedia.video_mp4 = publicUrl;
            nextMedia.tier = 'video';
          }
          if (kind === 'video_webm') {
            nextMedia.video_webm = publicUrl;
            nextMedia.tier = 'video';
          }
          const hasFrames = Boolean(nextMedia.frame_start && nextMedia.frame_peak);
          const hasVideo = Boolean(nextMedia.video_mp4 || nextMedia.video_webm);
          if (!hasVideo && hasFrames) nextMedia.tier = 'frame_pair';
          const nextStatus = hasVideo || hasFrames ? 'has_media' : ex.media_status;
          nextMedia.status = nextStatus;

          const updated: Exercise = { ...ex, media: nextMedia, media_status: nextStatus };
          db.prepare('UPDATE exercises SET data_json = ?, media_status = ? WHERE id = ?').run(
            JSON.stringify(updated),
            nextStatus,
            exRow.id,
          );
          sendJson(res, 200, updated);
          return;
        }

        const flagSeenMatch = /^\/api\/clinic\/red-flags\/([^/]+)\/seen$/.exec(pathname);
        if (method === 'POST' && flagSeenMatch && flagSeenMatch[1]) {
          db.prepare('UPDATE red_flags SET seen_by_clinician = 1 WHERE id = ?').run(
            flagSeenMatch[1],
          );
          sendJson(res, 200, { ok: true });
          return;
        }

        if (method === 'GET' && pathname === '/api/clinic/inbox') {
          const rows = db
            .prepare(
              `
              SELECT n.*, p.name AS patient_name
              FROM clinician_notes n
              JOIN patients p ON p.id = n.patient_id
              WHERE n.clinician_id = ?
              ORDER BY n.created_at DESC
            `,
            )
            .all(clinicianId) as Record<string, unknown>[];
          sendJson(
            res,
            200,
            rows.map((r) => ({ ...mapClinicianNote(r), patient_name: String(r.patient_name) })),
          );
          return;
        }

        if (method === 'POST' && pathname === '/api/clinic/notes') {
          const body = await readJsonBody(req);
          const id = crypto.randomUUID();
          const now = new Date().toISOString();
          db.prepare(
            `
            INSERT INTO clinician_notes (id, patient_id, clinician_id, exercise_log_id, exercise_id, body, patient_note, visible_to_patient, reviewed_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          ).run(
            id,
            String(body.patient_id),
            clinicianId,
            body.exercise_log_id ? String(body.exercise_log_id) : null,
            body.exercise_id ? String(body.exercise_id) : null,
            String(body.body ?? ''),
            body.patient_note ? String(body.patient_note) : null,
            body.visible_to_patient === false ? 0 : 1,
            now,
            now,
          );
          const row = db.prepare('SELECT * FROM clinician_notes WHERE id = ?').get(id) as Record<
            string,
            unknown
          >;
          sendJson(res, 201, mapClinicianNote(row));
          return;
        }

        const noteRevMatch = /^\/api\/clinic\/notes\/([^/]+)\/reviewed$/.exec(pathname);
        if (method === 'POST' && noteRevMatch && noteRevMatch[1]) {
          const now = new Date().toISOString();
          db.prepare(
            'UPDATE clinician_notes SET reviewed_at = ? WHERE id = ? AND clinician_id = ?',
          ).run(now, noteRevMatch[1], clinicianId);
          const row = db
            .prepare('SELECT * FROM clinician_notes WHERE id = ?')
            .get(noteRevMatch[1]) as Record<string, unknown>;
          sendJson(res, 200, mapClinicianNote(row));
          return;
        }

        const alertMatch = /^\/api\/clinic\/alerts\/([^/]+)$/.exec(pathname);
        if (method === 'PUT' && alertMatch && alertMatch[1]) {
          const pid = alertMatch[1];
          const body = await readJsonBody(req);
          db.prepare(
            `
            INSERT INTO alert_settings (patient_id, pain_threshold, high_pain_repeat_count, missed_days_threshold, notify_on_painful_feedback, notify_email)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(patient_id) DO UPDATE SET
              pain_threshold = excluded.pain_threshold,
              high_pain_repeat_count = excluded.high_pain_repeat_count,
              missed_days_threshold = excluded.missed_days_threshold,
              notify_on_painful_feedback = excluded.notify_on_painful_feedback,
              notify_email = excluded.notify_email
          `,
          ).run(
            pid,
            Number(body.pain_threshold ?? 7),
            Number(body.high_pain_repeat_count ?? 2),
            Number(body.missed_days_threshold ?? 3),
            body.notify_on_painful_feedback === false ? 0 : 1,
            body.notify_email ? String(body.notify_email) : null,
          );
          sendJson(res, 200, {
            patient_id: pid,
            pain_threshold: Number(body.pain_threshold ?? 7),
            high_pain_repeat_count: Number(body.high_pain_repeat_count ?? 2),
            missed_days_threshold: Number(body.missed_days_threshold ?? 3),
            notify_on_painful_feedback: body.notify_on_painful_feedback !== false,
            notify_email: body.notify_email ? String(body.notify_email) : null,
          });
          return;
        }
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
    }
  });
}
