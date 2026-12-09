import type { ExerciseAnimationSpec, RigPose } from '../types.ts';

const SUPINE_BENT_START: RigPose = {
  rootX: 146,
  rootY: 176,
  pelvisTilt: -90,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: -8,
  shoulderL: 8,
  elbowL: -4,
  shoulderR: 10,
  elbowR: -4,
  hipL: -43.35,
  kneeL: 100.95,
  ankleL: 32.4,
  hipR: -43.35,
  kneeR: 100.95,
  ankleR: 32.4,
  spineTwist: 0,
};

const GLUTE_BRIDGE_PEAK: RigPose = {
  rootX: 143.24,
  rootY: 159.98,
  pelvisTilt: -109.5,
  torsoBend: 0,
  neckAngle: 8,
  headTilt: 8,
  shoulderL: 27,
  elbowL: -4,
  shoulderR: 28,
  elbowR: -4,
  hipL: 0,
  kneeL: 86.2,
  ankleL: 23.3,
  hipR: 0,
  kneeR: 86.2,
  ankleR: 23.3,
  spineTwist: 0,
};

/**
 * G5: Glute Bridge (رفع الحوض)
 * Supine bent-knee start -> peak lifts pelvis smoothly until shoulders, hips, and knees
 * form a clean straight line with feet anchored and shoulders grounded -> slow controlled return.
 */
export const G5_GLUTE_BRIDGE_SPEC: ExerciseAnimationSpec = {
  id: 'G5',
  camera: 'side',
  prop: 'mat',
  anchor: 'feet',
  muscles: ['glutes', 'lower_back'],
  arrow: { x1: 143, y1: 146, x2: 143, y2: 122 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: SUPINE_BENT_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: GLUTE_BRIDGE_PEAK,
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: SUPINE_BENT_START },
  ],
  status: 'reviewed',
};

/**
 * M1: Lumbar Rotation (دوران الوسط)
 * Supine bent-knee start on bed -> both knees rotate together smoothly right (-1),
 * pass through center (0), rotate left (+1), and return while shoulders stay flat on bed.
 */
export const M1_LUMBAR_ROTATION_SPEC: ExerciseAnimationSpec = {
  id: 'M1',
  camera: 'side',
  prop: 'bed',
  anchor: 'hips',
  muscles: ['lower_back', 'abs'],
  arrow: { x1: 158, y1: 126, x2: 188, y2: 136, curved: true },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: SUPINE_BENT_START },
    {
      name: 'peak',
      durationMs: 1800,
      holdMs: 1500,
      easing: 'easeInOut',
      pose: { ...SUPINE_BENT_START, spineTwist: -1 },
    },
    {
      name: 'mid',
      durationMs: 1500,
      easing: 'easeInOut',
      pose: { ...SUPINE_BENT_START, spineTwist: 0 },
    },
    {
      name: 'peak',
      durationMs: 1800,
      holdMs: 1500,
      easing: 'easeInOut',
      pose: { ...SUPINE_BENT_START, spineTwist: 1 },
    },
    {
      name: 'return',
      durationMs: 1500,
      easing: 'easeInOut',
      pose: { ...SUPINE_BENT_START, spineTwist: 0 },
    },
  ],
  status: 'reviewed',
};

const QUADRUPED_START: RigPose = {
  rootX: 136,
  rootY: 143,
  pelvisTilt: 87,
  torsoBend: 0,
  neckAngle: 12,
  headTilt: 5,
  shoulderL: -87,
  elbowL: 0,
  shoulderR: -87,
  elbowR: 0,
  hipL: -87,
  kneeL: 90,
  ankleL: -90,
  hipR: -87,
  kneeR: 90,
  ankleR: -90,
  spineTwist: 0,
};

const BIRD_DOG_PEAK: RigPose = {
  ...QUADRUPED_START,
  shoulderL: -177,
  elbowL: 0,
  hipR: 3,
  kneeR: 0,
  ankleR: 0,
};

/**
 * G4: Bird Dog (تمرين الذراع والركبة المعاكسة)
 * Quadruped on mat -> opposite arm extends forward and opposite leg extends backward
 * in a level horizontal line with steady trunk and grounded support hand & knee.
 */
export const G4_BIRD_DOG_SPEC: ExerciseAnimationSpec = {
  id: 'G4',
  camera: 'side',
  prop: 'mat',
  anchor: 'hands_and_knees',
  muscles: ['abs', 'lower_back', 'glutes'],
  arrow: { x1: 214, y1: 124, x2: 244, y2: 124 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: QUADRUPED_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: BIRD_DOG_PEAK,
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: QUADRUPED_START },
  ],
  status: 'reviewed',
};

export const HERO_POSES: Record<string, ExerciseAnimationSpec> = {
  G5: G5_GLUTE_BRIDGE_SPEC,
  M1: M1_LUMBAR_ROTATION_SPEC,
  G4: G4_BIRD_DOG_SPEC,
};
