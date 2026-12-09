import type { SessionPhase } from './phases.ts';

export type Role = 'clinician' | 'patient';
export type Locale = 'ar' | 'en';
export type NumeralStyle = 'western' | 'eastern';
export type TextSize = 'sm' | 'md' | 'lg';
export type ThemePreference = 'light' | 'dark' | 'system';

export type ExerciseType = 'strength' | 'band' | 'stretch' | 'mobility';
export type BodyArea = 'lower_back' | 'pelvis' | 'neck' | 'shoulder' | 'thoracic' | 'hip';
export type EquipmentType = 'none' | 'mat' | 'bed' | 'wall' | 'chair' | 'elastic_band';
export type SideMode = 'none' | 'left' | 'right' | 'both' | 'alternate';

export type ContentStatus = 'draft' | 'reviewed';
export type MediaStatus = 'needs_media' | 'has_media' | 'reviewed_media';
export type MediaTier = 'video' | 'frame_pair' | 'svg_rig' | 'placeholder';

export type SessionLogStatus = 'completed' | 'partial' | 'skipped';
export type SkipReason = 'too_much_pain' | 'no_time' | 'forgot' | 'dont_understand' | 'other';
export type FeelingScore = 'easier' | 'same' | 'harder';
export type ExerciseDifficulty = 'easy' | 'good' | 'hard' | 'painful';
export type RedFlagType =
  'pain_increased' | 'numbness_tingling' | 'missed_3_days' | 'high_pain_twice' | 'painful_exercise';

export type MuscleZoneId =
  | 'neck_front'
  | 'neck_back'
  | 'upper_traps'
  | 'mid_back'
  | 'lower_back'
  | 'chest'
  | 'front_shoulders'
  | 'rear_shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'deep_core'
  | 'obliques'
  | 'hip_flexors'
  | 'glute_max'
  | 'glute_med'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export interface MuscleTarget {
  name_en: string;
  name_ar: string;
  zone: MuscleZoneId;
  is_deep?: boolean;
}

export interface ExerciseMistake {
  title_ar: string;
  title_en: string;
  explanation_ar: string;
  explanation_en: string;
}

export interface ExerciseSource {
  title: string;
  publisher: string;
  url: string;
  accessed_at: string;
}

export interface ExerciseYouTube {
  url: string | null;
  title: string | null;
  channel: string | null;
  duration: string | null;
  language: Locale | null;
  why_chosen: string;
  differences: string;
  verified_at: string | null;
  status: 'verified' | 'UNVERIFIED';
  search_queries: string[];
}

export interface ExerciseMedia {
  tier: MediaTier;
  video_mp4: string | null;
  video_webm: string | null;
  poster_webp: string | null;
  thumb_webp: string | null;
  frame_start: string | null;
  frame_peak: string | null;
  frame_alt: string | null;
  status: MediaStatus;
}

export interface ClinicianProfile {
  id: string;
  email: string;
  display_name: string;
  clinic_name: string;
  whatsapp_number: string;
  locale: Locale;
  created_at: string;
}

export interface Patient {
  id: string;
  clinician_id: string;
  name: string;
  phone: string | null;
  locale: Locale;
  notes: string;
  whatsapp_number: string;
  timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  text_size: TextSize;
  numeral_style: NumeralStyle;
  consent_accepted_at: string | null;
  start_date: string;
  created_at: string;
}

export interface InviteToken {
  id: string;
  patient_id: string;
  clinician_id: string;
  token_hash: string;
  preview_token?: string | null;
  expires_at: string;
  revoked_at: string | null;
  redeemed_at: string | null;
  attempts: number;
  created_at: string;
}

export interface Exercise {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  type: ExerciseType;
  body_area: BodyArea[];
  suggested_phases: SessionPhase[];
  primary_muscles: MuscleTarget[];
  secondary_muscles: MuscleTarget[];
  steps_ar: string[];
  steps_en: string[];
  goal_ar: string;
  goal_en: string;
  mistakes: ExerciseMistake[];
  breathing_ar: string;
  breathing_en: string;
  safety_ar: string;
  safety_en: string;
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  default_tempo_up: number;
  default_tempo_hold: number;
  default_tempo_down: number;
  default_time_based_sec: number | null;
  left_right: boolean;
  equipment: EquipmentType[];
  media: ExerciseMedia;
  youtube: ExerciseYouTube;
  sources: ExerciseSource[];
  discrepancies: string[];
  animation_json: string;
  content_status: ContentStatus;
  media_status: MediaStatus;
  source_notes: string;
  created_by: string | null;
}

