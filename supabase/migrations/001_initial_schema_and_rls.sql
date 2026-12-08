-- Tamreenak (تمرينك) Initial Schema & Strict Row Level Security
-- Migration 001

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tables

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('therapist', 'patient')),
  name text NOT NULL,
  phone text,
  locale text NOT NULL CHECK (locale IN ('ar', 'en')) DEFAULT 'ar',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id uuid NOT NULL REFERENCES public.profiles(id),
  profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  phone text,
  locale text NOT NULL CHECK (locale IN ('ar', 'en')) DEFAULT 'ar',
  notes text NOT NULL DEFAULT '',
  whatsapp_number text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'Africa/Cairo',
  quiet_hours_start time NOT NULL DEFAULT '22:00',
  quiet_hours_end time NOT NULL DEFAULT '07:00',
  text_size text NOT NULL CHECK (text_size IN ('sm', 'md', 'lg')) DEFAULT 'sm',
  numeral_style text NOT NULL CHECK (numeral_style IN ('western', 'eastern')) DEFAULT 'western',
  consent_accepted_at timestamptz,
  start_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invite_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  therapist_id uuid NOT NULL REFERENCES public.profiles(id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  redeemed_at timestamptz,
  attempts int NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  created_by uuid REFERENCES public.profiles(id),
  name_ar text NOT NULL,
  name_en text NOT NULL,
  type text NOT NULL CHECK (type IN ('strength', 'band', 'stretch', 'mobility')),
  body_area text[] NOT NULL,
  steps_ar text[] NOT NULL,
  steps_en text[] NOT NULL,
  goal_ar text NOT NULL DEFAULT '',
  goal_en text NOT NULL DEFAULT '',
  muscles text[] NOT NULL,
  mistakes_ar text[] NOT NULL DEFAULT '{}',
  mistakes_en text[] NOT NULL DEFAULT '{}',
  breathing_ar text NOT NULL,
  breathing_en text NOT NULL,
  default_sets int NOT NULL DEFAULT 3,
  default_reps int NOT NULL DEFAULT 10,
  default_hold_sec int NOT NULL DEFAULT 3,
  default_rest_sec int NOT NULL DEFAULT 30,
  tempo text NOT NULL DEFAULT 'slow-3s',
  left_right boolean NOT NULL DEFAULT false,
  equipment text[] NOT NULL DEFAULT '{}',
  animation_json jsonb NOT NULL,
  video_url text,
  status text NOT NULL CHECK (status IN ('draft', 'reviewed')) DEFAULT 'draft',
  source_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE,
  therapist_id uuid NOT NULL REFERENCES public.profiles(id),
  is_template boolean NOT NULL DEFAULT false,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  phase int NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  habit_cue_ar text NOT NULL DEFAULT '',
  habit_cue_en text NOT NULL DEFAULT '',
  days_of_week int[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  reminder_times text[] NOT NULL DEFAULT '{"08:00"}',
  target_minutes int NOT NULL DEFAULT 5,
  short_version_exercise_ids uuid[] NOT NULL DEFAULT '{}',
  order_index int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.session_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id),
  order_index int NOT NULL,
  sets int NOT NULL,
  reps int NOT NULL,
  hold_sec int NOT NULL,
  rest_sec int NOT NULL,
  side text NOT NULL CHECK (side IN ('none', 'left', 'right', 'both', 'alternate')) DEFAULT 'none',
  duration_override_sec int,
  notes_ar text NOT NULL DEFAULT '',
  notes_en text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.session_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL CHECK (status IN ('completed', 'partial', 'skipped')),
  skip_reason text CHECK (skip_reason IN ('too_much_pain', 'no_time', 'forgot', 'dont_understand', 'other')),
  used_short_version boolean NOT NULL DEFAULT false,
  pain_score int CHECK (pain_score BETWEEN 0 AND 10),
  feeling text CHECK (feeling IN ('easier', 'same', 'harder')),
  note text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.exercise_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_log_id uuid NOT NULL REFERENCES public.session_logs(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id),
  sets_done int NOT NULL DEFAULT 0,
  reps_done int NOT NULL DEFAULT 0,
  stopped_reason text
);

