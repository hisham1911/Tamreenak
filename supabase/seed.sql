-- Tamreenak (تمرينك) Idempotent Seed Data
-- Privacy-safe demo accounts, all 16 PhysioCare exercises, 2-session active program, and 2 templates.

-- 1. Synthetic Auth Users (for demo therapist & demo patient)
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'therapist-demo@tamreenak.local',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"أ. علياء السيد — مركز فيزيو كير (تجريبي)"}'::jsonb,
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'patient-00000000-0000-4000-8000-000000000002@tamreenak.local',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"أحمد المنصور"}'::jsonb,
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Profiles
INSERT INTO public.profiles (id, role, name, phone, locale, created_at)
VALUES
  (
    '00000000-0000-4000-8000-000000000001',
    'therapist',
    'أ. علياء السيد — مركز فيزيو كير (تجريبي)',
    NULL,
    'ar',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    'patient',
    'أحمد المنصور',
    NULL,
    'ar',
    '2026-01-01T00:00:00.000Z'
  )
ON CONFLICT (id) DO UPDATE SET
  role = EXCLUDED.role,
  name = EXCLUDED.name,
  phone = EXCLUDED.phone,
  locale = EXCLUDED.locale;

-- 3. Demo Patient
INSERT INTO public.patients (
  id,
  therapist_id,
  profile_id,
  name,
  phone,
  locale,
  notes,
  whatsapp_number,
  timezone,
  quiet_hours_start,
  quiet_hours_end,
  text_size,
  numeral_style,
  consent_accepted_at,
  start_date,
  created_at
)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000003',
  'أحمد المنصور',
  NULL,
  'ar',
  'Demo patient — Lower back, pelvis, shoulder & neck home rehab program',
  '+201000000000',
  'Africa/Cairo',
  '22:00',
  '07:00',
  'sm',
  'western',
  NULL,
  '2026-01-01',
  '2026-01-01T00:00:00.000Z'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  locale = EXCLUDED.locale,
  notes = EXCLUDED.notes,
  whatsapp_number = EXCLUDED.whatsapp_number,
  timezone = EXCLUDED.timezone;

-- 4. Demo Invite Token (TAMREENAK-DEMO)
INSERT INTO public.invite_tokens (
  id,
  patient_id,
  therapist_id,
  token_hash,
  expires_at,
  revoked_at,
  redeemed_at,
  attempts,
  last_attempt_at,
  created_at
)
VALUES (
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  '7297e4f425b9cd5ee610a133b4dac4bf2d09cee7f05e16e5fabc73ff6a201d4b',
  '2030-12-31T23:59:59.000Z',
  NULL,
  NULL,
  0,
  NULL,
  '2026-01-01T00:00:00.000Z'
)
ON CONFLICT (id) DO UPDATE SET
  token_hash = EXCLUDED.token_hash,
  expires_at = EXCLUDED.expires_at,
  revoked_at = NULL;

