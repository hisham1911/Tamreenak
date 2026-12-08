export type MuscleId =
  | 'abs'
  | 'lower_back'
  | 'glutes'
  | 'hip_flexors'
  | 'neck'
  | 'upper_traps'
  | 'upper_back'
  | 'shoulders'
  | 'chest'
  | 'outer_hip';

export type UserRole = 'therapist' | 'patient';
export type Locale = 'ar' | 'en';
export type NumeralStyle = 'western' | 'eastern';
export type TextSizePreset = 'sm' | 'md' | 'lg';
export type ThemeMode = 'light' | 'dark' | 'system';

export type ExerciseType = 'strength' | 'band' | 'stretch' | 'mobility';
export type BodyArea =
  'lower_back' | 'pelvis' | 'hip' | 'core' | 'upper_back' | 'shoulder' | 'neck' | 'chest';

export type EquipmentType = 'none' | 'mat' | 'bed' | 'elastic_band' | 'wall' | 'chair';
export type ExerciseSide = 'none' | 'left' | 'right' | 'both' | 'alternate';
export type ApprovalStatus = 'draft' | 'reviewed';

export type SessionLogStatus = 'completed' | 'partial' | 'skipped';
export type SkipReason = 'too_much_pain' | 'no_time' | 'forgot' | 'dont_understand' | 'other';
export type FeelingScore = 'easier' | 'same' | 'harder';
export type RedFlagType =
  'pain_increased' | 'numbness_tingling' | 'missed_3_days' | 'high_pain_twice';
export type MessageDirection = 'patient_to_therapist' | 'therapist_to_patient';
export type MessageChannel = 'whatsapp' | 'in_app';

export interface Profile {
  id: string;
  role: UserRole;
  name: string;
  phone: string | null;
  locale: Locale;
  created_at: string;
}

export interface Patient {
  id: string;
  therapist_id: string;
  profile_id: string | null;
  name: string;
  phone: string | null;
  locale: Locale;
  notes: string;
  whatsapp_number: string;
  timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  text_size: TextSizePreset;
  numeral_style: NumeralStyle;
  consent_accepted_at: string | null;
  start_date: string;
  created_at: string;
}

export interface InviteToken {
  id: string;
  patient_id: string;
  therapist_id: string;
  token_hash: string;
  /** Stored only locally in dev/local IndexedDB demo for copy-link preview; null in Supabase responses */
  preview_token?: string | null;
  expires_at: string;
  revoked_at: string | null;
  redeemed_at: string | null;
  attempts: number;
  last_attempt_at: string | null;
  created_at: string;
}

export interface Exercise {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  type: ExerciseType;
  body_area: BodyArea[];
  steps_ar: string[];
  steps_en: string[];
  goal_ar: string;
  goal_en: string;
  muscles: MuscleId[];
  mistakes_ar: string[];
  mistakes_en: string[];
  breathing_ar: string;
  breathing_en: string;
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  tempo: string;
  left_right: boolean;
  equipment: EquipmentType[];
  animation_json: string;
  video_url: string | null;
  status: ApprovalStatus;
  source_notes: string;
  created_at: string;
  updated_at: string;
}

export interface Program {
  id: string;
  patient_id: string | null;
  therapist_id: string;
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
  order_index: number;
  sets: number;
  reps: number;
  hold_sec: number;
  rest_sec: number;
  side: ExerciseSide;
  duration_override_sec: number | null;
  notes_ar: string;
  notes_en: string;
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
  exercise_id: string;
  sets_done: number;
  reps_done: number;
  stopped_reason: string | null;
}

export interface RedFlag {
  id: string;
  patient_id: string;
  session_log_id: string | null;
  type: RedFlagType;
  details: string;
  created_at: string;
  seen_by_therapist: boolean;
}

export interface PushSubscriptionRecord {
  id: string;
  patient_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}

export interface PatientMessage {
  id: string;
  patient_id: string;
  therapist_id: string;
  direction: MessageDirection;
  channel: MessageChannel;
  body: string;
  created_at: string;
}

export interface UserPreferences {
  locale: Locale;
  numeral_style: NumeralStyle;
  text_size: TextSizePreset;
  theme: ThemeMode;
  sound_enabled: boolean;
  voice_enabled: boolean;
  vibration_enabled: boolean;
  pin_hash: string | null;
  install_guide_dismissed: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
}

export interface SessionWithItems extends Session {
  items: Array<SessionItem & { exercise: Exercise }>;
}

export interface ProgramBundle {
  program: Program;
  sessions: SessionWithItems[];
}

export interface PatientSummary {
  patient: Patient;
  adherence_7d_pct: number;
  last_pain_score: number | null;
  last_active_at: string | null;
  unseen_red_flags_count: number;
  active_program_name_ar: string | null;
  active_program_name_en: string | null;
}

export interface PatientDataExport {
  exported_at: string;
  patient: Patient;
  programs: ProgramBundle[];
  session_logs: SessionLog[];
  exercise_logs: ExerciseLog[];
  red_flags: RedFlag[];
  messages: PatientMessage[];
}