CREATE TABLE IF NOT EXISTS public.red_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  session_log_id uuid REFERENCES public.session_logs(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('pain_increased', 'numbness_tingling', 'missed_3_days', 'high_pain_twice')),
  details text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_by_therapist boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.patient_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  therapist_id uuid NOT NULL REFERENCES public.profiles(id),
  direction text NOT NULL CHECK (direction IN ('patient_to_therapist', 'therapist_to_patient')),
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'in_app')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reminder_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  dispatch_date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('primary', 'nudge')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, session_id, dispatch_date, kind)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_patients_therapist ON public.patients(therapist_id);
CREATE INDEX IF NOT EXISTS idx_invite_tokens_patient ON public.invite_tokens(patient_id);
CREATE INDEX IF NOT EXISTS idx_programs_patient ON public.programs(patient_id);
CREATE INDEX IF NOT EXISTS idx_sessions_program ON public.sessions(program_id);
CREATE INDEX IF NOT EXISTS idx_session_items_session ON public.session_items(session_id);
CREATE INDEX IF NOT EXISTS idx_session_logs_patient ON public.session_logs(patient_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exercise_logs_session_log ON public.exercise_logs(session_log_id);
CREATE INDEX IF NOT EXISTS idx_red_flags_patient ON public.red_flags(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_patient_messages_patient ON public.patient_messages(patient_id, created_at);

-- 2. RLS Helper Functions

CREATE OR REPLACE FUNCTION public.is_self_patient(p_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients
    WHERE id = p_id AND profile_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_therapist_of(p_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients
    WHERE id = p_id AND therapist_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_therapist()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'therapist'
  );
$$;

CREATE OR REPLACE FUNCTION public.patient_therapist_id(p_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT therapist_id FROM public.patients
  WHERE id = p_id;
$$;

CREATE OR REPLACE FUNCTION public.update_patient_session_reminder_times(
  p_session_id uuid,
  p_reminder_times text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.sessions s
    JOIN public.programs p ON p.id = s.program_id
    WHERE s.id = p_session_id
      AND (
        public.is_self_patient(p.patient_id)
        OR (p.therapist_id = auth.uid() AND public.is_therapist())
      )
  ) THEN
    RAISE EXCEPTION 'Not authorized to update session reminder times'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  UPDATE public.sessions
  SET reminder_times = COALESCE(p_reminder_times, '{}')
  WHERE id = p_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_patient_session_reminder_times(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_patient_session_reminder_times(uuid, text[]) TO authenticated;

-- 3. Enable RLS on ALL tables

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.red_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_dispatches ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies

-- profiles
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.patients
      WHERE profile_id = profiles.id AND therapist_id = auth.uid()
    )
  );

CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY profiles_delete ON public.profiles
  FOR DELETE USING (id = auth.uid());

-- patients
CREATE POLICY patients_select ON public.patients
  FOR SELECT USING (profile_id = auth.uid() OR therapist_id = auth.uid());

CREATE POLICY patients_insert ON public.patients
  FOR INSERT WITH CHECK (therapist_id = auth.uid() AND public.is_therapist());

CREATE POLICY patients_update ON public.patients
  FOR UPDATE USING (profile_id = auth.uid() OR therapist_id = auth.uid())
  WITH CHECK (
    (therapist_id = auth.uid() AND public.is_therapist())
    OR (profile_id = auth.uid() AND therapist_id = public.patient_therapist_id(id))
  );

CREATE POLICY patients_delete ON public.patients
  FOR DELETE USING (profile_id = auth.uid() OR therapist_id = auth.uid());

-- invite_tokens (therapist only; patients redeem via service-role Edge Function)
CREATE POLICY invite_tokens_therapist_all ON public.invite_tokens
  FOR ALL USING (therapist_id = auth.uid() AND public.is_therapist())
  WITH CHECK (therapist_id = auth.uid() AND public.is_therapist());

-- exercises
CREATE POLICY exercises_select ON public.exercises
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (status = 'reviewed' OR public.is_therapist())
  );

CREATE POLICY exercises_insert ON public.exercises
  FOR INSERT WITH CHECK (public.is_therapist());

CREATE POLICY exercises_update ON public.exercises
  FOR UPDATE USING (public.is_therapist()) WITH CHECK (public.is_therapist());

-- programs
CREATE POLICY programs_select ON public.programs
  FOR SELECT USING (public.is_self_patient(patient_id) OR therapist_id = auth.uid());

CREATE POLICY programs_therapist_insert ON public.programs
  FOR INSERT WITH CHECK (therapist_id = auth.uid() AND public.is_therapist());

CREATE POLICY programs_therapist_update ON public.programs
  FOR UPDATE USING (therapist_id = auth.uid() AND public.is_therapist())
  WITH CHECK (therapist_id = auth.uid() AND public.is_therapist());

CREATE POLICY programs_therapist_delete ON public.programs
  FOR DELETE USING (therapist_id = auth.uid() AND public.is_therapist());

-- sessions
CREATE POLICY sessions_select ON public.sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_id
        AND (public.is_self_patient(p.patient_id) OR p.therapist_id = auth.uid())
    )
  );

