import { ALL_EXERCISE_POSES } from '@/features/motion-figure/poses';
import type {
  BodyArea,
  EquipmentType,
  Exercise,
  ExerciseSide,
  ExerciseType,
  InviteToken,
  MuscleId,
  Patient,
  Profile,
  Program,
  Session,
  SessionItem,
} from '@/types/domain';
import { GLOBAL_BREATHING } from './guidance.seed';

export const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const DEMO_THERAPIST_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_PATIENT_ID = '00000000-0000-4000-8000-000000000002';
export const DEMO_PATIENT_PROFILE_ID = '00000000-0000-4000-8000-000000000003';
export const DEMO_INVITE_ID = '00000000-0000-4000-8000-000000000010';
export const DEMO_INVITE_CODE = 'TAMREENAK-DEMO';
export const DEMO_INVITE_TOKEN_HASH =
  '7297e4f425b9cd5ee610a133b4dac4bf2d09cee7f05e16e5fabc73ff6a201d4b';

export const DEMO_THERAPIST_NAME_AR = 'أ. علياء السيد — مركز فيزيو كير (تجريبي)';
export const DEMO_THERAPIST_NAME_EN = 'Aliaa El-Sayed, PT — PhysioCare Center (Demo)';
export const DEMO_PATIENT_NAME_AR = 'أحمد المنصور';
export const DEMO_PATIENT_NAME_EN = 'Demo Patient';
export const DEMO_WHATSAPP_NUMBER = '+201000000000';

export const EXERCISE_IDS = {
  M1: '00000000-0000-4000-8100-000000000001',
  M2: '00000000-0000-4000-8100-000000000002',
  G1: '00000000-0000-4000-8100-000000000003',
  G2: '00000000-0000-4000-8100-000000000004',
  G3: '00000000-0000-4000-8100-000000000005',
  G4: '00000000-0000-4000-8100-000000000006',
  G5: '00000000-0000-4000-8100-000000000007',
  G6: '00000000-0000-4000-8100-000000000008',
  B1: '00000000-0000-4000-8100-000000000009',
  B2: '00000000-0000-4000-8100-000000000010',
  B3: '00000000-0000-4000-8100-000000000011',
  B4: '00000000-0000-4000-8100-000000000012',
  S1: '00000000-0000-4000-8100-000000000013',
  S2: '00000000-0000-4000-8100-000000000014',
  S3: '00000000-0000-4000-8100-000000000015',
  S4: '00000000-0000-4000-8100-000000000016',
} as const;

interface DraftPoseConfig {
  code: string;
  camera: 'side' | 'front';
  prop: 'none' | 'mat' | 'bed' | 'wall' | 'chair';
  anchor: 'hips' | 'feet' | 'hands_and_knees' | 'pelvis_side';
  muscles: MuscleId[];
  holdMs: number;
  pelvisTilt: number;
  peakPelvisTilt: number;
  torsoBend?: number;
  peakTorsoBend?: number;
  spineTwist?: number;
  peakSpineTwist?: number;
}

function buildDraftAnimationJson(cfg: DraftPoseConfig): string {
  const basePose = {
    rootX: 160,
    rootY: 145,
    pelvisTilt: cfg.pelvisTilt,
    torsoBend: cfg.torsoBend ?? 0,
    neckAngle: 0,
    headTilt: 0,
    shoulderL: 20,
    elbowL: 15,
    shoulderR: 20,
    elbowR: 15,
    hipL: -45,
    kneeL: 90,
    ankleL: 0,
    hipR: -45,
    kneeR: 90,
    ankleR: 0,
    spineTwist: cfg.spineTwist ?? 0,
  };

  const peakPose = {
    ...basePose,
    pelvisTilt: cfg.peakPelvisTilt,
    torsoBend: cfg.peakTorsoBend ?? cfg.torsoBend ?? 0,
    spineTwist: cfg.peakSpineTwist ?? cfg.spineTwist ?? 0,
  };

  return JSON.stringify({
    id: cfg.code,
    camera: cfg.camera,
    prop: cfg.prop,
    anchor: cfg.anchor,
    muscles: cfg.muscles,
    keyframes: [
      { name: 'start', durationMs: 0, easing: 'easeInOut', pose: basePose },
      { name: 'peak', durationMs: 2500, holdMs: cfg.holdMs, easing: 'easeInOut', pose: peakPose },
      { name: 'return', durationMs: 2500, easing: 'easeInOut', pose: basePose },
    ],
    status: 'draft',
  });
}

