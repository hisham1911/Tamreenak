import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };
type DatabaseSync = DatabaseSyncType;
import {
  DEMO_ALERT_SETTINGS,
  DEMO_CLINICIAN,
  DEMO_CLINICIAN_PASSWORD,
  DEMO_INVITE_TOKEN,
  DEMO_PATIENT,
  DEMO_PROGRAMS,
  DEMO_SESSION_ITEMS,
  DEMO_SESSIONS,
  EXERCISES_SEED,
} from '@tamreenak/content';
import { sha256Hex } from './auth.ts';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedDatabaseIfEmpty(db);
  return db;
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clinicians (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      clinic_name TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL DEFAULT '',
      locale TEXT NOT NULL DEFAULT 'ar',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      clinician_id TEXT NOT NULL REFERENCES clinicians(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT,
      locale TEXT NOT NULL DEFAULT 'ar',
      notes TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
      quiet_hours_start TEXT NOT NULL DEFAULT '22:00',
      quiet_hours_end TEXT NOT NULL DEFAULT '07:00',
      text_size TEXT NOT NULL DEFAULT 'sm',
      numeral_style TEXT NOT NULL DEFAULT 'western',
      consent_accepted_at TEXT,
      start_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      theme TEXT NOT NULL DEFAULT 'light',
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      voice_enabled INTEGER NOT NULL DEFAULT 0,
      vibration_enabled INTEGER NOT NULL DEFAULT 1,
      pin_hash TEXT
    );

    CREATE TABLE IF NOT EXISTS invite_tokens (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      clinician_id TEXT NOT NULL REFERENCES clinicians(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      preview_token TEXT,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      redeemed_at TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      data_json TEXT NOT NULL,
      content_status TEXT NOT NULL DEFAULT 'draft',
      media_status TEXT NOT NULL DEFAULT 'needs_media',
      created_by TEXT
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      patient_id TEXT REFERENCES patients(id) ON DELETE CASCADE,
      clinician_id TEXT NOT NULL REFERENCES clinicians(id) ON DELETE CASCADE,
      is_template INTEGER NOT NULL DEFAULT 0,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      phase INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      habit_cue_ar TEXT NOT NULL DEFAULT '',
      habit_cue_en TEXT NOT NULL DEFAULT '',
      days_json TEXT NOT NULL,
      reminder_times_json TEXT NOT NULL,
      target_minutes INTEGER NOT NULL DEFAULT 5,
      short_ids_json TEXT NOT NULL DEFAULT '[]',
      order_index INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS session_items (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      exercise_id TEXT NOT NULL REFERENCES exercises(id),
      phase TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      sets INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      hold_sec INTEGER NOT NULL,
      rest_sec INTEGER NOT NULL,
      time_based_sec INTEGER,
      side_mode TEXT NOT NULL DEFAULT 'none',
      tempo_up REAL NOT NULL DEFAULT 2.5,
      tempo_hold REAL NOT NULL DEFAULT 3,
      tempo_down REAL NOT NULL DEFAULT 2.5,
      notes_ar TEXT NOT NULL DEFAULT '',
      notes_en TEXT NOT NULL DEFAULT '',
      short_version INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS session_logs (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      status TEXT NOT NULL,
      skip_reason TEXT,
      used_short_version INTEGER NOT NULL DEFAULT 0,
      pain_score INTEGER,
      feeling TEXT,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS exercise_logs (
      id TEXT PRIMARY KEY,
      session_log_id TEXT NOT NULL REFERENCES session_logs(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      exercise_id TEXT NOT NULL REFERENCES exercises(id),
      phase TEXT NOT NULL,
      sets_prescribed INTEGER NOT NULL,
      sets_done INTEGER NOT NULL,
      reps_prescribed INTEGER NOT NULL,
      reps_done INTEGER NOT NULL,
      difficulty TEXT,
      pain_during INTEGER,
      tags_json TEXT NOT NULL DEFAULT '[]',
      note TEXT NOT NULL DEFAULT '',
      stopped_early INTEGER NOT NULL DEFAULT 0,
      stop_reason TEXT,
      skipped INTEGER NOT NULL DEFAULT 0,
      skip_reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS red_flags (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      session_log_id TEXT REFERENCES session_logs(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      seen_by_clinician INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS clinician_notes (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      clinician_id TEXT NOT NULL REFERENCES clinicians(id) ON DELETE CASCADE,
      exercise_log_id TEXT REFERENCES exercise_logs(id) ON DELETE SET NULL,
      exercise_id TEXT REFERENCES exercises(id) ON DELETE SET NULL,
      body TEXT NOT NULL,
      patient_note TEXT,
      visible_to_patient INTEGER NOT NULL DEFAULT 1,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_settings (
      patient_id TEXT PRIMARY KEY REFERENCES patients(id) ON DELETE CASCADE,
      pain_threshold INTEGER NOT NULL DEFAULT 7,
      high_pain_repeat_count INTEGER NOT NULL DEFAULT 2,
      missed_days_threshold INTEGER NOT NULL DEFAULT 3,
      notify_on_painful_feedback INTEGER NOT NULL DEFAULT 1,
      notify_email TEXT
    );
  `);
}

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM clinicians').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  db.prepare(
    `
    INSERT INTO clinicians (id, email, password_hash, display_name, clinic_name, whatsapp_number, locale, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    DEMO_CLINICIAN.id,
    DEMO_CLINICIAN.email,
    sha256Hex(DEMO_CLINICIAN_PASSWORD),
    DEMO_CLINICIAN.display_name,
    DEMO_CLINICIAN.clinic_name,
    DEMO_CLINICIAN.whatsapp_number,
    DEMO_CLINICIAN.locale,
    DEMO_CLINICIAN.created_at,
  );

  db.prepare(
    `
    INSERT INTO patients (
      id, clinician_id, name, phone, locale, notes, whatsapp_number, timezone,
      quiet_hours_start, quiet_hours_end, text_size, numeral_style, consent_accepted_at, start_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    DEMO_PATIENT.id,
    DEMO_PATIENT.clinician_id,
    DEMO_PATIENT.name,
    DEMO_PATIENT.phone,
    DEMO_PATIENT.locale,
    DEMO_PATIENT.notes,
    DEMO_PATIENT.whatsapp_number,
    DEMO_PATIENT.timezone,
    DEMO_PATIENT.quiet_hours_start,
    DEMO_PATIENT.quiet_hours_end,
    DEMO_PATIENT.text_size,
    DEMO_PATIENT.numeral_style,
    DEMO_PATIENT.consent_accepted_at,
    DEMO_PATIENT.start_date,
    DEMO_PATIENT.created_at,
  );

  db.prepare(
    `
    INSERT INTO invite_tokens (id, patient_id, clinician_id, token_hash, preview_token, expires_at, revoked_at, redeemed_at, attempts, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    DEMO_INVITE_TOKEN.id,
    DEMO_INVITE_TOKEN.patient_id,
    DEMO_INVITE_TOKEN.clinician_id,
    DEMO_INVITE_TOKEN.token_hash,
    DEMO_INVITE_TOKEN.preview_token ?? null,
    DEMO_INVITE_TOKEN.expires_at,
    DEMO_INVITE_TOKEN.revoked_at,
    DEMO_INVITE_TOKEN.redeemed_at,
    DEMO_INVITE_TOKEN.attempts,
    DEMO_INVITE_TOKEN.created_at,
  );

  db.prepare(
    `
    INSERT INTO alert_settings (patient_id, pain_threshold, high_pain_repeat_count, missed_days_threshold, notify_on_painful_feedback, notify_email)
    VALUES (?, ?, ?, ?, ?, ?)
  `,
  ).run(
    DEMO_ALERT_SETTINGS.patient_id,
    DEMO_ALERT_SETTINGS.pain_threshold,
    DEMO_ALERT_SETTINGS.high_pain_repeat_count,
    DEMO_ALERT_SETTINGS.missed_days_threshold,
    DEMO_ALERT_SETTINGS.notify_on_painful_feedback ? 1 : 0,
    DEMO_ALERT_SETTINGS.notify_email,
  );

  const insertEx = db.prepare(`
    INSERT INTO exercises (id, code, data_json, content_status, media_status, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const ex of EXERCISES_SEED) {
    insertEx.run(
      ex.id,
      ex.code,
      JSON.stringify(ex),
      ex.content_status,
      ex.media_status,
      ex.created_by,
    );
  }

  const insertProg = db.prepare(`
    INSERT INTO programs (id, patient_id, clinician_id, is_template, name_ar, name_en, phase, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const prog of DEMO_PROGRAMS) {
    insertProg.run(
      prog.id,
      prog.patient_id,
      prog.clinician_id,
      prog.is_template ? 1 : 0,
      prog.name_ar,
      prog.name_en,
      prog.phase,
      prog.active ? 1 : 0,
      prog.created_at,
    );
  }

  const insertSession = db.prepare(`
    INSERT INTO sessions (id, program_id, name_ar, name_en, habit_cue_ar, habit_cue_en, days_json, reminder_times_json, target_minutes, short_ids_json, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const sess of DEMO_SESSIONS) {
    insertSession.run(
      sess.id,
      sess.program_id,
      sess.name_ar,
      sess.name_en,
      sess.habit_cue_ar,
      sess.habit_cue_en,
      JSON.stringify(sess.days_of_week),
      JSON.stringify(sess.reminder_times),
      sess.target_minutes,
      JSON.stringify(sess.short_version_exercise_ids),
      sess.order_index,
    );
  }

  const insertItem = db.prepare(`
    INSERT INTO session_items (id, session_id, exercise_id, phase, order_index, sets, reps, hold_sec, rest_sec, time_based_sec, side_mode, tempo_up, tempo_hold, tempo_down, notes_ar, notes_en, short_version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of DEMO_SESSION_ITEMS) {
    insertItem.run(
      item.id,
      item.session_id,
      item.exercise_id,
      item.phase,
      item.order_index,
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
  }
}

export function resetDatabase(db: DatabaseSync): void {
  db.exec(`
    DELETE FROM clinician_notes;
    DELETE FROM red_flags;
    DELETE FROM exercise_logs;
    DELETE FROM session_logs;
    DELETE FROM session_items;
    DELETE FROM sessions;
    DELETE FROM programs;
    DELETE FROM exercises;
    DELETE FROM alert_settings;
    DELETE FROM invite_tokens;
    DELETE FROM patients;
    DELETE FROM clinicians;
  `);
  seedDatabaseIfEmpty(db);
}
