import type {
  AlertSettings,
  BodyArea,
  ClinicianProfile,
  EquipmentType,
  Exercise,
  ExerciseType,
  InviteToken,
  MuscleTarget,
  Patient,
  Program,
  Session,
  SessionItem,
  SessionPhase,
  SideMode,
} from '@tamreenak/core';
import { GLOBAL_BREATHING, GLOBAL_STOP_WARNINGS } from './guidance.ts';
import { ALL_EXERCISE_POSES } from './motion/poses/index.ts';
import { EXERCISE_RESEARCH } from './researchCatalog.ts';

export const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const DEMO_CLINICIAN_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_PATIENT_ID = '00000000-0000-4000-8000-000000000002';
export const DEMO_INVITE_ID = '00000000-0000-4000-8000-000000000010';
export const DEMO_INVITE_CODE = 'TAMREENAK-DEMO';
export const DEMO_INVITE_TOKEN_HASH =
  '7297e4f425b9cd5ee610a133b4dac4bf2d09cee7f05e16e5fabc73ff6a201d4b';

export const DEMO_CLINICIAN_NAME = 'Dr. Demo';
export const DEMO_CLINIC_NAME = 'Demo Clinic';
export const DEMO_CLINICIAN_EMAIL = 'doctor@demo.local';
export const DEMO_CLINICIAN_PASSWORD = 'demo1234';
export const DEMO_PATIENT_NAME = 'Demo Patient';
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
  D1: '00000000-0000-4000-8100-000000000101',
  D2: '00000000-0000-4000-8100-000000000102',
  D3: '00000000-0000-4000-8100-000000000103',
  D4: '00000000-0000-4000-8100-000000000104',
} as const;

interface SeedExerciseInput {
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
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  default_time_based_sec: number | null;
  left_right: boolean;
  equipment: EquipmentType[];
  source_notes: string;
  content_status?: 'reviewed' | 'draft';
}

function makeExercise(input: SeedExerciseInput): Exercise {
  const pose = ALL_EXERCISE_POSES[input.code];
  const research = EXERCISE_RESEARCH[input.code];
  const safetyAr = GLOBAL_STOP_WARNINGS.map((w) => w.ar).join(' ');
  const safetyEn = GLOBAL_STOP_WARNINGS.map((w) => w.en).join(' ');
  const cleanNotes = input.source_notes.replace(/\s*TODO_CLINICIAN_REVIEW:[^.]*\.?/g, '').trim();

  return {
    id: input.id,
    code: input.code,
    name_ar: input.name_ar,
    name_en: input.name_en,
    type: input.type,
    body_area: input.body_area,
    suggested_phases: input.suggested_phases,
    primary_muscles: input.primary_muscles,
    secondary_muscles: input.secondary_muscles,
    steps_ar: input.steps_ar,
    steps_en: input.steps_en,
    goal_ar: research?.goal_ar ?? input.goal_ar,
    goal_en: research?.goal_en ?? input.goal_en,
    mistakes: research?.mistakes ?? [],
    breathing_ar: GLOBAL_BREATHING.ar,
    breathing_en: GLOBAL_BREATHING.en,
    safety_ar: safetyAr,
    safety_en: safetyEn,
    default_sets: input.default_sets,
    default_reps: input.default_reps,
    default_hold_sec: input.default_hold_sec,
    default_rest_sec: input.default_rest_sec,
    default_tempo_up: 2.5,
    default_tempo_hold: input.default_hold_sec,
    default_tempo_down: 2.5,
    default_time_based_sec: input.default_time_based_sec,
    left_right: input.left_right,
    equipment: input.equipment,
    media: {
      tier: pose ? 'svg_rig' : 'placeholder',
      video_mp4: null,
      video_webm: null,
      poster_webp: null,
      thumb_webp: null,
      frame_start: null,
      frame_peak: null,
      frame_alt: null,
      status: 'needs_media',
    },
    youtube: research?.youtube ?? {
      url: null,
      title: null,
      channel: null,
      duration: null,
      language: null,
      why_chosen: '',
      differences: '',
      verified_at: null,
      status: 'UNVERIFIED',
      search_queries: [`${input.name_en} physical therapy exercise`],
    },
    sources: research?.sources ?? [],
    discrepancies: research?.discrepancies ?? [],
    animation_json: pose ? JSON.stringify(pose) : '{}',
    content_status: input.content_status ?? 'reviewed',
    media_status: 'needs_media',
    source_notes: cleanNotes,
    created_by: DEMO_CLINICIAN_ID,
  };
}