interface ExerciseSeedInput {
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
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  left_right: boolean;
  equipment: EquipmentType[];
  source_notes: string;
  pose: DraftPoseConfig;
}

function createExerciseRecord(input: ExerciseSeedInput): Exercise {
  const curatedSpec = ALL_EXERCISE_POSES[input.code];
  return {
    id: input.id,
    code: input.code,
    name_ar: input.name_ar,
    name_en: input.name_en,
    type: input.type,
    body_area: input.body_area,
    steps_ar: input.steps_ar,
    steps_en: input.steps_en,
    goal_ar: input.goal_ar,
    goal_en: input.goal_en,
    muscles: input.muscles,
    mistakes_ar: ['TODO_THERAPIST_REVIEW'],
    mistakes_en: ['TODO_THERAPIST_REVIEW'],
    breathing_ar: GLOBAL_BREATHING.ar,
    breathing_en: GLOBAL_BREATHING.en,
    default_sets: input.default_sets,
    default_reps: input.default_reps,
    default_hold_sec: input.default_hold_sec,
    default_rest_sec: input.default_rest_sec,
    tempo: 'slow-3s',
    left_right: input.left_right,
    equipment: input.equipment,
    animation_json: curatedSpec ? JSON.stringify(curatedSpec) : buildDraftAnimationJson(input.pose),
    video_url: null,
    status: curatedSpec ? curatedSpec.status : 'draft',
    source_notes: input.source_notes,
    created_at: SEED_TIMESTAMP,
    updated_at: SEED_TIMESTAMP,
  };
}