export interface Program {
  id: string;
  patient_id: string | null;
  clinician_id: string;
  is_template: boolean;
  name_ar: string;
  name_en: string;
  phase: number;
  active: boolean;
  created_at: string;
}

export interface Session {
  id: string;
  program_id: string;
  name_ar: string;
  name_en: string;
  habit_cue_ar: string;
  habit_cue_en: string;
  days_of_week: number[];
  reminder_times: string[];
  target_minutes: number;
  short_version_exercise_ids: string[];
  order_index: number;
}

export interface SessionItem {
  id: string;
  session_id: string;
  exercise_id: string;
  phase: SessionPhase;
  order_index: number;
  sets: number;
  reps: number;
  hold_sec: number;
  rest_sec: number;
  time_based_sec: number | null;
  side_mode: SideMode;
  tempo_up: number;
  tempo_hold: number;
  tempo_down: number;
  notes_ar: string;
  notes_en: string;
  short_version: boolean;
}

export interface SessionItemWithExercise extends SessionItem {
  exercise: Exercise;
}

export interface SessionWithItems extends Session {
  items: SessionItemWithExercise[];
}

export interface ProgramBundle {
  program: Program;
  sessions: SessionWithItems[];
}

export interface SessionLog {
  id: string;
  patient_id: string;
  session_id: string;
  started_at: string;
  completed_at: string | null;
  status: SessionLogStatus;
  skip_reason: SkipReason | null;
  used_short_version: boolean;
  pain_score: number | null;
  feeling: FeelingScore | null;
  note: string;
}

export interface ExerciseLog {
  id: string;
  session_log_id: string;
  patient_id: string;
  exercise_id: string;
  phase: SessionPhase;
  sets_prescribed: number;
  sets_done: number;
  reps_prescribed: number;
  reps_done: number;
  difficulty: ExerciseDifficulty | null;
  pain_during: number | null;
  tags: string[];
  note: string;
  stopped_early: boolean;
  stop_reason: string | null;
  skipped: boolean;
  skip_reason: string | null;
  created_at: string;
}

export interface RedFlag {
  id: string;
  patient_id: string;
  session_log_id: string | null;
  type: RedFlagType;
  details: string;
  created_at: string;
  seen_by_clinician: boolean;
}

export interface ClinicianNote {
  id: string;
  patient_id: string;
  clinician_id: string;
  exercise_log_id: string | null;
  exercise_id: string | null;
  body: string;
  patient_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AlertSettings {
  patient_id: string;
  pain_threshold: number;
  high_pain_repeat_count: number;
  missed_days_threshold: number;
  notify_on_painful_feedback: boolean;
  notify_email: string | null;
}

export interface PatientPreferences {
  locale: Locale;
  numeral_style: NumeralStyle;
  text_size: TextSize;
  theme: ThemePreference;
  sound_enabled: boolean;
  voice_enabled: boolean;
  vibration_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  pin_hash: string | null;
}

export interface PatientDoctorSummary {
  display_name: string;
  clinic_name: string;
  whatsapp_number: string;
}

export interface PatientProfileBundle {
  patient: Patient;
  doctor: PatientDoctorSummary;
  preferences: PatientPreferences;
  latest_doctor_notes: ClinicianNote[];
}

export interface PatientSummary {
  patient: Patient;
  adherence_7d_pct: number;
  adherence_30d_pct: number;
  last_pain_score: number | null;
  last_active_at: string | null;
  unseen_red_flags_count: number;
  needs_attention: boolean;
  active_program_name_ar: string | null;
  active_program_name_en: string | null;
}

export interface ExerciseAnalyticsRow {
  exercise_id: string;
  code: string;
  name_ar: string;
  name_en: string;
  phase: SessionPhase;
  prescribed_sets: number;
  prescribed_reps: number;
  times_done: number;
  total_sets_done: number;
  total_reps_done: number;
  avg_difficulty_score: number | null;
  avg_pain: number | null;
  pain_trend: number[];
  pain_rising: boolean;
  skipped_count: number;
  stopped_early_count: number;
  last_note: string | null;
  last_logged_at: string | null;
}
