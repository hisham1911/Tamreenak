import type { ExerciseAnimationSpec, RigPose } from '../types.ts';

const SUPINE_BENT_BASE: RigPose = {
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

const STANDING_FRONT_BASE: RigPose = {
  rootX: 160,
  rootY: 110,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: 0,
  shoulderL: 8,
  elbowL: -6,
  shoulderR: 8,
  elbowR: -6,
  hipL: 5,
  kneeL: -5,
  ankleL: 0,
  hipR: 5,
  kneeR: -5,
  ankleR: 0,
  spineTwist: 0,
};

/** M2: Bridging (In-Bed) — same biomechanics as G5 on bed prop */
export const M2_BRIDGING_BED_SPEC: ExerciseAnimationSpec = {
  id: 'M2',
  camera: 'side',
  prop: 'bed',
  anchor: 'feet',
  muscles: ['glutes', 'lower_back'],
  arrow: { x1: 143, y1: 146, x2: 143, y2: 122 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: SUPINE_BENT_BASE },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...SUPINE_BENT_BASE,
        rootX: 143.24,
        rootY: 159.98,
        pelvisTilt: -109.5,
        neckAngle: 8,
        headTilt: 8,
        shoulderL: 27,
        shoulderR: 28,
        hipL: 0,
        kneeL: 86.2,
        ankleL: 23.3,
        hipR: 0,
        kneeR: 86.2,
        ankleR: 23.3,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: SUPINE_BENT_BASE },
  ],
  status: 'reviewed',
};

/** G1: Abdominal Bracing — supine bent-knee, steady trunk with gentle abdominal draw-in */
export const G1_ABDOMINAL_BRACING_SPEC: ExerciseAnimationSpec = {
  id: 'G1',
  camera: 'side',
  prop: 'mat',
  anchor: 'hips',
  muscles: ['abs', 'lower_back'],
  arrow: { x1: 128, y1: 146, x2: 128, y2: 164 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: SUPINE_BENT_BASE },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...SUPINE_BENT_BASE,
        pelvisTilt: -88,
        torsoBend: -2,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: SUPINE_BENT_BASE },
  ],
  status: 'reviewed',
};

/** G2: Pelvic Tilting — natural lumbar curve -> gentle posterior pelvic tilt pressing lower back to mat */
const G2_START: RigPose = {
  ...SUPINE_BENT_BASE,
  pelvisTilt: -93,
  torsoBend: 3,
};

export const G2_PELVIC_TILTING_SPEC: ExerciseAnimationSpec = {
  id: 'G2',
  camera: 'side',
  prop: 'mat',
  anchor: 'hips',
  muscles: ['abs', 'lower_back'],
  arrow: { x1: 146, y1: 154, x2: 136, y2: 168, curved: true },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: G2_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...SUPINE_BENT_BASE,
        pelvisTilt: -84,
        torsoBend: -6,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: G2_START },
  ],
  status: 'reviewed',
};

/** G3: Cat-Camel — quadruped spinal flexion (Cat) and gentle extension (Camel) */
const G3_NEUTRAL: RigPose = {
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

export const G3_CAT_CAMEL_SPEC: ExerciseAnimationSpec = {
  id: 'G3',
  camera: 'side',
  prop: 'mat',
  anchor: 'hands_and_knees',
  muscles: ['lower_back', 'upper_back'],
  arrow: { x1: 160, y1: 128, x2: 160, y2: 106 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: G3_NEUTRAL },
    {
      name: 'peak',
      durationMs: 2000,
      holdMs: 1500,
      easing: 'easeInOut',
      pose: {
        ...G3_NEUTRAL,
        pelvisTilt: 65,
        torsoBend: 32.65,
        neckAngle: 28,
        headTilt: 22,
        shoulderL: -97.65,
        shoulderR: -97.65,
        hipL: -65,
        hipR: -65,
      },
    },
    {
      name: 'peak',
      durationMs: 2200,
      holdMs: 1500,
      easing: 'easeInOut',
      pose: {
        ...G3_NEUTRAL,
        pelvisTilt: 105,
        torsoBend: -27,
        neckAngle: -22,
        headTilt: -15,
        shoulderL: -78,
        shoulderR: -78,
        hipL: -105,
        hipR: -105,
      },
    },
    { name: 'return', durationMs: 2000, easing: 'easeInOut', pose: G3_NEUTRAL },
  ],
  status: 'reviewed',
};

/** G6: Chin Tuck — seated upright on chair, straight posterior head/neck glide, 5s hold */
const G6_START: RigPose = {
  rootX: 148,
  rootY: 145,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 16,
  headTilt: -14,
  shoulderL: -30,
  elbowL: -50,
  shoulderR: -30,
  elbowR: -50,
  hipL: -90,
  kneeL: 90,
  ankleL: 0,
  hipR: -90,
  kneeR: 90,
  ankleR: 0,
  spineTwist: 0,
};