export const EXERCISES_SEED: Exercise[] = [
  createExerciseRecord({
    id: EXERCISE_IDS.M1,
    code: 'M1',
    name_ar: 'دوران الوسط',
    name_en: 'Lumbar Rotation',
    type: 'mobility',
    body_area: ['lower_back', 'pelvis'],
    steps_ar: [
      'استلقِ على ظهرك في السرير مع ثني الركبتين.',
      'حرّك الركبتين معاً ببطء إلى اليمين ثم إلى اليسار مع إبقاء الكتفين ثابتين.',
    ],
    steps_en: [
      'Lie on your back in bed and bend both knees.',
      'Move both knees together slowly to the right and to the left while keeping shoulders flat.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['lower_back', 'abs'],
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['bed'],
    source_notes:
      'PhysioCare Morning In-Bed Routine + Lumbar rotations sheet. left_right=false (symmetric bilateral cycle). TODO_THERAPIST_REVIEW: unauthored goal, common mistakes, and 5-minute total routine vs per-exercise duration ambiguity.',
    pose: {
      code: 'M1',
      camera: 'side',
      prop: 'bed',
      anchor: 'hips',
      muscles: ['lower_back', 'abs'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -90,
      spineTwist: 0,
      peakSpineTwist: 1,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.M2,
    code: 'M2',
    name_ar: 'الجسر (في السرير)',
    name_en: 'Bridging (In-Bed)',
    type: 'mobility',
    body_area: ['lower_back', 'pelvis', 'hip'],
    steps_ar: [
      'بعد تمرين دوران الوسط (في السرير)، حافظ على ثني الركبتين.',
      'ارفع الحوض لأعلى مثل الجسر، ثم انزل ببطء.',
    ],
    steps_en: [
      'After Lumbar Rotation (while in bed), keep both knees bent.',
      'Lift the pelvis up like a bridge, then lower slowly.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['glutes', 'lower_back'],
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['bed'],
    source_notes:
      'PhysioCare Morning In-Bed Routine (same movement as G5 Glute Bridge). TODO_THERAPIST_REVIEW: unauthored separate goal, common mistakes, and 5-minute total routine vs per-exercise duration ambiguity.',
    pose: {
      code: 'M2',
      camera: 'side',
      prop: 'bed',
      anchor: 'hips',
      muscles: ['glutes', 'lower_back'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -72,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G1,
    code: 'G1',
    name_ar: 'تنشيط عضلات البطن',
    name_en: 'Abdominal Bracing',
    type: 'strength',
    body_area: ['core', 'lower_back'],
    steps_ar: [
      'استلقِ على ظهرك مع ثني الركبتين.',
      'اسحب عضلات البطن للداخل بلطف مع التنفس الطبيعي والحفاظ على ثبات الجذع.',
    ],
    steps_en: [
      'Lie on your back with knees bent.',
      'Draw the abdominal muscles gently inward while breathing normally. Keep the trunk still.',
    ],
    goal_ar: 'تقوية عضلات البطن العميقة وتحسين ثبات أسفل الظهر.',
    goal_en: 'Strengthen deep abdominals and improve lower-back stability.',
    muscles: ['abs', 'lower_back'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #1. TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G1',
      camera: 'side',
      prop: 'mat',
      anchor: 'hips',
      muscles: ['abs', 'lower_back'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -90,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G2,
    code: 'G2',
    name_ar: 'تحريك الحوض',
    name_en: 'Pelvic Tilting',
    type: 'mobility',
    body_area: ['pelvis', 'lower_back'],
    steps_ar: [
      'استلقِ على ظهرك مع ثني الركبتين.',
      'قم بإمالة الحوض بلطف للأسفل (لملامسة أسفل الظهر للأرض)، ثم عد للوضع الطبيعي.',
    ],
    steps_en: [
      'Lie on your back with knees bent.',
      'Tilt the pelvis gently so the lower back presses to the floor, then return to the natural curve.',
    ],
    goal_ar: 'تحسين حركة الحوض والتحكم في أسفل الظهر.',
    goal_en: 'Improve pelvic and lower-back control.',
    muscles: ['abs', 'lower_back'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #2. TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G2',
      camera: 'side',
      prop: 'mat',
      anchor: 'hips',
      muscles: ['abs', 'lower_back'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -82,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G3,
    code: 'G3',
    name_ar: 'حركة القطة والجمل',
    name_en: 'Cat-Camel',
    type: 'mobility',
    body_area: ['lower_back', 'upper_back'],
    steps_ar: [
      'من وضع الارتكاز على اليدين والركبتين، ارفع الظهر لأعلى مع ثني الرأس.',
      'اخفض الظهر للأسفل مع رفع الرأس والصدر.',
    ],
    steps_en: [
      'On hands and knees, round the back upward and tuck the chin.',
      'Lower the back and lift the head and chest.',
    ],
    goal_ar: 'تحسين مرونة حركة العمود الفقري.',
    goal_en: 'Improve spinal mobility.',
    muscles: ['lower_back', 'upper_back'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #3. TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G3',
      camera: 'side',
      prop: 'mat',
      anchor: 'hands_and_knees',
      muscles: ['lower_back', 'upper_back'],
      holdMs: 3000,
      pelvisTilt: 0,
      peakPelvisTilt: 15,
      torsoBend: 0,
      peakTorsoBend: 25,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G4,
    code: 'G4',
    name_ar: 'تمرين الذراع والركبة المعاكسة',
    name_en: 'Bird Dog',
    type: 'strength',
    body_area: ['core', 'lower_back', 'pelvis'],
    steps_ar: [
      'من وضع الارتكاز على اليدين والركبتين، مد الذراع اليمنى للأمام مع الرجل اليسرى للخلف.',
      'حافظ على ثبات الحوض والجذع، ثم عد وبدّل الجانبين.',
    ],
    steps_en: [
      'On hands and knees, extend one arm forward and the opposite leg backward.',
      'Keep the trunk and pelvis steady, return, and alternate sides.',
    ],
    goal_ar: 'تقوية عضلات الجذع وتحسين التوازن والتحكم الحركي.',
    goal_en: 'Strengthen the trunk, improve balance and motor control.',
    muscles: ['abs', 'lower_back', 'glutes'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: true,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #4 (OCR fixes: الركبة, بدّل). TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G4',
      camera: 'side',
      prop: 'mat',
      anchor: 'hands_and_knees',
      muscles: ['abs', 'lower_back', 'glutes'],
      holdMs: 3000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G5,
    code: 'G5',
    name_ar: 'رفع الحوض (الجسر)',
    name_en: 'Glute Bridge',
    type: 'strength',
    body_area: ['hip', 'pelvis', 'lower_back'],
    steps_ar: [
      'استلقِ على ظهرك مع ثني الركبتين.',
      'ارفع الحوض حتى يصبح الجسم في خط مستقيم من الكتفين إلى الركبتين، ثم انزل ببطء.',
    ],
    steps_en: [
      'Lie on your back with knees bent.',
      'Lift the hips until shoulders, hips, and knees form a straight line. Lower slowly.',
    ],
    goal_ar: 'تقوية عضلات الأرداف والحوض وتحسين ثبات أسفل الظهر.',
    goal_en: 'Strengthen buttocks and pelvis, stabilise lower back.',
    muscles: ['glutes', 'lower_back'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #5 (OCR fix: ببطء). TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G5',
      camera: 'side',
      prop: 'mat',
      anchor: 'hips',
      muscles: ['glutes', 'lower_back'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -72,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.G6,
    code: 'G6',
    name_ar: 'إرجاع الذقن للخلف',
    name_en: 'Chin Tuck',
    type: 'strength',
    body_area: ['neck'],
    steps_ar: ['اجلس أو قف بوضع مستقيم.', 'اسحب الذقن للخلف دون خفض الرأس، واثبت 5 ثوانٍ ثم استرخِ.'],
    steps_en: [
      'Sit or stand upright.',
      'Pull the chin straight back without lowering the head. Hold 5 seconds, then relax.',
    ],
    goal_ar: 'تقوية عضلات الرقبة العميقة وتحسين وضع الرأس.',
    goal_en: 'Strengthen deep neck muscles, improve head posture.',
    muscles: ['neck'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 5,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['none'],
    source_notes:
      'PhysioCare Strengthening & Mobility sheet #6. TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'G6',
      camera: 'side',
      prop: 'none',
      anchor: 'feet',
      muscles: ['neck'],
      holdMs: 5000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.B1,
    code: 'B1',
    name_ar: 'سحب الشريط للظهر',
    name_en: 'Resistance Band Row',
    type: 'band',
    body_area: ['upper_back', 'shoulder'],
    steps_ar: ['اجلس أو قف مستقيماً.', 'أمسك الشريط المطاطي واسحبه نحو الجسم مع تقريب لوحي الكتف.'],
    steps_en: [
      'Sit or stand upright.',
      'Hold the elastic band and pull toward the body, bringing the shoulder blades together.',
    ],
    goal_ar: 'تقوية عضلات منتصف الظهر وتحسين الكتفين.',
    goal_en: 'Strengthen mid-back and shoulders.',
    muscles: ['upper_back', 'shoulders'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes:
      'PhysioCare Elastic Band sheet #7 (OCR fixes: الشريط المطاطي, نحو, لوحي الكتف). TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'B1',
      camera: 'side',
      prop: 'none',
      anchor: 'feet',
      muscles: ['upper_back', 'shoulders'],
      holdMs: 3000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.B2,
    code: 'B2',
    name_ar: 'الدوران الخارجي للكتف',
    name_en: 'Band Shoulder External Rotation',
    type: 'band',
    body_area: ['shoulder'],
    steps_ar: [
      'ثبّت الشريط بجانبك، والكوع ملاصق للجسم بزاوية 90 درجة.',
      'حرّك الساعد للخارج ضد مقاومة الشريط ببطء، ثم عد ببطء.',
    ],
    steps_en: [
      'Fix the band at your side with the elbow beside the body bent 90 degrees.',
      'Rotate the forearm outward against the band slowly, then return slowly.',
    ],
    goal_ar: 'تقوية عضلات الكفة المدورة وتحسين ثبات مفصل الكتف.',
    goal_en: 'Strengthen the rotator-cuff muscles, improve shoulder stability.',
    muscles: ['shoulders'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes:
      'PhysioCare Elastic Band sheet #8 (OCR fix: ببطء). TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'B2',
      camera: 'front',
      prop: 'none',
      anchor: 'feet',
      muscles: ['shoulders'],
      holdMs: 3000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.B3,
    code: 'B3',
    name_ar: 'فتح الشريط أمام الصدر',
    name_en: 'Band Pull Apart',
    type: 'band',
    body_area: ['shoulder', 'upper_back'],
    steps_ar: [
      'أمسك الشريط باليدين أمام الصدر.',
      'اسحب الشريط للخارج حتى تتباعد اليدان وتنفتح الذراعان للجانبين.',
    ],
    steps_en: [
      'Hold the band in both hands at chest height.',
      'Pull it outward until the arms open to the sides.',
    ],
    goal_ar: 'تقوية عضلات الكتف الخلفية والجزء العلوي من الظهر وتحسين الوضعية.',
    goal_en: 'Strengthen rear shoulders and upper back, improve posture.',
    muscles: ['shoulders', 'upper_back'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes:
      'PhysioCare Elastic Band sheet #9 (OCR fix: تتباعد اليدان للجانبين). TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'B3',
      camera: 'front',
      prop: 'none',
      anchor: 'feet',
      muscles: ['shoulders', 'upper_back'],
      holdMs: 3000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.B4,
    code: 'B4',
    name_ar: 'فتح الركبة مع الشريط',
    name_en: 'Banded Clamshell',
    type: 'band',
    body_area: ['hip', 'pelvis'],
    steps_ar: [
      'استلقِ على جانبك مع ثني الركبتين، وضع الشريط حول الفخذين.',
      'ارفع الركبة العلوية لأعلى دون تحريك الحوض، ثم أنزلها.',
    ],
    steps_en: [
      'Lie on your side with knees bent and the band around the thighs.',
      'Lift the top knee without moving the pelvis, then lower.',
    ],
    goal_ar: 'تقوية عضلات الورك الجانبية وتحسين ثبات الحوض.',
    goal_en: 'Strengthen the side hip muscles, improve pelvic stability.',
    muscles: ['outer_hip', 'glutes'],
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    left_right: true,
    equipment: ['mat', 'elastic_band'],
    source_notes: 'PhysioCare Elastic Band sheet #10. TODO_THERAPIST_REVIEW: common mistakes.',
    pose: {
      code: 'B4',
      camera: 'front',
      prop: 'mat',
      anchor: 'pelvis_side',
      muscles: ['outer_hip', 'glutes'],
      holdMs: 3000,
      pelvisTilt: -90,
      peakPelvisTilt: -90,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.S1,
    code: 'S1',
    name_ar: 'إطالة العضلات الأمامية للحوض',
    name_en: 'Hip Flexor Stretch',
    type: 'stretch',
    body_area: ['hip', 'pelvis'],
    steps_ar: [
      'من وضع نصف ركوع، ادفع الحوض للأمام برفق.',
      'استمر حتى تشعر بإطالة في مقدمة الفخذ والحوض.',
    ],
    steps_en: [
      'Start in a half-kneeling position.',
      'Push the hips forward gently until a stretch is felt in the front of the thigh and hip.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['hip_flexors'],
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    left_right: true,
    equipment: ['mat'],
    source_notes:
      'PhysioCare Stretching sheet #1 (OCR fixes: نصف ركوع، حتى تشعر، مقدمة الفخذ). TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    pose: {
      code: 'S1',
      camera: 'side',
      prop: 'mat',
      anchor: 'feet',
      muscles: ['hip_flexors'],
      holdMs: 12000,
      pelvisTilt: 0,
      peakPelvisTilt: 8,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.S2,
    code: 'S2',
    name_ar: 'إطالة عضلات الصدر (الدفع على الحائط)',
    name_en: 'Pectoral Stretch, Push Against Wall',
    type: 'stretch',
    body_area: ['chest', 'shoulder'],
    steps_ar: [
      'ضع كلتا اليدين على الحائط بمستوى الكتفين.',
      'ادفع الجسم للأمام برفق حتى تشعر بإطالة في عضلات الصدر.',
    ],
    steps_en: [
      'Place both hands on a wall at shoulder height.',
      'Lean the body forward gently until a stretch is felt in the chest muscles.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['chest', 'shoulders'],
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    left_right: false,
    equipment: ['wall'],
    source_notes:
      'PhysioCare Stretching sheet #2. TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    pose: {
      code: 'S2',
      camera: 'side',
      prop: 'wall',
      anchor: 'feet',
      muscles: ['chest', 'shoulders'],
      holdMs: 12000,
      pelvisTilt: 0,
      peakPelvisTilt: 10,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.S3,
    code: 'S3',
    name_ar: 'إطالة العضلة شبه المنحرفة العلوية',
    name_en: 'Upper Trapezius Stretch',
    type: 'stretch',
    body_area: ['neck', 'shoulder'],
    steps_ar: [
      'أمل الرأس برفق نحو أحد الجانبين مع إبقاء الكتف الآخر مسترخياً ومنخفضاً.',
      'كرر على الجانب الآخر.',
    ],
    steps_en: [
      'Tilt the head sideways toward one shoulder while keeping the other shoulder relaxed and low.',
      'Repeat on the other side.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['upper_traps', 'neck'],
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    left_right: true,
    equipment: ['none'],
    source_notes:
      'PhysioCare Stretching sheet #3 (OCR fix: إبقاء). TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    pose: {
      code: 'S3',
      camera: 'front',
      prop: 'none',
      anchor: 'feet',
      muscles: ['upper_traps', 'neck'],
      holdMs: 12000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
    },
  }),
  createExerciseRecord({
    id: EXERCISE_IDS.S4,
    code: 'S4',
    name_ar: 'الدوران اللطيف للجزء العلوي من الظهر',
    name_en: 'Gentle Thoracic Rotation',
    type: 'stretch',
    body_area: ['upper_back'],
    steps_ar: [
      'اجلس بوضع مستقيم مع تقاطع الذراعين على الصدر.',
      'لف الجزء العلوي من الجسم برفق إلى أحد الجانبين، ثم عد وكرر على الجانب الآخر.',
    ],
    steps_en: [
      'Sit upright with arms crossed on chest.',
      'Rotate the upper body gently to one side, return, and repeat on the other side.',
    ],
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    muscles: ['upper_back'],
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    left_right: true,
    equipment: ['chair'],
    source_notes:
      'PhysioCare Stretching sheet #4. TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    pose: {
      code: 'S4',
      camera: 'front',
      prop: 'chair',
      anchor: 'hips',
      muscles: ['upper_back'],
      holdMs: 12000,
      pelvisTilt: 0,
      peakPelvisTilt: 0,
      spineTwist: 0,
      peakSpineTwist: 1,
    },
  }),
];

export const DEMO_THERAPIST_PROFILE: Profile = {
  id: DEMO_THERAPIST_ID,
  role: 'therapist',
  name: DEMO_THERAPIST_NAME_AR,
  phone: null,
  locale: 'ar',
  created_at: SEED_TIMESTAMP,
};

export const DEMO_PATIENT_PROFILE: Profile = {
  id: DEMO_PATIENT_PROFILE_ID,
  role: 'patient',
  name: DEMO_PATIENT_NAME_AR,
  phone: null,
  locale: 'ar',
  created_at: SEED_TIMESTAMP,
};

export const DEMO_PATIENT: Patient = {
  id: DEMO_PATIENT_ID,
  therapist_id: DEMO_THERAPIST_ID,
  profile_id: DEMO_PATIENT_PROFILE_ID,
  name: DEMO_PATIENT_NAME_AR,
  phone: null,
  locale: 'ar',
  notes: 'Demo patient — Lower back, pelvis, shoulder & neck home rehab program',
  whatsapp_number: DEMO_WHATSAPP_NUMBER,
  timezone: 'Africa/Cairo',
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  text_size: 'sm',
  numeral_style: 'western',
  consent_accepted_at: null,
  start_date: '2026-01-01',
  created_at: SEED_TIMESTAMP,
};

export const DEMO_INVITE_TOKEN: InviteToken = {
  id: DEMO_INVITE_ID,
  patient_id: DEMO_PATIENT_ID,
  therapist_id: DEMO_THERAPIST_ID,
  token_hash: DEMO_INVITE_TOKEN_HASH,
  preview_token: DEMO_INVITE_CODE,
  expires_at: '2030-12-31T23:59:59.000Z',
  revoked_at: null,
  redeemed_at: null,
  attempts: 0,
  last_attempt_at: null,
  created_at: SEED_TIMESTAMP,
};

export const DEMO_PROGRAM_IDS = {
  ACTIVE: '00000000-0000-4000-8200-000000000001',
  TEMPLATE_MORNING: '00000000-0000-4000-8200-000000000101',
  TEMPLATE_FULL: '00000000-0000-4000-8200-000000000102',
} as const;

export const DEMO_SESSION_IDS = {
  MORNING: '00000000-0000-4000-8300-000000000001',
  DAILY: '00000000-0000-4000-8300-000000000002',
  TPL_MORNING: '00000000-0000-4000-8300-000000000101',
  TPL_DAILY: '00000000-0000-4000-8300-000000000102',
} as const;

export const DEMO_PROGRAMS: Program[] = [
  {
    id: DEMO_PROGRAM_IDS.ACTIVE,
    patient_id: DEMO_PATIENT_ID,
    therapist_id: DEMO_THERAPIST_ID,
    is_template: false,
    name_ar: 'البرنامج العلاجي الأساسي — المرحلة الأولى',
    name_en: 'Core Rehab Program — Phase 1',
    phase: 1,
    active: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: DEMO_PROGRAM_IDS.TEMPLATE_MORNING,
    patient_id: null,
    therapist_id: DEMO_THERAPIST_ID,
    is_template: true,
    name_ar: 'قالب روتين الصباح في السرير',
    name_en: 'Morning In-Bed Routine Template',
    phase: 1,
    active: false,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: DEMO_PROGRAM_IDS.TEMPLATE_FULL,
    patient_id: null,
    therapist_id: DEMO_THERAPIST_ID,
    is_template: true,
    name_ar: 'قالب آلام أسفل الظهر والرقبة الكامل',
    name_en: 'Full Lower-Back & Neck Program Template',
    phase: 1,
    active: false,
    created_at: SEED_TIMESTAMP,
  },
];

export const DEMO_SESSIONS: Session[] = [
  {
    id: DEMO_SESSION_IDS.MORNING,
    program_id: DEMO_PROGRAM_IDS.ACTIVE,
    name_ar: 'روتين الصباح في السرير',
    name_en: 'Morning In-Bed Routine',
    habit_cue_ar: 'قبل أن تنهض من السرير: 5 دقائق هادئة',
    habit_cue_en: 'Before you get up: 5 calm minutes',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['07:30'],
    target_minutes: 5,
    short_version_exercise_ids: [EXERCISE_IDS.M1],
    order_index: 0,
  },
  {
    id: DEMO_SESSION_IDS.DAILY,
    program_id: DEMO_PROGRAM_IDS.ACTIVE,
    name_ar: 'البرنامج اليومي',
    name_en: 'Daily Rehab Program',
    habit_cue_ar: 'وقت الهدوء المسائي: تحرّك ببطء وتحكم',
    habit_cue_en: 'Evening calm time: move slowly with control',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['18:00'],
    target_minutes: 25,
    short_version_exercise_ids: [EXERCISE_IDS.G2, EXERCISE_IDS.G5, EXERCISE_IDS.S1],
    order_index: 1,
  },
  {
    id: DEMO_SESSION_IDS.TPL_MORNING,
    program_id: DEMO_PROGRAM_IDS.TEMPLATE_MORNING,
    name_ar: 'روتين الصباح في السرير',
    name_en: 'Morning In-Bed Routine',
    habit_cue_ar: 'قبل أن تنهض من السرير: 5 دقائق هادئة',
    habit_cue_en: 'Before you get up: 5 calm minutes',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['07:30'],
    target_minutes: 5,
    short_version_exercise_ids: [EXERCISE_IDS.M1],
    order_index: 0,
  },
  {
    id: DEMO_SESSION_IDS.TPL_DAILY,
    program_id: DEMO_PROGRAM_IDS.TEMPLATE_FULL,
    name_ar: 'البرنامج اليومي الكامل',
    name_en: 'Full Daily Rehab Program',
    habit_cue_ar: 'جلسة علاجية متكاملة للظهر والرقبة والكتف',
    habit_cue_en: 'Complete rehab session for back, neck, and shoulder',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['18:00'],
    target_minutes: 25,
    short_version_exercise_ids: [EXERCISE_IDS.G2, EXERCISE_IDS.G5, EXERCISE_IDS.S1],
    order_index: 0,
  },
];

function sideForExercise(ex: Exercise): ExerciseSide {
  return ex.left_right ? 'alternate' : 'none';
}

function buildItemsForCodes(sessionId: string, codes: string[], idPrefix: string): SessionItem[] {
  return codes.map((code, index) => {
    const ex = EXERCISES_SEED.find((item) => item.code === code);
    if (!ex) {
      throw new Error(`Unknown exercise code in seed: ${code}`);
    }
    const suffix = String(index + 1).padStart(4, '0');
    return {
      id: `${idPrefix}${suffix}`,
      session_id: sessionId,
      exercise_id: ex.id,
      order_index: index,
      sets: ex.default_sets,
      reps: ex.default_reps,
      hold_sec: ex.default_hold_sec,
      rest_sec: ex.default_rest_sec,
      side: sideForExercise(ex),
      duration_override_sec: null,
      notes_ar: '',
      notes_en: '',
    };
  });
}

const DAILY_CODES = [
  'G1',
  'G2',
  'G3',
  'G4',
  'G5',
  'G6',
  'B1',
  'B2',
  'B3',
  'B4',
  'S1',
  'S2',
  'S3',
  'S4',
];

export const DEMO_SESSION_ITEMS: SessionItem[] = [
  ...buildItemsForCodes(DEMO_SESSION_IDS.MORNING, ['M1', 'M2'], '00000000-0000-4000-8400-00000001'),
  ...buildItemsForCodes(DEMO_SESSION_IDS.DAILY, DAILY_CODES, '00000000-0000-4000-8400-00000002'),
  ...buildItemsForCodes(
    DEMO_SESSION_IDS.TPL_MORNING,
    ['M1', 'M2'],
    '00000000-0000-4000-8400-00000003',
  ),
  ...buildItemsForCodes(
    DEMO_SESSION_IDS.TPL_DAILY,
    DAILY_CODES,
    '00000000-0000-4000-8400-00000004',
  ),
];
