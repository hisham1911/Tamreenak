import { z } from 'zod';
import { SESSION_PHASES } from './phases.ts';

export const sessionPhaseSchema = z.enum(SESSION_PHASES);
export const localeSchema = z.enum(['ar', 'en']);
export const numeralStyleSchema = z.enum(['western', 'eastern']);
export const textSizeSchema = z.enum(['sm', 'md', 'lg']);
export const sideModeSchema = z.enum(['none', 'left', 'right', 'both', 'alternate']);
export const exerciseDifficultySchema = z.enum(['easy', 'good', 'hard', 'painful']);

export const muscleZoneSchema = z.enum([
  'neck_front',
  'neck_back',
  'upper_traps',
  'mid_back',
  'lower_back',
  'chest',
  'front_shoulders',
  'rear_shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'deep_core',
  'obliques',
  'hip_flexors',
  'glute_max',
  'glute_med',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
]);

export const sessionItemInputSchema = z.object({
  id: z.string().optional(),
  exercise_id: z.string().min(1),
  phase: sessionPhaseSchema,
  order_index: z.number().int().min(0),
  sets: z.number().int().min(1).max(10),
  reps: z.number().int().min(1).max(50),
  hold_sec: z.number().int().min(0).max(120).default(3),
  rest_sec: z.number().int().min(0).max(300).default(30),
  time_based_sec: z.number().int().min(5).max(300).nullable().default(null),
  side_mode: sideModeSchema.default('none'),
  tempo_up: z.number().min(1).max(15).default(2.5),
  tempo_hold: z.number().min(0).max(60).default(3),
  tempo_down: z.number().min(1).max(15).default(2.5),
  notes_ar: z.string().default(''),
  notes_en: z.string().default(''),
  short_version: z.boolean().default(false),
});

export const exerciseLogInputSchema = z.object({
  session_log_id: z.string().min(1),
  exercise_id: z.string().min(1),
  phase: sessionPhaseSchema,
  sets_prescribed: z.number().int().min(0),
  sets_done: z.number().int().min(0),
  reps_prescribed: z.number().int().min(0),
  reps_done: z.number().int().min(0),
  difficulty: exerciseDifficultySchema.nullable(),
  pain_during: z.number().int().min(0).max(10).nullable(),
  tags: z.array(z.string()).max(10),
  note: z.string().max(1000),
  stopped_early: z.boolean(),
  stop_reason: z.string().nullable(),
  skipped: z.boolean(),
  skip_reason: z.string().nullable(),
});

export const alertSettingsSchema = z.object({
  patient_id: z.string().min(1),
  pain_threshold: z.number().int().min(1).max(10),
  high_pain_repeat_count: z.number().int().min(1).max(10),
  missed_days_threshold: z.number().int().min(1).max(30),
  notify_on_painful_feedback: z.boolean(),
  notify_email: z.string().email().nullable(),
});