-- 5. All 16 Exercises (M1-M2, G1-G6, B1-B4, S1-S4)
INSERT INTO public.exercises (
  id,
  code,
  created_by,
  name_ar,
  name_en,
  type,
  body_area,
  steps_ar,
  steps_en,
  goal_ar,
  goal_en,
  muscles,
  mistakes_ar,
  mistakes_en,
  breathing_ar,
  breathing_en,
  default_sets,
  default_reps,
  default_hold_sec,
  default_rest_sec,
  tempo,
  left_right,
  equipment,
  animation_json,
  video_url,
  status,
  source_notes,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-4000-8100-000000000001',
    'M1',
    '00000000-0000-4000-8000-000000000001',
    'دوران الوسط',
    'Lumbar Rotation',
    'mobility',
    ARRAY['lower_back', 'pelvis']::text[],
    ARRAY[
      'استلقِ على ظهرك في السرير مع ثني الركبتين.',
      'حرّك الركبتين معاً ببطء إلى اليمين ثم إلى اليسار مع إبقاء الكتفين ثابتين.'
    ]::text[],
    ARRAY[
      'Lie on your back in bed and bend both knees.',
      'Move both knees together slowly to the right and to the left while keeping shoulders flat.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['lower_back', 'abs']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    8,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['bed']::text[],
    '{"id":"M1","camera":"side","prop":"bed","anchor":"hips","muscles":["lower_back","abs"],"arrow":{"x1":158,"y1":126,"x2":188,"y2":136,"curved":true},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":1800,"holdMs":1500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":-1}},{"name":"mid","durationMs":1500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":1800,"holdMs":1500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":1}},{"name":"return","durationMs":1500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Morning In-Bed Routine + Lumbar rotations sheet. left_right=false (symmetric bilateral cycle). TODO_THERAPIST_REVIEW: unauthored goal, common mistakes, and 5-minute total routine vs per-exercise duration ambiguity.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000002',
    'M2',
    '00000000-0000-4000-8000-000000000001',
    'الجسر (في السرير)',
    'Bridging (In-Bed)',
    'mobility',
    ARRAY['lower_back', 'pelvis', 'hip']::text[],
    ARRAY[
      'بعد تمرين دوران الوسط (في السرير)، حافظ على ثني الركبتين.',
      'ارفع الحوض لأعلى مثل الجسر، ثم انزل ببطء.'
    ]::text[],
    ARRAY[
      'After Lumbar Rotation (while in bed), keep both knees bent.',
      'Lift the pelvis up like a bridge, then lower slowly.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['glutes', 'lower_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    8,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['bed']::text[],
    '{"id":"M2","camera":"side","prop":"bed","anchor":"feet","muscles":["glutes","lower_back"],"arrow":{"x1":143,"y1":146,"x2":143,"y2":122},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":143.24,"rootY":159.98,"pelvisTilt":-109.5,"torsoBend":0,"neckAngle":8,"headTilt":8,"shoulderL":27,"elbowL":-4,"shoulderR":28,"elbowR":-4,"hipL":0,"kneeL":86.2,"ankleL":23.3,"hipR":0,"kneeR":86.2,"ankleR":23.3,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Morning In-Bed Routine (same movement as G5 Glute Bridge). TODO_THERAPIST_REVIEW: unauthored separate goal, common mistakes, and 5-minute total routine vs per-exercise duration ambiguity.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000003',
    'G1',
    '00000000-0000-4000-8000-000000000001',
    'تنشيط عضلات البطن',
    'Abdominal Bracing',
    'strength',
    ARRAY['core', 'lower_back']::text[],
    ARRAY[
      'استلقِ على ظهرك مع ثني الركبتين.',
      'اسحب عضلات البطن للداخل بلطف مع التنفس الطبيعي والحفاظ على ثبات الجذع.'
    ]::text[],
    ARRAY[
      'Lie on your back with knees bent.',
      'Draw the abdominal muscles gently inward while breathing normally. Keep the trunk still.'
    ]::text[],
    'تقوية عضلات البطن العميقة وتحسين ثبات أسفل الظهر.',
    'Strengthen deep abdominals and improve lower-back stability.',
    ARRAY['abs', 'lower_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['mat']::text[],
    '{"id":"G1","camera":"side","prop":"mat","anchor":"hips","muscles":["abs","lower_back"],"arrow":{"x1":128,"y1":146,"x2":128,"y2":164},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-88,"torsoBend":-2,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #1. TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000004',
    'G2',
    '00000000-0000-4000-8000-000000000001',
    'تحريك الحوض',
    'Pelvic Tilting',
    'mobility',
    ARRAY['pelvis', 'lower_back']::text[],
    ARRAY[
      'استلقِ على ظهرك مع ثني الركبتين.',
      'قم بإمالة الحوض بلطف للأسفل (لملامسة أسفل الظهر للأرض)، ثم عد للوضع الطبيعي.'
    ]::text[],
    ARRAY[
      'Lie on your back with knees bent.',
      'Tilt the pelvis gently so the lower back presses to the floor, then return to the natural curve.'
    ]::text[],
    'تحسين حركة الحوض والتحكم في أسفل الظهر.',
    'Improve pelvic and lower-back control.',
    ARRAY['abs', 'lower_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['mat']::text[],
    '{"id":"G2","camera":"side","prop":"mat","anchor":"hips","muscles":["abs","lower_back"],"arrow":{"x1":146,"y1":154,"x2":136,"y2":168,"curved":true},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-93,"torsoBend":3,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-84,"torsoBend":-6,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-93,"torsoBend":3,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #2. TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000005',
    'G3',
    '00000000-0000-4000-8000-000000000001',
    'حركة القطة والجمل',
    'Cat-Camel',
    'mobility',
    ARRAY['lower_back', 'upper_back']::text[],
    ARRAY[
      'من وضع الارتكاز على اليدين والركبتين، ارفع الظهر لأعلى مع ثني الرأس.',
      'اخفض الظهر للأسفل مع رفع الرأس والصدر.'
    ]::text[],
    ARRAY[
      'On hands and knees, round the back upward and tuck the chin.',
      'Lower the back and lift the head and chest.'
    ]::text[],
    'تحسين مرونة حركة العمود الفقري.',
    'Improve spinal mobility.',
    ARRAY['lower_back', 'upper_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['mat']::text[],
    '{"id":"G3","camera":"side","prop":"mat","anchor":"hands_and_knees","muscles":["lower_back","upper_back"],"arrow":{"x1":160,"y1":128,"x2":160,"y2":106},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":87,"torsoBend":0,"neckAngle":12,"headTilt":5,"shoulderL":-87,"elbowL":0,"shoulderR":-87,"elbowR":0,"hipL":-87,"kneeL":90,"ankleL":-90,"hipR":-87,"kneeR":90,"ankleR":-90,"spineTwist":0}},{"name":"peak","durationMs":2000,"holdMs":1500,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":65,"torsoBend":32.65,"neckAngle":28,"headTilt":22,"shoulderL":-97.65,"elbowL":0,"shoulderR":-97.65,"elbowR":0,"hipL":-65,"kneeL":90,"ankleL":-90,"hipR":-65,"kneeR":90,"ankleR":-90,"spineTwist":0}},{"name":"peak","durationMs":2200,"holdMs":1500,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":105,"torsoBend":-27,"neckAngle":-22,"headTilt":-15,"shoulderL":-78,"elbowL":0,"shoulderR":-78,"elbowR":0,"hipL":-105,"kneeL":90,"ankleL":-90,"hipR":-105,"kneeR":90,"ankleR":-90,"spineTwist":0}},{"name":"return","durationMs":2000,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":87,"torsoBend":0,"neckAngle":12,"headTilt":5,"shoulderL":-87,"elbowL":0,"shoulderR":-87,"elbowR":0,"hipL":-87,"kneeL":90,"ankleL":-90,"hipR":-87,"kneeR":90,"ankleR":-90,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #3. TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000006',
    'G4',
    '00000000-0000-4000-8000-000000000001',
    'تمرين الذراع والركبة المعاكسة',
    'Bird Dog',
    'strength',
    ARRAY['core', 'lower_back', 'pelvis']::text[],
    ARRAY[
      'من وضع الارتكاز على اليدين والركبتين، مد الذراع اليمنى للأمام مع الرجل اليسرى للخلف.',
      'حافظ على ثبات الحوض والجذع، ثم عد وبدّل الجانبين.'
    ]::text[],
    ARRAY[
      'On hands and knees, extend one arm forward and the opposite leg backward.',
      'Keep the trunk and pelvis steady, return, and alternate sides.'
    ]::text[],
    'تقوية عضلات الجذع وتحسين التوازن والتحكم الحركي.',
    'Strengthen the trunk, improve balance and motor control.',
    ARRAY['abs', 'lower_back', 'glutes']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    true,
    ARRAY['mat']::text[],
    '{"id":"G4","camera":"side","prop":"mat","anchor":"hands_and_knees","muscles":["abs","lower_back","glutes"],"arrow":{"x1":214,"y1":124,"x2":244,"y2":124},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":87,"torsoBend":0,"neckAngle":12,"headTilt":5,"shoulderL":-87,"elbowL":0,"shoulderR":-87,"elbowR":0,"hipL":-87,"kneeL":90,"ankleL":-90,"hipR":-87,"kneeR":90,"ankleR":-90,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":87,"torsoBend":0,"neckAngle":12,"headTilt":5,"shoulderL":-177,"elbowL":0,"shoulderR":-87,"elbowR":0,"hipL":-87,"kneeL":90,"ankleL":-90,"hipR":3,"kneeR":0,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":136,"rootY":143,"pelvisTilt":87,"torsoBend":0,"neckAngle":12,"headTilt":5,"shoulderL":-87,"elbowL":0,"shoulderR":-87,"elbowR":0,"hipL":-87,"kneeL":90,"ankleL":-90,"hipR":-87,"kneeR":90,"ankleR":-90,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #4 (OCR fixes: الركبة, بدّل). TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000007',
    'G5',
    '00000000-0000-4000-8000-000000000001',
    'رفع الحوض (الجسر)',
    'Glute Bridge',
    'strength',
    ARRAY['hip', 'pelvis', 'lower_back']::text[],
    ARRAY[
      'استلقِ على ظهرك مع ثني الركبتين.',
      'ارفع الحوض حتى يصبح الجسم في خط مستقيم من الكتفين إلى الركبتين، ثم انزل ببطء.'
    ]::text[],
    ARRAY[
      'Lie on your back with knees bent.',
      'Lift the hips until shoulders, hips, and knees form a straight line. Lower slowly.'
    ]::text[],
    'تقوية عضلات الأرداف والحوض وتحسين ثبات أسفل الظهر.',
    'Strengthen buttocks and pelvis, stabilise lower back.',
    ARRAY['glutes', 'lower_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['mat']::text[],
    '{"id":"G5","camera":"side","prop":"mat","anchor":"feet","muscles":["glutes","lower_back"],"arrow":{"x1":143,"y1":146,"x2":143,"y2":122},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":143.24,"rootY":159.98,"pelvisTilt":-109.5,"torsoBend":0,"neckAngle":8,"headTilt":8,"shoulderL":27,"elbowL":-4,"shoulderR":28,"elbowR":-4,"hipL":0,"kneeL":86.2,"ankleL":23.3,"hipR":0,"kneeR":86.2,"ankleR":23.3,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":146,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":0,"headTilt":-8,"shoulderL":8,"elbowL":-4,"shoulderR":10,"elbowR":-4,"hipL":-43.35,"kneeL":100.95,"ankleL":32.4,"hipR":-43.35,"kneeR":100.95,"ankleR":32.4,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #5 (OCR fix: ببطء). TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000008',
    'G6',
    '00000000-0000-4000-8000-000000000001',
    'إرجاع الذقن للخلف',
    'Chin Tuck',
    'strength',
    ARRAY['neck']::text[],
    ARRAY[
      'اجلس أو قف بوضع مستقيم.',
      'اسحب الذقن للخلف دون خفض الرأس، واثبت 5 ثوانٍ ثم استرخِ.'
    ]::text[],
    ARRAY[
      'Sit or stand upright.',
      'Pull the chin straight back without lowering the head. Hold 5 seconds, then relax.'
    ]::text[],
    'تقوية عضلات الرقبة العميقة وتحسين وضع الرأس.',
    'Strengthen deep neck muscles, improve head posture.',
    ARRAY['neck']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    5,
    30,
    'slow-3s',
    false,
    ARRAY['none']::text[],
    '{"id":"G6","camera":"side","prop":"chair","anchor":"hips","muscles":["neck"],"arrow":{"x1":174,"y1":78,"x2":154,"y2":78},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":148,"rootY":145,"pelvisTilt":0,"torsoBend":0,"neckAngle":16,"headTilt":-14,"shoulderL":-30,"elbowL":-50,"shoulderR":-30,"elbowR":-50,"hipL":-90,"kneeL":90,"ankleL":0,"hipR":-90,"kneeR":90,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":5000,"easing":"easeInOut","pose":{"rootX":148,"rootY":145,"pelvisTilt":0,"torsoBend":0,"neckAngle":-6,"headTilt":6,"shoulderL":-30,"elbowL":-50,"shoulderR":-30,"elbowR":-50,"hipL":-90,"kneeL":90,"ankleL":0,"hipR":-90,"kneeR":90,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":148,"rootY":145,"pelvisTilt":0,"torsoBend":0,"neckAngle":16,"headTilt":-14,"shoulderL":-30,"elbowL":-50,"shoulderR":-30,"elbowR":-50,"hipL":-90,"kneeL":90,"ankleL":0,"hipR":-90,"kneeR":90,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Strengthening & Mobility sheet #6. TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000009',
    'B1',
    '00000000-0000-4000-8000-000000000001',
    'سحب الشريط للظهر',
    'Resistance Band Row',
    'band',
    ARRAY['upper_back', 'shoulder']::text[],
    ARRAY[
      'اجلس أو قف مستقيماً.',
      'أمسك الشريط المطاطي واسحبه نحو الجسم مع تقريب لوحي الكتف.'
    ]::text[],
    ARRAY[
      'Sit or stand upright.',
      'Hold the elastic band and pull toward the body, bringing the shoulder blades together.'
    ]::text[],
    'تقوية عضلات منتصف الظهر وتحسين الكتفين.',
    'Strengthen mid-back and shoulders.',
    ARRAY['upper_back', 'shoulders']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['elastic_band']::text[],
    '{"id":"B1","camera":"side","prop":"none","anchor":"feet","muscles":["upper_back","shoulders"],"arrow":{"x1":204,"y1":98,"x2":170,"y2":98},"bandAttachment":{"from":"handL","to":"anchorWall","restLength":88},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":146,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-82,"elbowL":-6,"shoulderR":-80,"elbowR":-8,"hipL":0,"kneeL":0,"ankleL":0,"hipR":0,"kneeR":0,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":146,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":24,"elbowL":-108,"shoulderR":22,"elbowR":-106,"hipL":0,"kneeL":0,"ankleL":0,"hipR":0,"kneeR":0,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":146,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-82,"elbowL":-6,"shoulderR":-80,"elbowR":-8,"hipL":0,"kneeL":0,"ankleL":0,"hipR":0,"kneeR":0,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Elastic Band sheet #7 (OCR fixes: الشريط المطاطي, نحو, لوحي الكتف). TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000010',
    'B2',
    '00000000-0000-4000-8000-000000000001',
    'الدوران الخارجي للكتف',
    'Band Shoulder External Rotation',
    'band',
    ARRAY['shoulder']::text[],
    ARRAY[
      'ثبّت الشريط بجانبك، والكوع ملاصق للجسم بزاوية 90 درجة.',
      'حرّك الساعد للخارج ضد مقاومة الشريط ببطء، ثم عد ببطء.'
    ]::text[],
    ARRAY[
      'Fix the band at your side with the elbow beside the body bent 90 degrees.',
      'Rotate the forearm outward against the band slowly, then return slowly.'
    ]::text[],
    'تقوية عضلات الكفة المدورة وتحسين ثبات مفصل الكتف.',
    'Strengthen the rotator-cuff muscles, improve shoulder stability.',
    ARRAY['shoulders']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['elastic_band']::text[],
    '{"id":"B2","camera":"front","prop":"none","anchor":"feet","muscles":["shoulders"],"arrow":{"x1":166,"y1":124,"x2":198,"y2":124,"curved":true},"bandAttachment":{"from":"handL","to":"handR","restLength":24},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":5,"elbowL":-20,"shoulderR":-4,"elbowR":-78,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":5,"elbowL":-20,"shoulderR":-4,"elbowR":88,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":5,"elbowL":-20,"shoulderR":-4,"elbowR":-78,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Elastic Band sheet #8 (OCR fix: ببطء). TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000011',
    'B3',
    '00000000-0000-4000-8000-000000000001',
    'فتح الشريط أمام الصدر',
    'Band Pull Apart',
    'band',
    ARRAY['shoulder', 'upper_back']::text[],
    ARRAY[
      'أمسك الشريط باليدين أمام الصدر.',
      'اسحب الشريط للخارج حتى تتباعد اليدان وتنفتح الذراعان للجانبين.'
    ]::text[],
    ARRAY[
      'Hold the band in both hands at chest height.',
      'Pull it outward until the arms open to the sides.'
    ]::text[],
    'تقوية عضلات الكتف الخلفية والجزء العلوي من الظهر وتحسين الوضعية.',
    'Strengthen rear shoulders and upper back, improve posture.',
    ARRAY['shoulders', 'upper_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    false,
    ARRAY['elastic_band']::text[],
    '{"id":"B3","camera":"front","prop":"none","anchor":"feet","muscles":["shoulders","upper_back"],"arrow":{"x1":180,"y1":92,"x2":214,"y2":92},"bandAttachment":{"from":"handL","to":"handR","restLength":26},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":55,"elbowL":-125,"shoulderR":55,"elbowR":-125,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":90,"elbowL":0,"shoulderR":90,"elbowR":0,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":55,"elbowL":-125,"shoulderR":55,"elbowR":-125,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Elastic Band sheet #9 (OCR fix: تتباعد اليدان للجانبين). TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000012',
    'B4',
    '00000000-0000-4000-8000-000000000001',
    'فتح الركبة مع الشريط',
    'Banded Clamshell',
    'band',
    ARRAY['hip', 'pelvis']::text[],
    ARRAY[
      'استلقِ على جانبك مع ثني الركبتين، وضع الشريط حول الفخذين.',
      'ارفع الركبة العلوية لأعلى دون تحريك الحوض، ثم أنزلها.'
    ]::text[],
    ARRAY[
      'Lie on your side with knees bent and the band around the thighs.',
      'Lift the top knee without moving the pelvis, then lower.'
    ]::text[],
    'تقوية عضلات الورك الجانبية وتحسين ثبات الحوض.',
    'Strengthen the side hip muscles, improve pelvic stability.',
    ARRAY['outer_hip', 'glutes']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    3,
    10,
    3,
    30,
    'slow-3s',
    true,
    ARRAY['mat', 'elastic_band']::text[],
    '{"id":"B4","camera":"front","prop":"mat","anchor":"pelvis_side","muscles":["outer_hip","glutes"],"arrow":{"x1":174,"y1":154,"x2":174,"y2":128,"curved":true},"bandAttachment":{"from":"thighL","to":"thighR","restLength":6},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":140,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":-6,"headTilt":-8,"shoulderL":16,"elbowL":-65,"shoulderR":-50,"elbowR":-70,"hipL":-48,"kneeL":100,"ankleL":38,"hipR":-48,"kneeR":100,"ankleR":38,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":3000,"easing":"easeInOut","pose":{"rootX":140,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":-6,"headTilt":-8,"shoulderL":16,"elbowL":-65,"shoulderR":-50,"elbowR":-70,"hipL":-82,"kneeL":104,"ankleL":48,"hipR":-48,"kneeR":100,"ankleR":38,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":140,"rootY":176,"pelvisTilt":-90,"torsoBend":0,"neckAngle":-6,"headTilt":-8,"shoulderL":16,"elbowL":-65,"shoulderR":-50,"elbowR":-70,"hipL":-48,"kneeL":100,"ankleL":38,"hipR":-48,"kneeR":100,"ankleR":38,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Elastic Band sheet #10. TODO_THERAPIST_REVIEW: common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000013',
    'S1',
    '00000000-0000-4000-8000-000000000001',
    'إطالة العضلات الأمامية للحوض',
    'Hip Flexor Stretch',
    'stretch',
    ARRAY['hip', 'pelvis']::text[],
    ARRAY[
      'من وضع نصف ركوع، ادفع الحوض للأمام برفق.',
      'استمر حتى تشعر بإطالة في مقدمة الفخذ والحوض.'
    ]::text[],
    ARRAY[
      'Start in a half-kneeling position.',
      'Push the hips forward gently until a stretch is felt in the front of the thigh and hip.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['hip_flexors']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    7,
    12,
    30,
    'slow-3s',
    true,
    ARRAY['mat']::text[],
    '{"id":"S1","camera":"side","prop":"mat","anchor":"feet","muscles":["hip_flexors"],"arrow":{"x1":146,"y1":132,"x2":174,"y2":132},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":152,"rootY":146,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-8,"elbowL":-14,"shoulderR":6,"elbowR":-10,"hipL":-90,"kneeL":90,"ankleL":0,"hipR":0,"kneeR":90,"ankleR":-90,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":12000,"easing":"easeInOut","pose":{"rootX":152,"rootY":146,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-8,"elbowL":-14,"shoulderR":6,"elbowR":-10,"hipL":-102,"kneeL":102,"ankleL":0,"hipR":18,"kneeR":72,"ankleR":-90,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":152,"rootY":146,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-8,"elbowL":-14,"shoulderR":6,"elbowR":-10,"hipL":-90,"kneeL":90,"ankleL":0,"hipR":0,"kneeR":90,"ankleR":-90,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Stretching sheet #1 (OCR fixes: نصف ركوع، حتى تشعر، مقدمة الفخذ). TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000014',
    'S2',
    '00000000-0000-4000-8000-000000000001',
    'إطالة عضلات الصدر (الدفع على الحائط)',
    'Pectoral Stretch, Push Against Wall',
    'stretch',
    ARRAY['chest', 'shoulder']::text[],
    ARRAY[
      'ضع كلتا اليدين على الحائط بمستوى الكتفين.',
      'ادفع الجسم للأمام برفق حتى تشعر بإطالة في عضلات الصدر.'
    ]::text[],
    ARRAY[
      'Place both hands on a wall at shoulder height.',
      'Lean the body forward gently until a stretch is felt in the chest muscles.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['chest', 'shoulders']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    7,
    12,
    30,
    'slow-3s',
    false,
    ARRAY['wall']::text[],
    '{"id":"S2","camera":"side","prop":"wall","anchor":"feet","muscles":["chest","shoulders"],"arrow":{"x1":210,"y1":98,"x2":236,"y2":98},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":204,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-85,"elbowL":-16,"shoulderR":-85,"elbowR":-16,"hipL":0,"kneeL":0,"ankleL":0,"hipR":0,"kneeR":0,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":12000,"easing":"easeInOut","pose":{"rootX":204,"rootY":110,"pelvisTilt":12,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-94,"elbowL":-42,"shoulderR":-94,"elbowR":-42,"hipL":-12,"kneeL":0,"ankleL":0,"hipR":-12,"kneeR":0,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":204,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":-85,"elbowL":-16,"shoulderR":-85,"elbowR":-16,"hipL":0,"kneeL":0,"ankleL":0,"hipR":0,"kneeR":0,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Stretching sheet #2. TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000015',
    'S3',
    '00000000-0000-4000-8000-000000000001',
    'إطالة العضلة شبه المنحرفة العلوية',
    'Upper Trapezius Stretch',
    'stretch',
    ARRAY['neck', 'shoulder']::text[],
    ARRAY[
      'أمل الرأس برفق نحو أحد الجانبين مع إبقاء الكتف الآخر مسترخياً ومنخفضاً.',
      'كرر على الجانب الآخر.'
    ]::text[],
    ARRAY[
      'Tilt the head sideways toward one shoulder while keeping the other shoulder relaxed and low.',
      'Repeat on the other side.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['upper_traps', 'neck']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    7,
    12,
    30,
    'slow-3s',
    true,
    ARRAY['none']::text[],
    '{"id":"S3","camera":"front","prop":"none","anchor":"feet","muscles":["upper_traps","neck"],"arrow":{"x1":162,"y1":42,"x2":184,"y2":56,"curved":true},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":8,"elbowL":-6,"shoulderR":8,"elbowR":-6,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":12000,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":15,"headTilt":14,"shoulderL":8,"elbowL":-6,"shoulderR":8,"elbowR":-6,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":160,"rootY":110,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":8,"elbowL":-6,"shoulderR":8,"elbowR":-6,"hipL":5,"kneeL":-5,"ankleL":0,"hipR":5,"kneeR":-5,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Stretching sheet #3 (OCR fix: إبقاء). TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8100-000000000016',
    'S4',
    '00000000-0000-4000-8000-000000000001',
    'الدوران اللطيف للجزء العلوي من الظهر',
    'Gentle Thoracic Rotation',
    'stretch',
    ARRAY['upper_back']::text[],
    ARRAY[
      'اجلس بوضع مستقيم مع تقاطع الذراعين على الصدر.',
      'لف الجزء العلوي من الجسم برفق إلى أحد الجانبين، ثم عد وكرر على الجانب الآخر.'
    ]::text[],
    ARRAY[
      'Sit upright with arms crossed on chest.',
      'Rotate the upper body gently to one side, return, and repeat on the other side.'
    ]::text[],
    'TODO_THERAPIST_REVIEW',
    'TODO_THERAPIST_REVIEW',
    ARRAY['upper_back']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    ARRAY['TODO_THERAPIST_REVIEW']::text[],
    'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
    'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
    2,
    7,
    12,
    30,
    'slow-3s',
    true,
    ARRAY['chair']::text[],
    '{"id":"S4","camera":"front","prop":"chair","anchor":"hips","muscles":["upper_back"],"arrow":{"x1":144,"y1":92,"x2":176,"y2":92,"curved":true},"keyframes":[{"name":"start","durationMs":0,"easing":"easeInOut","pose":{"rootX":160,"rootY":142,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":28,"elbowL":-115,"shoulderR":28,"elbowR":-115,"hipL":85,"kneeL":-100,"ankleL":0,"hipR":85,"kneeR":-100,"ankleR":0,"spineTwist":0}},{"name":"peak","durationMs":2500,"holdMs":12000,"easing":"easeInOut","pose":{"rootX":160,"rootY":142,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":28,"elbowL":-115,"shoulderR":28,"elbowR":-115,"hipL":85,"kneeL":-100,"ankleL":0,"hipR":85,"kneeR":-100,"ankleR":0,"spineTwist":-0.9}},{"name":"return","durationMs":2500,"easing":"easeInOut","pose":{"rootX":160,"rootY":142,"pelvisTilt":0,"torsoBend":0,"neckAngle":0,"headTilt":0,"shoulderL":28,"elbowL":-115,"shoulderR":28,"elbowR":-115,"hipL":85,"kneeL":-100,"ankleL":0,"hipR":85,"kneeR":-100,"ankleR":0,"spineTwist":0}}],"status":"reviewed"}'::jsonb,
    NULL,
    'reviewed',
    'PhysioCare Stretching sheet #4. TODO_THERAPIST_REVIEW: unauthored goal and common mistakes.',
    '2026-01-01T00:00:00.000Z',
    '2026-01-01T00:00:00.000Z'
  )
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  steps_ar = EXCLUDED.steps_ar,
  steps_en = EXCLUDED.steps_en,
  goal_ar = EXCLUDED.goal_ar,
  goal_en = EXCLUDED.goal_en,
  muscles = EXCLUDED.muscles,
  mistakes_ar = EXCLUDED.mistakes_ar,
  mistakes_en = EXCLUDED.mistakes_en,
  breathing_ar = EXCLUDED.breathing_ar,
  breathing_en = EXCLUDED.breathing_en,
  default_sets = EXCLUDED.default_sets,
  default_reps = EXCLUDED.default_reps,
  default_hold_sec = EXCLUDED.default_hold_sec,
  default_rest_sec = EXCLUDED.default_rest_sec,
  left_right = EXCLUDED.left_right,
  equipment = EXCLUDED.equipment,
  animation_json = EXCLUDED.animation_json,
  status = EXCLUDED.status,
  source_notes = EXCLUDED.source_notes;

-- 6. Programs (Active Patient Program + 2 Templates)
INSERT INTO public.programs (
  id,
  patient_id,
  therapist_id,
  is_template,
  name_ar,
  name_en,
  phase,
  active,
  created_at
)
VALUES
  (
    '00000000-0000-4000-8200-000000000001',
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000001',
    false,
    'البرنامج العلاجي الأساسي — المرحلة الأولى',
    'Core Rehab Program — Phase 1',
    1,
    true,
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8200-000000000101',
    NULL,
    '00000000-0000-4000-8000-000000000001',
    true,
    'قالب روتين الصباح في السرير',
    'Morning In-Bed Routine Template',
    1,
    false,
    '2026-01-01T00:00:00.000Z'
  ),
  (
    '00000000-0000-4000-8200-000000000102',
    NULL,
    '00000000-0000-4000-8000-000000000001',
    true,
    'قالب آلام أسفل الظهر والرقبة الكامل',
    'Full Lower-Back & Neck Program Template',
    1,
    false,
    '2026-01-01T00:00:00.000Z'
  )
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  phase = EXCLUDED.phase,
  active = EXCLUDED.active;

-- 7. Sessions
INSERT INTO public.sessions (
  id,
  program_id,
  name_ar,
  name_en,
  habit_cue_ar,
  habit_cue_en,
  days_of_week,
  reminder_times,
  target_minutes,
  short_version_exercise_ids,
  order_index
)
VALUES
  (
    '00000000-0000-4000-8300-000000000001',
    '00000000-0000-4000-8200-000000000001',
    'روتين الصباح في السرير',
    'Morning In-Bed Routine',
    'قبل أن تنهض من السرير: 5 دقائق هادئة',
    'Before you get up: 5 calm minutes',
    ARRAY[0, 1, 2, 3, 4, 5, 6]::int[],
    ARRAY['07:30']::text[],
    5,
    ARRAY['00000000-0000-4000-8100-000000000001']::uuid[],
    0
  ),
  (
    '00000000-0000-4000-8300-000000000002',
    '00000000-0000-4000-8200-000000000001',
    'البرنامج اليومي',
    'Daily Rehab Program',
    'وقت الهدوء المسائي: تحرّك ببطء وتحكم',
    'Evening calm time: move slowly with control',
    ARRAY[0, 1, 2, 3, 4, 5, 6]::int[],
    ARRAY['18:00']::text[],
    25,
    ARRAY[
      '00000000-0000-4000-8100-000000000004',
      '00000000-0000-4000-8100-000000000007',
      '00000000-0000-4000-8100-000000000013'
    ]::uuid[],
    1
  ),
  (
    '00000000-0000-4000-8300-000000000101',
    '00000000-0000-4000-8200-000000000101',
    'روتين الصباح في السرير',
    'Morning In-Bed Routine',
    'قبل أن تنهض من السرير: 5 دقائق هادئة',
    'Before you get up: 5 calm minutes',
    ARRAY[0, 1, 2, 3, 4, 5, 6]::int[],
    ARRAY['07:30']::text[],
    5,
    ARRAY['00000000-0000-4000-8100-000000000001']::uuid[],
    0
  ),
  (
    '00000000-0000-4000-8300-000000000102',
    '00000000-0000-4000-8200-000000000102',
    'البرنامج اليومي الكامل',
    'Full Daily Rehab Program',
    'جلسة علاجية متكاملة للظهر والرقبة والكتف',
    'Complete rehab session for back, neck, and shoulder',
    ARRAY[0, 1, 2, 3, 4, 5, 6]::int[],
    ARRAY['18:00']::text[],
    25,
    ARRAY[
      '00000000-0000-4000-8100-000000000004',
      '00000000-0000-4000-8100-000000000007',
      '00000000-0000-4000-8100-000000000013'
    ]::uuid[],
    0
  )
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_en = EXCLUDED.name_en,
  habit_cue_ar = EXCLUDED.habit_cue_ar,
  habit_cue_en = EXCLUDED.habit_cue_en,
  days_of_week = EXCLUDED.days_of_week,
  reminder_times = EXCLUDED.reminder_times,
  target_minutes = EXCLUDED.target_minutes,
  short_version_exercise_ids = EXCLUDED.short_version_exercise_ids,
  order_index = EXCLUDED.order_index;

-- 8. Session Items
INSERT INTO public.session_items (
  id,
  session_id,
  exercise_id,
  order_index,
  sets,
  reps,
  hold_sec,
  rest_sec,
  side,
  duration_override_sec,
  notes_ar,
  notes_en
)
VALUES
  -- Morning In-Bed Routine
  ('00000000-0000-4000-8400-000000010001', '00000000-0000-4000-8300-000000000001', '00000000-0000-4000-8100-000000000001', 0, 2, 8, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000010002', '00000000-0000-4000-8300-000000000001', '00000000-0000-4000-8100-000000000002', 1, 2, 8, 3, 30, 'none', NULL, '', ''),
  -- Daily Rehab Program (14 exercises)
  ('00000000-0000-4000-8400-000000020001', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000003', 0, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020002', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000004', 1, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020003', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000005', 2, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020004', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000006', 3, 3, 10, 3, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020005', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000007', 4, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020006', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000008', 5, 3, 10, 5, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020007', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000009', 6, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020008', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000010', 7, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020009', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000011', 8, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020010', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000012', 9, 3, 10, 3, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020011', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000013', 10, 2, 7, 12, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020012', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000014', 11, 2, 7, 12, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020013', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000015', 12, 2, 7, 12, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000020014', '00000000-0000-4000-8300-000000000002', '00000000-0000-4000-8100-000000000016', 13, 2, 7, 12, 30, 'alternate', NULL, '', ''),
  -- Template: Morning In-Bed Routine
  ('00000000-0000-4000-8400-000000030001', '00000000-0000-4000-8300-000000000101', '00000000-0000-4000-8100-000000000001', 0, 2, 8, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000030002', '00000000-0000-4000-8300-000000000101', '00000000-0000-4000-8100-000000000002', 1, 2, 8, 3, 30, 'none', NULL, '', ''),
  -- Template: Full Lower-Back & Neck Program
  ('00000000-0000-4000-8400-000000040001', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000003', 0, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040002', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000004', 1, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040003', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000005', 2, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040004', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000006', 3, 3, 10, 3, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040005', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000007', 4, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040006', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000008', 5, 3, 10, 5, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040007', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000009', 6, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040008', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000010', 7, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040009', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000011', 8, 3, 10, 3, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040010', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000012', 9, 3, 10, 3, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040011', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000013', 10, 2, 7, 12, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040012', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000014', 11, 2, 7, 12, 30, 'none', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040013', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000015', 12, 2, 7, 12, 30, 'alternate', NULL, '', ''),
  ('00000000-0000-4000-8400-000000040014', '00000000-0000-4000-8300-000000000102', '00000000-0000-4000-8100-000000000016', 13, 2, 7, 12, 30, 'alternate', NULL, '', '')
ON CONFLICT (id) DO UPDATE SET
  sets = EXCLUDED.sets,
  reps = EXCLUDED.reps,
  hold_sec = EXCLUDED.hold_sec,
  rest_sec = EXCLUDED.rest_sec,
  side = EXCLUDED.side,
  order_index = EXCLUDED.order_index;
