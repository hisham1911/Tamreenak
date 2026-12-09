import type { Exercise } from '@tamreenak/core';
import { createDefaultPose } from '../rigSolver.ts';
import type { ExerciseAnimationSpec, RigMuscleId } from '../types.ts';
import { ALL_OTHER_POSES } from './allPoses.ts';
import {
  G4_BIRD_DOG_SPEC,
  G5_GLUTE_BRIDGE_SPEC,
  HERO_POSES,
  M1_LUMBAR_ROTATION_SPEC,
} from './heroPoses.ts';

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

function mapZonesToRigMuscles(exercise: Exercise): RigMuscleId[] {
  const result = new Set<RigMuscleId>();
  for (const m of [...exercise.primary_muscles, ...exercise.secondary_muscles]) {
    switch (m.zone) {
      case 'abs':
      case 'deep_core':
      case 'obliques':
        result.add('abs');
        break;
      case 'lower_back':
        result.add('lower_back');
        break;
      case 'glute_max':
        result.add('glutes');
        break;
      case 'glute_med':
        result.add('outer_hip');
        break;
      case 'hip_flexors':
        result.add('hip_flexors');
        break;
      case 'neck_front':
      case 'neck_back':
        result.add('neck');
        break;
      case 'upper_traps':
        result.add('upper_traps');
        break;
      case 'mid_back':
        result.add('upper_back');
        break;
      case 'front_shoulders':
      case 'rear_shoulders':
        result.add('shoulders');
        break;
      case 'chest':
        result.add('chest');
        break;
      default:
        break;
    }
  }
  return Array.from(result);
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
    muscles: mapZonesToRigMuscles(exercise),
    keyframes: [
      { name: 'start', durationMs: 0, easing: 'easeInOut', pose: defaultPose },
      { name: 'peak', durationMs: 2500, holdMs: 3000, easing: 'easeInOut', pose: defaultPose },
      { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: defaultPose },
    ],
    status: exercise.content_status,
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
