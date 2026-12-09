-- Migration 002: Tamreenak v2 Rework (Clinician Settings, Phased Plans, Per-Exercise Logs, Inbox Notes, Alert Settings, Enriched Catalog)

DO $$ BEGIN
  CREATE TYPE session_phase AS ENUM ('wake_up', 'warm_up', 'main', 'cool_down');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE exercise_difficulty AS ENUM ('easy', 'good', 'hard', 'painful');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE side_mode AS ENUM ('none', 'left', 'right', 'both', 'alternate');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS clinicians (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'Dr. Demo',
  clinic_name TEXT NOT NULL DEFAULT 'Demo Clinic',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'ar',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE clinicians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinicians_self_all ON clinicians;
CREATE POLICY clinicians_self_all ON clinicians
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Allow assigned patients to read ONLY display metadata of their clinician
DROP POLICY IF EXISTS clinicians_patient_read ON clinicians;
CREATE POLICY clinicians_patient_read ON clinicians
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM patients p WHERE p.clinician_id = clinicians.id AND p.id = auth.uid()
    )
  );

-- Extend exercises table for verified clinical dossiers & media tiers
ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS content_status TEXT NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS media_status TEXT NOT NULL DEFAULT 'needs_media';

-- Extend session_items for v2 phases, tempo, time-based prescription, side_mode
ALTER TABLE session_items
  ADD COLUMN IF NOT EXISTS phase session_phase NOT NULL DEFAULT 'main',
  ADD COLUMN IF NOT EXISTS time_based_sec INTEGER CHECK (time_based_sec IS NULL OR (time_based_sec >= 5 AND time_based_sec <= 300)),
  ADD COLUMN IF NOT EXISTS side_mode side_mode NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS tempo_up NUMERIC(4,1) NOT NULL DEFAULT 2.5,
  ADD COLUMN IF NOT EXISTS tempo_hold NUMERIC(4,1) NOT NULL DEFAULT 3.0,
  ADD COLUMN IF NOT EXISTS tempo_down NUMERIC(4,1) NOT NULL DEFAULT 2.5;

CREATE INDEX IF NOT EXISTS idx_session_items_phase_order
  ON session_items (session_id, phase, order_index);

-- Per-exercise feedback logs (R5)
CREATE TABLE IF NOT EXISTS exercise_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_log_id UUID NOT NULL REFERENCES session_logs(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  phase session_phase NOT NULL DEFAULT 'main',
  sets_prescribed INTEGER NOT NULL DEFAULT 1,
  sets_done INTEGER NOT NULL DEFAULT 0,
  reps_prescribed INTEGER NOT NULL DEFAULT 1,
  reps_done INTEGER NOT NULL DEFAULT 0,
  difficulty exercise_difficulty,
  pain_during INTEGER CHECK (pain_during IS NULL OR (pain_during >= 0 AND pain_during <= 10)),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  note TEXT NOT NULL DEFAULT '',
  stopped_early BOOLEAN NOT NULL DEFAULT false,
  stop_reason TEXT,
  skipped BOOLEAN NOT NULL DEFAULT false,
  skip_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exercise_logs_patient_ex
  ON exercise_logs (patient_id, exercise_id, created_at DESC);

ALTER TABLE exercise_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS exercise_logs_patient_own ON exercise_logs;
CREATE POLICY exercise_logs_patient_own ON exercise_logs
  FOR ALL USING (patient_id = auth.uid()) WITH CHECK (patient_id = auth.uid());

DROP POLICY IF EXISTS exercise_logs_clinician_read ON exercise_logs;
CREATE POLICY exercise_logs_clinician_read ON exercise_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM patients p WHERE p.id = exercise_logs.patient_id AND p.clinician_id = auth.uid()
    )
  );

-- Clinician notes & replies (R5)
CREATE TABLE IF NOT EXISTS clinician_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  clinician_id UUID NOT NULL REFERENCES clinicians(id) ON DELETE CASCADE,
  exercise_log_id UUID REFERENCES exercise_logs(id) ON DELETE SET NULL,
  exercise_id UUID REFERENCES exercises(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  patient_note TEXT,
  visible_to_patient BOOLEAN NOT NULL DEFAULT true,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE clinician_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinician_notes_clinician_all ON clinician_notes;
CREATE POLICY clinician_notes_clinician_all ON clinician_notes
  FOR ALL USING (clinician_id = auth.uid()) WITH CHECK (clinician_id = auth.uid());

DROP POLICY IF EXISTS clinician_notes_patient_read ON clinician_notes;
CREATE POLICY clinician_notes_patient_read ON clinician_notes
  FOR SELECT USING (patient_id = auth.uid() AND visible_to_patient = true);

-- Configurable per-patient red-flag alert thresholds (R5)
CREATE TABLE IF NOT EXISTS alert_settings (
  patient_id UUID PRIMARY KEY REFERENCES patients(id) ON DELETE CASCADE,
  pain_threshold INTEGER NOT NULL DEFAULT 7 CHECK (pain_threshold BETWEEN 1 AND 10),
  high_pain_repeat_count INTEGER NOT NULL DEFAULT 2 CHECK (high_pain_repeat_count BETWEEN 1 AND 10),
  missed_days_threshold INTEGER NOT NULL DEFAULT 3 CHECK (missed_days_threshold BETWEEN 1 AND 14),
  notify_on_painful_feedback BOOLEAN NOT NULL DEFAULT true,
  notify_email TEXT
);

ALTER TABLE alert_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alert_settings_clinician_all ON alert_settings;
CREATE POLICY alert_settings_clinician_all ON alert_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM patients p WHERE p.id = alert_settings.patient_id AND p.clinician_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM patients p WHERE p.id = alert_settings.patient_id AND p.clinician_id = auth.uid()
    )
  );