export const G6_CHIN_TUCK_SPEC: ExerciseAnimationSpec = {
  id: 'G6',
  camera: 'side',
  prop: 'chair',
  anchor: 'hips',
  muscles: ['neck'],
  arrow: { x1: 174, y1: 78, x2: 154, y2: 78 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: G6_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 5000,
      easing: 'easeInOut',
      pose: {
        ...G6_START,
        neckAngle: -6,
        headTilt: 6,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: G6_START },
  ],
  status: 'reviewed',
};

/** B1: Resistance Band Row — standing upright pulling neon-green band back toward torso */
const B1_START: RigPose = {
  rootX: 146,
  rootY: 110,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: 0,
  shoulderL: -82,
  elbowL: -6,
  shoulderR: -80,
  elbowR: -8,
  hipL: 0,
  kneeL: 0,
  ankleL: 0,
  hipR: 0,
  kneeR: 0,
  ankleR: 0,
  spineTwist: 0,
};

export const B1_BAND_ROW_SPEC: ExerciseAnimationSpec = {
  id: 'B1',
  camera: 'side',
  prop: 'none',
  anchor: 'feet',
  muscles: ['upper_back', 'shoulders'],
  arrow: { x1: 204, y1: 98, x2: 170, y2: 98 },
  bandAttachment: { from: 'handL', to: 'anchorWall', restLength: 88 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: B1_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...B1_START,
        shoulderL: 24,
        elbowL: -108,
        shoulderR: 22,
        elbowR: -106,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: B1_START },
  ],
  status: 'reviewed',
};

/** B2: Band Shoulder External Rotation — front view, elbow bent 90 deg at side rotating outward */
const B2_START: RigPose = {
  ...STANDING_FRONT_BASE,
  shoulderL: 5,
  elbowL: -20,
  shoulderR: -4,
  elbowR: -78,
};

export const B2_EXTERNAL_ROTATION_SPEC: ExerciseAnimationSpec = {
  id: 'B2',
  camera: 'front',
  prop: 'none',
  anchor: 'feet',
  muscles: ['shoulders'],
  arrow: { x1: 166, y1: 124, x2: 198, y2: 124, curved: true },
  bandAttachment: { from: 'handL', to: 'handR', restLength: 24 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: B2_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...B2_START,
        elbowR: 88,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: B2_START },
  ],
  status: 'reviewed',
};

/** B3: Band Pull Apart — front view, hands at chest height pulling band wide to the sides */
const B3_START: RigPose = {
  ...STANDING_FRONT_BASE,
  shoulderL: 55,
  elbowL: -125,
  shoulderR: 55,
  elbowR: -125,
};

export const B3_BAND_PULL_APART_SPEC: ExerciseAnimationSpec = {
  id: 'B3',
  camera: 'front',
  prop: 'none',
  anchor: 'feet',
  muscles: ['shoulders', 'upper_back'],
  arrow: { x1: 180, y1: 92, x2: 214, y2: 92 },
  bandAttachment: { from: 'handL', to: 'handR', restLength: 26 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: B3_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...B3_START,
        shoulderL: 90,
        elbowL: 0,
        shoulderR: 90,
        elbowR: 0,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: B3_START },
  ],
  status: 'reviewed',
};

/** B4: Banded Clamshell — side-lying on mat, band around thighs, top knee lifting with steady pelvis */
const B4_START: RigPose = {
  rootX: 140,
  rootY: 176,
  pelvisTilt: -90,
  torsoBend: 0,
  neckAngle: -6,
  headTilt: -8,
  shoulderL: 16,
  elbowL: -65,
  shoulderR: -50,
  elbowR: -70,
  hipL: -34,
  kneeL: 68,
  ankleL: 56,
  hipR: -34,
  kneeR: 68,
  ankleR: 56,
  spineTwist: 0,
};

export const B4_BANDED_CLAMSHELL_SPEC: ExerciseAnimationSpec = {
  id: 'B4',
  camera: 'front',
  prop: 'mat',
  anchor: 'pelvis_side',
  muscles: ['outer_hip', 'glutes'],
  arrow: { x1: 174, y1: 154, x2: 174, y2: 128, curved: true },
  bandAttachment: { from: 'thighL', to: 'thighR', restLength: 6 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: B4_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 3000,
      easing: 'easeInOut',
      pose: {
        ...B4_START,
        hipL: -62,
        kneeL: 112,
        ankleL: 40,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: B4_START },
  ],
  status: 'reviewed',
};

/** S1: Hip Flexor Stretch — half-kneeling side view, gentle forward hip shift, 12s hold */
const S1_START: RigPose = {
  rootX: 152,
  rootY: 146,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: 0,
  shoulderL: -8,
  elbowL: -14,
  shoulderR: 6,
  elbowR: -10,
  hipL: -90,
  kneeL: 90,
  ankleL: 0,
  hipR: 0,
  kneeR: 90,
  ankleR: -90,
  spineTwist: 0,
};