export const EXERCISES_SEED: Exercise[] = [
  makeExercise({
    id: EXERCISE_IDS.M1,
    code: 'M1',
    name_ar: 'دوران الوسط',
    name_en: 'Lumbar Rotation',
    type: 'mobility',
    body_area: ['lower_back', 'pelvis'],
    suggested_phases: ['wake_up'],
    primary_muscles: [
      { name_en: 'Lumbar erector spinae', name_ar: 'عضلات أسفل الظهر', zone: 'lower_back' },
      {
        name_en: 'External and internal obliques',
        name_ar: 'العضلات المائلة للبطن',
        zone: 'obliques',
      },
    ],
    secondary_muscles: [
      {
        name_en: 'Transversus abdominis (deep core)',
        name_ar: 'عضلات البطن العميقة',
        zone: 'deep_core',
        is_deep: true,
      },
    ],
    steps_ar: [
      'استلقِ على ظهرك في السرير مع ثني الركبتين.',
      'حرّك الركبتين معاً ببطء إلى اليمين ثم إلى اليسار مع إبقاء الكتفين ثابتين.',
    ],
    steps_en: [
      'Lie on your back in bed and bend both knees.',
      'Move both knees together slowly to the right and to the left while keeping shoulders flat.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['bed'],
    source_notes:
      'Clinician morning wake-up sheet. TODO_CLINICIAN_REVIEW: unauthored goal and 5-minute total routine duration.',
  }),
  makeExercise({
    id: EXERCISE_IDS.M2,
    code: 'M2',
    name_ar: 'الجسر (في السرير)',
    name_en: 'Bridging (In-Bed)',
    type: 'mobility',
    body_area: ['lower_back', 'pelvis', 'hip'],
    suggested_phases: ['wake_up'],
    primary_muscles: [
      { name_en: 'Gluteus maximus', name_ar: 'عضلة الألوية الكبرى', zone: 'glute_max' },
    ],
    secondary_muscles: [
      { name_en: 'Lumbar erector spinae', name_ar: 'عضلات أسفل الظهر', zone: 'lower_back' },
      { name_en: 'Hamstrings', name_ar: 'عضلات الفخذ الخلفية', zone: 'hamstrings' },
    ],
    steps_ar: [
      'بعد تمرين دوران الوسط (في السرير)، حافظ على ثني الركبتين.',
      'ارفع الحوض لأعلى مثل الجسر، ثم انزل ببطء.',
    ],
    steps_en: [
      'After Lumbar Rotation (while in bed), keep both knees bent.',
      'Lift the pelvis up like a bridge, then lower slowly.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['bed'],
    source_notes:
      'Clinician morning wake-up sheet. TODO_CLINICIAN_REVIEW: unauthored separate goal.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G1,
    code: 'G1',
    name_ar: 'تنشيط عضلات البطن',
    name_en: 'Abdominal Bracing',
    type: 'strength',
    body_area: ['lower_back', 'pelvis'],
    suggested_phases: ['warm_up'],
    primary_muscles: [
      {
        name_en: 'Transversus abdominis (deep core)',
        name_ar: 'عضلات البطن العميقة',
        zone: 'deep_core',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      { name_en: 'Rectus abdominis', name_ar: 'عضلات البطن', zone: 'abs' },
      {
        name_en: 'Multifidus (deep lumbar)',
        name_ar: 'العضلات العميقة لأسفل الظهر',
        zone: 'lower_back',
        is_deep: true,
      },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'Clinician strengthening & mobility sheet #1. TODO_CLINICIAN_REVIEW: suggested warm_up phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G2,
    code: 'G2',
    name_ar: 'تحريك الحوض',
    name_en: 'Pelvic Tilting',
    type: 'mobility',
    body_area: ['pelvis', 'lower_back'],
    suggested_phases: ['warm_up'],
    primary_muscles: [
      { name_en: 'Lower abdominals', name_ar: 'عضلات أسفل البطن', zone: 'abs' },
      { name_en: 'Lumbar stabilizers', name_ar: 'عضلات أسفل الظهر', zone: 'lower_back' },
    ],
    secondary_muscles: [
      { name_en: 'Gluteus maximus', name_ar: 'عضلات الأرداف', zone: 'glute_max' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'Clinician strengthening & mobility sheet #2. TODO_CLINICIAN_REVIEW: suggested warm_up phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G3,
    code: 'G3',
    name_ar: 'حركة القطة والجمل',
    name_en: 'Cat-Camel',
    type: 'mobility',
    body_area: ['lower_back', 'thoracic'],
    suggested_phases: ['warm_up'],
    primary_muscles: [
      {
        name_en: 'Thoracic & lumbar erector spinae',
        name_ar: 'عضلات الظهر والعمود الفقري',
        zone: 'lower_back',
      },
      { name_en: 'Mid-back extensors', name_ar: 'عضلات منتصف الظهر', zone: 'mid_back' },
    ],
    secondary_muscles: [{ name_en: 'Abdominals', name_ar: 'عضلات البطن', zone: 'abs' }],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'Clinician strengthening & mobility sheet #3. TODO_CLINICIAN_REVIEW: suggested warm_up phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G4,
    code: 'G4',
    name_ar: 'تمرين الذراع والركبة المعاكسة',
    name_en: 'Bird Dog',
    type: 'strength',
    body_area: ['lower_back', 'pelvis'],
    suggested_phases: ['main'],
    primary_muscles: [
      {
        name_en: 'Multifidus & erector spinae',
        name_ar: 'عضلات أسفل الظهر العميقة',
        zone: 'lower_back',
        is_deep: true,
      },
      {
        name_en: 'Transversus abdominis (deep core)',
        name_ar: 'عضلات الجذع العميقة',
        zone: 'deep_core',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      { name_en: 'Gluteus maximus', name_ar: 'عضلة الألوية الكبرى', zone: 'glute_max' },
      { name_en: 'Anterior deltoid', name_ar: 'مقدمة الكتف', zone: 'front_shoulders' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: true,
    equipment: ['mat'],
    source_notes:
      'Clinician strengthening & mobility sheet #4. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G5,
    code: 'G5',
    name_ar: 'رفع الحوض (الجسر)',
    name_en: 'Glute Bridge',
    type: 'strength',
    body_area: ['hip', 'pelvis', 'lower_back'],
    suggested_phases: ['main'],
    primary_muscles: [
      { name_en: 'Gluteus maximus', name_ar: 'عضلة الألوية الكبرى', zone: 'glute_max' },
    ],
    secondary_muscles: [
      { name_en: 'Hamstrings', name_ar: 'عضلات الفخذ الخلفية', zone: 'hamstrings' },
      { name_en: 'Lumbar erector spinae', name_ar: 'عضلات أسفل الظهر', zone: 'lower_back' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['mat'],
    source_notes:
      'Clinician strengthening & mobility sheet #5. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.G6,
    code: 'G6',
    name_ar: 'إرجاع الذقن للخلف',
    name_en: 'Chin Tuck',
    type: 'strength',
    body_area: ['neck'],
    suggested_phases: ['main'],
    primary_muscles: [
      {
        name_en: 'Deep cervical flexors',
        name_ar: 'عضلات الرقبة العميقة',
        zone: 'neck_front',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      {
        name_en: 'Suboccipital & posterior neck extensors',
        name_ar: 'عضلات الرقبة الخلفية',
        zone: 'neck_back',
      },
    ],
    steps_ar: ['اجلس أو قف بوضع مستقيم.', 'اسحب الذقن للخلف دون خفض الرأس، واثبت 5 ثوانٍ ثم استرخِ.'],
    steps_en: [
      'Sit or stand upright.',
      'Pull the chin straight back without lowering the head. Hold 5 seconds, then relax.',
    ],
    goal_ar: 'تقوية عضلات الرقبة العميقة وتحسين وضع الرأس.',
    goal_en: 'Strengthen deep neck muscles, improve head posture.',
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 5,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['none'],
    source_notes:
      'Clinician strengthening & mobility sheet #6. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.B1,
    code: 'B1',
    name_ar: 'سحب الشريط للظهر',
    name_en: 'Resistance Band Row',
    type: 'band',
    body_area: ['thoracic', 'shoulder'],
    suggested_phases: ['main'],
    primary_muscles: [
      { name_en: 'Rhomboids & middle trapezius', name_ar: 'عضلات منتصف الظهر', zone: 'mid_back' },
    ],
    secondary_muscles: [
      { name_en: 'Posterior deltoid', name_ar: 'خلف الكتف', zone: 'rear_shoulders' },
      { name_en: 'Biceps brachii', name_ar: 'عضلة الذراع الأمامية', zone: 'biceps' },
    ],
    steps_ar: ['اجلس أو قف مستقيماً.', 'أمسك الشريط المطاطي واسحبه نحو الجسم مع تقريب لوحي الكتف.'],
    steps_en: [
      'Sit or stand upright.',
      'Hold the elastic band and pull toward the body, bringing the shoulder blades together.',
    ],
    goal_ar: 'تقوية عضلات منتصف الظهر وتحسين الكتفين.',
    goal_en: 'Strengthen mid-back and shoulders.',
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes: 'Clinician elastic band sheet #7. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.B2,
    code: 'B2',
    name_ar: 'الدوران الخارجي للكتف',
    name_en: 'Band Shoulder External Rotation',
    type: 'band',
    body_area: ['shoulder'],
    suggested_phases: ['main'],
    primary_muscles: [
      {
        name_en: 'Infraspinatus & teres minor (rotator cuff)',
        name_ar: 'عضلات الكفة المدورة للكتف',
        zone: 'rear_shoulders',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      { name_en: 'Posterior deltoid', name_ar: 'خلف الكتف', zone: 'rear_shoulders' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes: 'Clinician elastic band sheet #8. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.B3,
    code: 'B3',
    name_ar: 'فتح الشريط أمام الصدر',
    name_en: 'Band Pull Apart',
    type: 'band',
    body_area: ['shoulder', 'thoracic'],
    suggested_phases: ['main'],
    primary_muscles: [
      { name_en: 'Posterior deltoid', name_ar: 'عضلات الكتف الخلفية', zone: 'rear_shoulders' },
      { name_en: 'Middle trapezius & rhomboids', name_ar: 'أعلى ومنتصف الظهر', zone: 'mid_back' },
    ],
    secondary_muscles: [
      { name_en: 'Upper trapezius', name_ar: 'أعلى الكتف والرقبة', zone: 'upper_traps' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['elastic_band'],
    source_notes: 'Clinician elastic band sheet #9. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.B4,
    code: 'B4',
    name_ar: 'فتح الركبة مع الشريط',
    name_en: 'Banded Clamshell',
    type: 'band',
    body_area: ['hip', 'pelvis'],
    suggested_phases: ['main'],
    primary_muscles: [
      { name_en: 'Gluteus medius', name_ar: 'عضلات الورك الجانبية', zone: 'glute_med' },
    ],
    secondary_muscles: [
      { name_en: 'Gluteus maximus', name_ar: 'عضلات الأرداف', zone: 'glute_max' },
    ],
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
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: true,
    equipment: ['mat', 'elastic_band'],
    source_notes: 'Clinician elastic band sheet #10. TODO_CLINICIAN_REVIEW: suggested main phase.',
  }),
  makeExercise({
    id: EXERCISE_IDS.S1,
    code: 'S1',
    name_ar: 'إطالة العضلات الأمامية للحوض',
    name_en: 'Hip Flexor Stretch',
    type: 'stretch',
    body_area: ['hip', 'pelvis'],
    suggested_phases: ['cool_down'],
    primary_muscles: [
      {
        name_en: 'Iliopsoas (hip flexors)',
        name_ar: 'العضلات الأمامية للحوض',
        zone: 'hip_flexors',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      { name_en: 'Quadriceps (rectus femoris)', name_ar: 'مقدمة الفخذ', zone: 'quads' },
    ],
    steps_ar: [
      'من وضع نصف ركوع، ادفع الحوض للأمام برفق.',
      'استمر حتى تشعر بإطالة في مقدمة الفخذ والحوض.',
    ],
    steps_en: [
      'Start in a half-kneeling position.',
      'Push the hips forward gently until a stretch is felt in the front of the thigh and hip.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    default_time_based_sec: 12,
    left_right: true,
    equipment: ['mat'],
    source_notes:
      'Clinician stretching sheet #1. TODO_CLINICIAN_REVIEW: suggested cool_down phase and unauthored goal.',
  }),
  makeExercise({
    id: EXERCISE_IDS.S2,
    code: 'S2',
    name_ar: 'إطالة عضلات الصدر (الدفع على الحائط)',
    name_en: 'Pectoral Stretch, Push Against Wall',
    type: 'stretch',
    body_area: ['shoulder', 'thoracic'],
    suggested_phases: ['cool_down'],
    primary_muscles: [
      { name_en: 'Pectoralis major & minor', name_ar: 'عضلات الصدر', zone: 'chest' },
    ],
    secondary_muscles: [
      { name_en: 'Anterior deltoid', name_ar: 'مقدمة الكتف', zone: 'front_shoulders' },
    ],
    steps_ar: [
      'ضع كلتا اليدين على الحائط بمستوى الكتفين.',
      'ادفع الجسم للأمام برفق حتى تشعر بإطالة في عضلات الصدر.',
    ],
    steps_en: [
      'Place both hands on a wall at shoulder height.',
      'Lean the body forward gently until a stretch is felt in the chest muscles.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    default_time_based_sec: 12,
    left_right: false,
    equipment: ['wall'],
    source_notes:
      'Clinician stretching sheet #2. TODO_CLINICIAN_REVIEW: suggested cool_down phase and unauthored goal.',
  }),
  makeExercise({
    id: EXERCISE_IDS.S3,
    code: 'S3',
    name_ar: 'إطالة العضلة شبه المنحرفة العلوية',
    name_en: 'Upper Trapezius Stretch',
    type: 'stretch',
    body_area: ['neck', 'shoulder'],
    suggested_phases: ['cool_down'],
    primary_muscles: [
      { name_en: 'Upper trapezius', name_ar: 'العضلة شبه المنحرفة العلوية', zone: 'upper_traps' },
    ],
    secondary_muscles: [
      { name_en: 'Lateral neck flexors', name_ar: 'عضلات جانب الرقبة', zone: 'neck_back' },
    ],
    steps_ar: [
      'أمل الرأس برفق نحو أحد الجانبين مع إبقاء الكتف الآخر مسترخياً ومنخفضاً.',
      'كرر على الجانب الآخر.',
    ],
    steps_en: [
      'Tilt the head sideways toward one shoulder while keeping the other shoulder relaxed and low.',
      'Repeat on the other side.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    default_time_based_sec: 12,
    left_right: true,
    equipment: ['none'],
    source_notes:
      'Clinician stretching sheet #3. TODO_CLINICIAN_REVIEW: suggested cool_down phase and unauthored goal.',
  }),
  makeExercise({
    id: EXERCISE_IDS.S4,
    code: 'S4',
    name_ar: 'الدوران اللطيف للجزء العلوي من الظهر',
    name_en: 'Gentle Thoracic Rotation',
    type: 'stretch',
    body_area: ['thoracic'],
    suggested_phases: ['cool_down'],
    primary_muscles: [
      {
        name_en: 'Thoracic spine rotators & erectors',
        name_ar: 'عضلات الجزء العلوي من الظهر',
        zone: 'mid_back',
      },
    ],
    secondary_muscles: [
      { name_en: 'Abdominal obliques', name_ar: 'العضلات المائلة للبطن', zone: 'obliques' },
    ],
    steps_ar: [
      'اجلس بوضع مستقيم مع تقاطع الذراعين على الصدر.',
      'لف الجزء العلوي من الجسم برفق إلى أحد الجانبين، ثم عد وكرر على الجانب الآخر.',
    ],
    steps_en: [
      'Sit upright with arms crossed on chest.',
      'Rotate the upper body gently to one side, return, and repeat on the other side.',
    ],
    goal_ar: 'TODO_CLINICIAN_REVIEW',
    goal_en: 'TODO_CLINICIAN_REVIEW',
    default_sets: 2,
    default_reps: 7,
    default_hold_sec: 12,
    default_rest_sec: 30,
    default_time_based_sec: 12,
    left_right: true,
    equipment: ['chair'],
    source_notes: 'Clinician stretching sheet #4.',
  }),
  makeExercise({
    id: EXERCISE_IDS.D1,
    code: 'D1',
    name_ar: 'ملائكة الحائط لفتح الصدر والكتفين',
    name_en: 'Wall Angels',
    type: 'mobility',
    body_area: ['shoulder', 'thoracic'],
    suggested_phases: ['warm_up'],
    primary_muscles: [
      { name_en: 'Mid & upper back', name_ar: 'عضلات منتصف وأعلى الظهر', zone: 'mid_back' },
      { name_en: 'Posterior shoulder', name_ar: 'خلف الكتف', zone: 'rear_shoulders' },
    ],
    secondary_muscles: [{ name_en: 'Chest (Pectorals)', name_ar: 'عضلات الصدر', zone: 'chest' }],
    steps_ar: [
      'قف مستنداً بظهرك ومؤخرة رأسك إلى الحائط مع ثني الركبتين قليلاً.',
      'ارفع ذراعيك بمحاذاة الحائط على شكل حرف Y ثم اخفضهما ببطء دون تقويس الظهر.',
    ],
    steps_en: [
      'Stand with spine and head resting gently against a wall, knees softly bent.',
      'Slide forearms smoothly overhead into a Y shape and lower back down without arching lower back.',
    ],
    goal_ar: 'مسودة إضافية: تحسين حركة الكتفين ولوحي الكتف.',
    goal_en: 'Extended starter (draft): scapular upward rotation and thoracic extension.',
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 2,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: false,
    equipment: ['wall'],
    source_notes: 'Extended draft catalog item pending individual clinician review.',
    content_status: 'draft',
  }),
  makeExercise({
    id: EXERCISE_IDS.D2,
    code: 'D2',
    name_ar: 'تمرين الجذع المتبادل على الظهر',
    name_en: 'Dead Bug (Starter)',
    type: 'strength',
    body_area: ['lower_back', 'pelvis'],
    suggested_phases: ['main'],
    primary_muscles: [
      {
        name_en: 'Transversus abdominis (deep core)',
        name_ar: 'عضلات البطن العميقة',
        zone: 'deep_core',
        is_deep: true,
      },
    ],
    secondary_muscles: [
      { name_en: 'Hip flexors', name_ar: 'العضلات القابضة للحوض', zone: 'hip_flexors' },
    ],
    steps_ar: [
      'استلقِ على ظهرك مع رفع الركبتين 90° والذراعين نحو السقف.',
      'أنزل ذراعاً وساقاً معاكسة ببطء مع إبقاء أسفل الظهر ثابتاً ثم بدّل.',
    ],
    steps_en: [
      'Lie supine with knees at 90° tabletop and arms pointed vertically.',
      'Lower opposite arm and heel toward floor while keeping lumbar spine steady, then switch.',
    ],
    goal_ar: 'مسودة إضافية: تدريب ثبات الجذع العميق.',
    goal_en: 'Extended starter (draft): supine anti-extension core control.',
    default_sets: 2,
    default_reps: 8,
    default_hold_sec: 2,
    default_rest_sec: 30,
    default_time_based_sec: null,
    left_right: true,
    equipment: ['mat'],
    source_notes: 'Extended draft catalog item pending individual clinician review.',
    content_status: 'draft',
  }),
  makeExercise({
    id: EXERCISE_IDS.D3,
    code: 'D3',
    name_ar: 'البلانك الجانبي المعدّل على الركبتين',
    name_en: 'Modified Knee Side Plank',
    type: 'strength',
    body_area: ['lower_back', 'hip'],
    suggested_phases: ['main'],
    primary_muscles: [
      { name_en: 'Obliques', name_ar: 'العضلات المائلة للبطن', zone: 'obliques' },
      { name_en: 'Gluteus medius', name_ar: 'عضلة الورك الجانبية', zone: 'glute_med' },
    ],
    secondary_muscles: [{ name_en: 'Lower back', name_ar: 'أسفل الظهر', zone: 'lower_back' }],
    steps_ar: [
      'استلقِ على جانبك مستنداً على الساعد والركبتين المثنيتين.',
      'ارفع الحوض حتى يصبح الجسم في خط مستقيم واثبت 15–20 ثانية.',
    ],
    steps_en: [
      'Lie on one side propped on forearm with knees bent stacked.',
      'Lift hips into a straight shoulder-hip-knee line and hold 15–20 seconds.',
    ],
    goal_ar: 'مسودة إضافية: تقوية العضلات الجانبية للجذع والورك.',
    goal_en: 'Extended starter (draft): lateral trunk and hip endurance.',
    default_sets: 2,
    default_reps: 3,
    default_hold_sec: 15,
    default_rest_sec: 30,
    default_time_based_sec: 15,
    left_right: true,
    equipment: ['mat'],
    source_notes: 'Extended draft catalog item pending individual clinician review.',
    content_status: 'draft',
  }),
  makeExercise({
    id: EXERCISE_IDS.D4,
    code: 'D4',
    name_ar: 'إطالة الظهر المريحة على الركبتين',
    name_en: "Child's Pose Lumbar Release",
    type: 'stretch',
    body_area: ['lower_back', 'thoracic', 'hip'],
    suggested_phases: ['cool_down'],
    primary_muscles: [{ name_en: 'Lower back', name_ar: 'أسفل الظهر', zone: 'lower_back' }],
    secondary_muscles: [{ name_en: 'Mid & upper back', name_ar: 'أعلى الظهر', zone: 'mid_back' }],
    steps_ar: [
      'ابدأ من وضع الركبتين ثم ارجع بالحوض للخلف نحو الكعبين مع مدّ الذراعين للأمام.',
      'تنفّس بعمق في أسفل الظهر لمدة 20 ثانية.',
    ],
    steps_en: [
      'Start on hands and knees, sit hips gently back toward heels while reaching hands forward.',
      'Breathe slowly into lower back for 20 seconds.',
    ],
    goal_ar: 'مسودة إضافية: تهدئة وإرخاء أسفل الظهر في نهاية الجلسة.',
    goal_en: 'Extended starter (draft): gentle lumbar decompression cool-down.',
    default_sets: 2,
    default_reps: 3,
    default_hold_sec: 20,
    default_rest_sec: 20,
    default_time_based_sec: 20,
    left_right: false,
    equipment: ['mat'],
    source_notes: 'Extended draft catalog item pending individual clinician review.',
    content_status: 'draft',
  }),
];

export const DEMO_CLINICIAN: ClinicianProfile = {
  id: DEMO_CLINICIAN_ID,
  email: DEMO_CLINICIAN_EMAIL,
  display_name: DEMO_CLINICIAN_NAME,
  clinic_name: DEMO_CLINIC_NAME,
  whatsapp_number: DEMO_WHATSAPP_NUMBER,
  locale: 'ar',
  created_at: SEED_TIMESTAMP,
};

export const DEMO_PATIENT: Patient = {
  id: DEMO_PATIENT_ID,
  clinician_id: DEMO_CLINICIAN_ID,
  name: DEMO_PATIENT_NAME,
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
  clinician_id: DEMO_CLINICIAN_ID,
  token_hash: DEMO_INVITE_TOKEN_HASH,
  preview_token: DEMO_INVITE_CODE,
  expires_at: '2030-12-31T23:59:59.000Z',
  revoked_at: null,
  redeemed_at: null,
  attempts: 0,
  created_at: SEED_TIMESTAMP,
};

export const DEMO_ALERT_SETTINGS: AlertSettings = {
  patient_id: DEMO_PATIENT_ID,
  pain_threshold: 7,
  high_pain_repeat_count: 2,
  missed_days_threshold: 3,
  notify_on_painful_feedback: true,
  notify_email: null,
};

export const DEMO_PROGRAM_IDS = {
  ACTIVE: '00000000-0000-4000-8200-000000000001',
  TEMPLATE_WAKEUP: '00000000-0000-4000-8200-000000000101',
  TEMPLATE_DAILY: '00000000-0000-4000-8200-000000000102',
} as const;

export const DEMO_SESSION_IDS = {
  WAKE_UP: '00000000-0000-4000-8300-000000000001',
  DAILY: '00000000-0000-4000-8300-000000000002',
  TPL_WAKE_UP: '00000000-0000-4000-8300-000000000101',
  TPL_DAILY: '00000000-0000-4000-8300-000000000102',
} as const;

export const DEMO_PROGRAMS: Program[] = [
  {
    id: DEMO_PROGRAM_IDS.ACTIVE,
    patient_id: DEMO_PATIENT_ID,
    clinician_id: DEMO_CLINICIAN_ID,
    is_template: false,
    name_ar: 'البرنامج العلاجي الأساسي — المرحلة الأولى',
    name_en: 'Core Rehab Program — Phase 1',
    phase: 1,
    active: true,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: DEMO_PROGRAM_IDS.TEMPLATE_WAKEUP,
    patient_id: null,
    clinician_id: DEMO_CLINICIAN_ID,
    is_template: true,
    name_ar: 'قالب روتين الاستيقاظ في السرير',
    name_en: 'Wake-up In-Bed Routine Template',
    phase: 1,
    active: false,
    created_at: SEED_TIMESTAMP,
  },
  {
    id: DEMO_PROGRAM_IDS.TEMPLATE_DAILY,
    patient_id: null,
    clinician_id: DEMO_CLINICIAN_ID,
    is_template: true,
    name_ar: 'قالب الجلسة العلاجية اليومية المتدرجة',
    name_en: 'Phased Daily Rehab Program Template',
    phase: 1,
    active: false,
    created_at: SEED_TIMESTAMP,
  },
];

export const DEMO_SESSIONS: Session[] = [
  {
    id: DEMO_SESSION_IDS.WAKE_UP,
    program_id: DEMO_PROGRAM_IDS.ACTIVE,
    name_ar: 'روتين الاستيقاظ في السرير',
    name_en: 'Wake-up Routine',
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
    name_ar: 'الجلسة اليومية',
    name_en: 'Daily Session',
    habit_cue_ar: 'تحرّك ببطء وتحكم حسب خطة طبيبك',
    habit_cue_en: 'Move slowly with control following your plan',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['18:00'],
    target_minutes: 22,
    short_version_exercise_ids: [EXERCISE_IDS.G2, EXERCISE_IDS.G5, EXERCISE_IDS.S1],
    order_index: 1,
  },
  {
    id: DEMO_SESSION_IDS.TPL_WAKE_UP,
    program_id: DEMO_PROGRAM_IDS.TEMPLATE_WAKEUP,
    name_ar: 'روتين الاستيقاظ في السرير',
    name_en: 'Wake-up Routine',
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
    program_id: DEMO_PROGRAM_IDS.TEMPLATE_DAILY,
    name_ar: 'الجلسة اليومية المتدرجة',
    name_en: 'Phased Daily Session',
    habit_cue_ar: 'إحماء ثم تمارين أساسية ثم تهدئة وإطالة',
    habit_cue_en: 'Warm-up, main exercises, and cool-down stretches',
    days_of_week: [0, 1, 2, 3, 4, 5, 6],
    reminder_times: ['18:00'],
    target_minutes: 22,
    short_version_exercise_ids: [EXERCISE_IDS.G2, EXERCISE_IDS.G5, EXERCISE_IDS.S1],
    order_index: 0,
  },
];

function sideForExercise(ex: Exercise): SideMode {
  return ex.left_right ? 'alternate' : 'none';
}

interface PhasedCodeSpec {
  code: string;
  phase: SessionPhase;
  shortVersion?: boolean;
}

function buildPhasedItems(
  sessionId: string,
  specs: PhasedCodeSpec[],
  idPrefix: string,
): SessionItem[] {
  const phaseCounters: Record<SessionPhase, number> = {
    wake_up: 0,
    warm_up: 0,
    main: 0,
    cool_down: 0,
  };

  return specs.map((spec, idx) => {
    const ex = EXERCISES_SEED.find((item) => item.code === spec.code);
    if (!ex) {
      throw new Error(`Unknown exercise code in seed: ${spec.code}`);
    }
    const orderInPhase = phaseCounters[spec.phase];
    phaseCounters[spec.phase] = orderInPhase + 1;
    const suffix = String(idx + 1).padStart(4, '0');
    return {
      id: `${idPrefix}${suffix}`,
      session_id: sessionId,
      exercise_id: ex.id,
      phase: spec.phase,
      order_index: orderInPhase,
      sets: ex.default_sets,
      reps: ex.default_reps,
      hold_sec: ex.default_hold_sec,
      rest_sec: ex.default_rest_sec,
      time_based_sec: ex.default_time_based_sec,
      side_mode: sideForExercise(ex),
      tempo_up: ex.default_tempo_up,
      tempo_hold: ex.default_tempo_hold,
      tempo_down: ex.default_tempo_down,
      notes_ar: '',
      notes_en: '',
      short_version: Boolean(spec.shortVersion),
    };
  });
}

const WAKE_UP_SPECS: PhasedCodeSpec[] = [
  { code: 'M1', phase: 'wake_up', shortVersion: true },
  { code: 'M2', phase: 'wake_up' },
];

const DAILY_SPECS: PhasedCodeSpec[] = [
  { code: 'G1', phase: 'warm_up' },
  { code: 'G2', phase: 'warm_up', shortVersion: true },
  { code: 'G3', phase: 'warm_up' },
  { code: 'G4', phase: 'main' },
  { code: 'G5', phase: 'main', shortVersion: true },
  { code: 'G6', phase: 'main' },
  { code: 'B1', phase: 'main' },
  { code: 'B2', phase: 'main' },
  { code: 'B3', phase: 'main' },
  { code: 'B4', phase: 'main' },
  { code: 'S1', phase: 'cool_down', shortVersion: true },
  { code: 'S2', phase: 'cool_down' },
  { code: 'S3', phase: 'cool_down' },
  { code: 'S4', phase: 'cool_down' },
];

export const DEMO_SESSION_ITEMS: SessionItem[] = [
  ...buildPhasedItems(DEMO_SESSION_IDS.WAKE_UP, WAKE_UP_SPECS, '00000000-0000-4000-8400-00000001'),
  ...buildPhasedItems(DEMO_SESSION_IDS.DAILY, DAILY_SPECS, '00000000-0000-4000-8400-00000002'),
  ...buildPhasedItems(
    DEMO_SESSION_IDS.TPL_WAKE_UP,
    WAKE_UP_SPECS,
    '00000000-0000-4000-8400-00000003',
  ),
  ...buildPhasedItems(DEMO_SESSION_IDS.TPL_DAILY, DAILY_SPECS, '00000000-0000-4000-8400-00000004'),
];
