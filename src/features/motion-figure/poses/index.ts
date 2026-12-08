import type { Exercise } from '@/types/domain';
import { createDefaultPose } from '../rigSolver';
import type { ExerciseAnimationSpec } from '../types';
import { ALL_OTHER_POSES } from './allPoses';
import {
  G4_BIRD_DOG_SPEC,
  G5_GLUTE_BRIDGE_SPEC,
  HERO_POSES,
  M1_LUMBAR_ROTATION_SPEC,
} from './heroPoses';

export {
  ALL_OTHER_POSES,
  G4_BIRD_DOG_SPEC,
  G5_GLUTE_BRIDGE_SPEC,
  HERO_POSES,
  M1_LUMBAR_ROTATION_SPEC,
};

export const ALL_EXERCISE_POSES: Record<string, ExerciseAnimationSpec> = {
  ...HERO_POSES,
  ...ALL_OTHER_POSES,
};

export function getExercisePoseSpec(code: string): ExerciseAnimationSpec | null {
  return ALL_EXERCISE_POSES[code] ?? null;
}

function createFallbackSpec(exercise: Exercise): ExerciseAnimationSpec {
  const defaultPose = createDefaultPose();
  return {
    id: exercise.code,
    camera: 'side',
    prop: exercise.equipment.includes('bed')
      ? 'bed'
      : exercise.equipment.includes('mat')
        ? 'mat'
        : exercise.equipment.includes('wall')
          ? 'wall'
          : exercise.equipment.includes('chair')
            ? 'chair'
            : 'none',
    anchor: 'hips',
    muscles: exercise.muscles,
    keyframes: [
      { name: 'start', durationMs: 0, easing: 'easeInOut', pose: defaultPose },
      { name: 'peak', durationMs: 2500, holdMs: 3000, easing: 'easeInOut', pose: defaultPose },
      { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: defaultPose },
    ],
    status: exercise.status,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function resolveExerciseAnimationSpec(exercise: Exercise): ExerciseAnimationSpec {
  const curated = ALL_EXERCISE_POSES[exercise.code];
  if (curated) {
    return curated;
  }

  try {
    const parsed: unknown = JSON.parse(exercise.animation_json);
    if (
      isRecord(parsed) &&
      typeof parsed.id === 'string' &&
      Array.isArray(parsed.keyframes) &&
      parsed.keyframes.length > 0
    ) {
      return parsed as unknown as ExerciseAnimationSpec;
    }
  } catch {
    // Fallback below
  }

  return createFallbackSpec(exercise);
}