CREATE POLICY sessions_therapist_write ON public.sessions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_id AND p.therapist_id = auth.uid() AND public.is_therapist()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_id AND p.therapist_id = auth.uid() AND public.is_therapist()
    )
  );

-- session_items
CREATE POLICY session_items_select ON public.session_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sessions s
      JOIN public.programs p ON p.id = s.program_id
      WHERE s.id = session_id
        AND (public.is_self_patient(p.patient_id) OR p.therapist_id = auth.uid())
    )
  );

CREATE POLICY session_items_therapist_write ON public.session_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.sessions s
      JOIN public.programs p ON p.id = s.program_id
      WHERE s.id = session_id AND p.therapist_id = auth.uid() AND public.is_therapist()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions s
      JOIN public.programs p ON p.id = s.program_id
      WHERE s.id = session_id AND p.therapist_id = auth.uid() AND public.is_therapist()
    )
  );

-- session_logs
CREATE POLICY session_logs_select ON public.session_logs
  FOR SELECT USING (public.is_self_patient(patient_id) OR public.is_therapist_of(patient_id));

CREATE POLICY session_logs_patient_insert ON public.session_logs
  FOR INSERT WITH CHECK (public.is_self_patient(patient_id));

CREATE POLICY session_logs_patient_update ON public.session_logs
  FOR UPDATE USING (public.is_self_patient(patient_id))
  WITH CHECK (public.is_self_patient(patient_id));

-- exercise_logs
CREATE POLICY exercise_logs_select ON public.exercise_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.session_logs sl
      WHERE sl.id = session_log_id
        AND (public.is_self_patient(sl.patient_id) OR public.is_therapist_of(sl.patient_id))
    )
  );

CREATE POLICY exercise_logs_patient_insert ON public.exercise_logs
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.session_logs sl
      WHERE sl.id = session_log_id AND public.is_self_patient(sl.patient_id)
    )
  );

CREATE POLICY exercise_logs_patient_update ON public.exercise_logs
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.session_logs sl
      WHERE sl.id = session_log_id AND public.is_self_patient(sl.patient_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.session_logs sl
      WHERE sl.id = session_log_id AND public.is_self_patient(sl.patient_id)
    )
  );

-- red_flags
CREATE POLICY red_flags_select ON public.red_flags
  FOR SELECT USING (public.is_self_patient(patient_id) OR public.is_therapist_of(patient_id));

CREATE POLICY red_flags_patient_insert ON public.red_flags
  FOR INSERT WITH CHECK (public.is_self_patient(patient_id));

CREATE POLICY red_flags_therapist_update ON public.red_flags
  FOR UPDATE USING (public.is_therapist_of(patient_id))
  WITH CHECK (public.is_therapist_of(patient_id));

-- push_subscriptions
CREATE POLICY push_subscriptions_select ON public.push_subscriptions
  FOR SELECT USING (public.is_self_patient(patient_id) OR public.is_therapist_of(patient_id));

CREATE POLICY push_subscriptions_patient_write ON public.push_subscriptions
  FOR ALL USING (public.is_self_patient(patient_id))
  WITH CHECK (public.is_self_patient(patient_id));

-- patient_messages
CREATE POLICY patient_messages_select ON public.patient_messages
  FOR SELECT USING (public.is_self_patient(patient_id) OR public.is_therapist_of(patient_id));

CREATE POLICY patient_messages_insert ON public.patient_messages
  FOR INSERT WITH CHECK (public.is_self_patient(patient_id) OR public.is_therapist_of(patient_id));

-- reminder_dispatches: RLS enabled with NO anon/authenticated policies (service_role only)

-- 5. Storage Bucket & Policies for exercise-videos

INSERT INTO storage.buckets (id, name, public)
VALUES ('exercise-videos', 'exercise-videos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY exercise_videos_authenticated_read ON storage.objects
  FOR SELECT USING (bucket_id = 'exercise-videos' AND auth.uid() IS NOT NULL);

CREATE POLICY exercise_videos_therapist_insert ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'exercise-videos' AND public.is_therapist());

CREATE POLICY exercise_videos_therapist_update ON storage.objects
  FOR UPDATE USING (bucket_id = 'exercise-videos' AND public.is_therapist())
  WITH CHECK (bucket_id = 'exercise-videos' AND public.is_therapist());

CREATE POLICY exercise_videos_therapist_delete ON storage.objects
  FOR DELETE USING (bucket_id = 'exercise-videos' AND public.is_therapist());