export const S1_HIP_FLEXOR_STRETCH_SPEC: ExerciseAnimationSpec = {
  id: 'S1',
  camera: 'side',
  prop: 'mat',
  anchor: 'feet',
  muscles: ['hip_flexors'],
  arrow: { x1: 146, y1: 132, x2: 174, y2: 132 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: S1_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 12000,
      easing: 'easeInOut',
      pose: {
        ...S1_START,
        hipL: -102,
        kneeL: 102,
        hipR: 18,
        kneeR: 72,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: S1_START },
  ],
  status: 'reviewed',
};

/** S2: Pectoral Stretch, Push Against Wall — hands on wall at shoulder height, gentle forward lean */
const S2_START: RigPose = {
  rootX: 204,
  rootY: 110,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: 0,
  shoulderL: -85,
  elbowL: -16,
  shoulderR: -85,
  elbowR: -16,
  hipL: 0,
  kneeL: 0,
  ankleL: 0,
  hipR: 0,
  kneeR: 0,
  ankleR: 0,
  spineTwist: 0,
};

export const S2_PECTORAL_WALL_STRETCH_SPEC: ExerciseAnimationSpec = {
  id: 'S2',
  camera: 'side',
  prop: 'wall',
  anchor: 'feet',
  muscles: ['chest', 'shoulders'],
  arrow: { x1: 210, y1: 98, x2: 236, y2: 98 },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: S2_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 12000,
      easing: 'easeInOut',
      pose: {
        ...S2_START,
        pelvisTilt: 12,
        shoulderL: -94,
        elbowL: -42,
        shoulderR: -94,
        elbowR: -42,
        hipL: -12,
        hipR: -12,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: S2_START },
  ],
  status: 'reviewed',
};

/** S3: Upper Trapezius Stretch — front view, gentle lateral head tilt with opposite shoulder low */
export const S3_UPPER_TRAP_STRETCH_SPEC: ExerciseAnimationSpec = {
  id: 'S3',
  camera: 'front',
  prop: 'none',
  anchor: 'feet',
  muscles: ['upper_traps', 'neck'],
  arrow: { x1: 162, y1: 42, x2: 184, y2: 56, curved: true },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: STANDING_FRONT_BASE },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 12000,
      easing: 'easeInOut',
      pose: {
        ...STANDING_FRONT_BASE,
        neckAngle: 15,
        headTilt: 14,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: STANDING_FRONT_BASE },
  ],
  status: 'reviewed',
};

/** S4: Gentle Thoracic Rotation — front seated on chair, arms crossed on chest, upper torso twist */
const S4_START: RigPose = {
  rootX: 160,
  rootY: 142,
  pelvisTilt: 0,
  torsoBend: 0,
  neckAngle: 0,
  headTilt: 0,
  shoulderL: 28,
  elbowL: -115,
  shoulderR: 28,
  elbowR: -115,
  hipL: 85,
  kneeL: -100,
  ankleL: 0,
  hipR: 85,
  kneeR: -100,
  ankleR: 0,
  spineTwist: 0,
};

export const S4_THORACIC_ROTATION_SPEC: ExerciseAnimationSpec = {
  id: 'S4',
  camera: 'front',
  prop: 'chair',
  anchor: 'hips',
  muscles: ['upper_back'],
  arrow: { x1: 144, y1: 92, x2: 176, y2: 92, curved: true },
  keyframes: [
    { name: 'start', durationMs: 0, easing: 'easeInOut', pose: S4_START },
    {
      name: 'peak',
      durationMs: 2500,
      holdMs: 12000,
      easing: 'easeInOut',
      pose: {
        ...S4_START,
        spineTwist: -0.9,
      },
    },
    { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: S4_START },
  ],
  status: 'reviewed',
};

export const ALL_OTHER_POSES: Record<string, ExerciseAnimationSpec> = {
  M2: M2_BRIDGING_BED_SPEC,
  G1: G1_ABDOMINAL_BRACING_SPEC,
  G2: G2_PELVIC_TILTING_SPEC,
  G3: G3_CAT_CAMEL_SPEC,
  G6: G6_CHIN_TUCK_SPEC,
  B1: B1_BAND_ROW_SPEC,
  B2: B2_EXTERNAL_ROTATION_SPEC,
  B3: B3_BAND_PULL_APART_SPEC,
  B4: B4_BANDED_CLAMSHELL_SPEC,
  S1: S1_HIP_FLEXOR_STRETCH_SPEC,
  S2: S2_PECTORAL_WALL_STRETCH_SPEC,
  S3: S3_UPPER_TRAP_STRETCH_SPEC,
  S4: S4_THORACIC_ROTATION_SPEC,
};
