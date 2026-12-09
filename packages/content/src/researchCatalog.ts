import type { ExerciseMistake, ExerciseSource, ExerciseYouTube } from '@tamreenak/core';

export interface ExerciseResearchEntry {
  goal_ar?: string;
  goal_en?: string;
  mistakes: ExerciseMistake[];
  youtube: ExerciseYouTube;
  sources: ExerciseSource[];
  discrepancies: string[];
}

const ACCESSED = '2026-12-09';

export const EXERCISE_RESEARCH: Record<string, ExerciseResearchEntry> = {
  M1: {
    goal_ar: 'تخفيف تيبّس أسفل الظهر الصباحي واستعادة مرونة الدوران القطني برفق.',
    goal_en: 'Ease morning lower-back stiffness and gently restore lumbar rotational mobility.',
    mistakes: [
      {
        title_ar: 'رفع الكتفين عن السرير',
        title_en: 'Lifting shoulders off the bed',
        explanation_ar:
          'ترك الكتف يرتفع يقلل الدوران الحقيقي في أسفل الظهر؛ أبقِ الكتفين ملامسين للسطح.',
        explanation_en:
          'Allowing the opposite shoulder to lift shifts motion up the spine; keep both shoulder blades flat.',
      },
      {
        title_ar: 'إسقاط الركبتين بسرعة',
        title_en: 'Letting knees drop too fast',
        explanation_ar:
          'الهبوط السريع قد يهيّج المفاصل أو العضلات الصباحية؛ تحكّم في النزول والعودة ببطء.',
        explanation_en:
          'Dropping quickly without muscular control can irritate stiff facet joints; roll slowly through a comfortable arc.',
      },
      {
        title_ar: 'إجبار الركبتين للوصول إلى السرير رغم الألم',
        title_en: 'Forcing full range through pain',
        explanation_ar: 'لا تدفع الركبتين لملامسة المرتبة إذا شعرت بشد حاد؛ اكتفِ بالمدى المريح.',
        explanation_en:
          'Stop within a mild stretch rather than forcing knees all the way down if pinching or sharp pain occurs.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=dJzXr_VRHk0',
      title: 'Knee Rolls (Lumbar Rotation)',
      channel: 'Advantage Physiotherapy Ltd',
      duration: '01:00',
      language: 'en',
      why_chosen:
        'Concise physiotherapy demonstration showing knees together and shoulders anchored.',
      differences: 'Demonstrated on a plinth/mat rather than a home mattress.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['lumbar rotation knee rolls physiotherapy'],
    },
    sources: [
      {
        title: 'Back exercises in 15 minutes a day',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859',
        accessed_at: ACCESSED,
      },
      {
        title: 'Back mobility exercises',
        publisher: 'Cambridge University Hospitals NHS',
        url: 'https://www.cuh.nhs.uk/patient-information/back-mobility-exercises/',
        accessed_at: ACCESSED,
      },
      {
        title: 'Low back pain — Physiotherapy and exercises',
        publisher: "Guy's and St Thomas' NHS Foundation Trust",
        url: 'https://www.guysandstthomas.nhs.uk/health-information/low-back-pain/physiotherapy-and-exercises',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [
      'Morning clinician note marks the entire M1+M2 wake-up routine as 5 minutes total; modelled as wake_up phase items.',
    ],
  },

  M2: {
    goal_ar: 'تنشيط عضلات الحوض والأرداف تدريجياً قبل النهوض لتخفيف الحمل الصباحي عن أسفل الظهر.',
    goal_en:
      'Gently activate glutes and posterior chain before getting out of bed to unload the lower spine.',
    mistakes: [
      {
        title_ar: 'تقويس أسفل الظهر في القمة',
        title_en: 'Over-arching the lower back',
        explanation_ar:
          'رفع الحوض أعلى من خط الركبتين–الكتفين ينقل الجهد للفقرات القطنية بدلاً من الأرداف.',
        explanation_en:
          'Pushing higher than a straight shoulder-hip-knee line shifts load onto the lumbar spine.',
      },
      {
        title_ar: 'حبس النفس أثناء الثبات',
        title_en: 'Holding breath at the top',
        explanation_ar: 'حبس النفس يرفع التوتر العام؛ تنفّس بهدوء مع شد لطيف للبطن والأرداف.',
        explanation_en:
          'Breath-holding elevates trunk stiffness excessively; exhale smoothly on lift and breathe normally during hold.',
      },
      {
        title_ar: 'دفع القدمين بعيداً عن الحوض',
        title_en: 'Placing feet too far away',
        explanation_ar: 'إبعاد القدمين يسبّب شدّاً في عضلات الفخذ الخلفية؛ قرّب الكعبين بمحاذاة مريحة.',
        explanation_en:
          'Setting heels too far forward overloads the hamstrings and may trigger cramping.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=Mouui3-h2Mc',
      title: 'How to do a Lumbar Bridge Basic',
      channel: 'Rehab My Patient',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clear supine bridging form tailored to lumbar rehabilitation.',
      differences: 'Performed on a firm plinth instead of a home mattress.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['lumbar bridge supine physiotherapy'],
    },
    sources: [
      {
        title: 'Back exercises in 15 minutes a day',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859',
        accessed_at: ACCESSED,
      },
      {
        title: 'Glute Bridges: How To Do Them and Form Tips',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/glute-bridges',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [
      'Performed on a soft mattress during wake-up rather than a firm exercise mat as in G5; softer surface slightly increases compliance and reduces heel traction.',
    ],
  },

  G1: {
    goal_ar: 'تقوية عضلات البطن العميقة وتحسين ثبات أسفل الظهر.',
    goal_en: 'Strengthen deep abdominals and improve lower-back stability.',
    mistakes: [
      {
        title_ar: 'حبس النفس أو ضغط الضلوع للأسفل',
        title_en: 'Holding breath or bearing down',
        explanation_ar: 'حافظ على تنفس طبيعي هادئ دون حبس الهواء أثناء شدّ البطن.',
        explanation_en:
          'Maintain smooth tidal breathing rather than holding your breath or straining downward.',
      },
      {
        title_ar: 'تحريك الحوض أو رفع الظهر',
        title_en: 'Tilting the pelvis aggressively',
        explanation_ar: 'يجب أن يبقى الحوض والعمود الفقري ثابتين؛ التنشيط داخلي ولطيف.',
        explanation_en: 'Keep the pelvis and spine still during isolated deep core activation.',
      },
      {
        title_ar: 'الشد المفرط بالعضلات السطحية',
        title_en: 'Gripping too hard with outer abs',
        explanation_ar: 'سحب لطيف بنسبة 20–30% أفضل من الشد الأقصى لتدريب الثبات العميق.',
        explanation_en:
          'A gentle 20–30% contraction targets the transversus abdominis without fatiguing superficial flexors.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=i_LLF7HNyv0',
      title: 'Abdominal Drawing-In Maneuver (ADIM)',
      channel: 'Dr Donald A Ozello DC, NSCA-CPT',
      duration: '02:00',
      language: 'en',
      why_chosen: 'Explains the supine abdominal drawing-in cue matching the Arabic instruction.',
      differences: 'Titles the movement ADIM rather than global bracing.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['abdominal drawing in maneuver physical therapy'],
    },
    sources: [
      {
        title: 'Effect of the Abdominal Draw-In Maneuver and Bracing on Abdominal Muscle Thickness',
        publisher: 'PubMed Central (NIH)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7712241/',
        accessed_at: ACCESSED,
      },
      {
        title: 'Exercises to improve your core strength',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [
      'English title says Abdominal Bracing while Arabic/English step cues describe gentle drawing-in (ADIM) while breathing normally.',
    ],
  },

  G2: {
    goal_ar: 'تحسين حركة الحوض والتحكم في أسفل الظهر.',
    goal_en: 'Improve pelvic mobility and lower-back control.',
    mistakes: [
      {
        title_ar: 'دفع الأرض بقوة بالقدمين',
        title_en: 'Pushing hard through the feet',
        explanation_ar: 'المطلوب إمالة الحوض بالبطن لا رفع الجسم بالدفع القوي من الرجلين.',
        explanation_en:
          'Initiate the gentle rock from your lower abdominals rather than shoving heels into the floor.',
      },
      {
        title_ar: 'شدّ الرقبة أو الكتفين للأعلى',
        title_en: 'Tensing the neck and shoulders',
        explanation_ar: 'أبقِ أعلى الظهر والذراعين والرقبة في استرخاء كامل.',
        explanation_en: 'Keep upper back, arms, and jaw completely relaxed against the mat.',
      },
      {
        title_ar: 'رفع الأرداف عن الأرض',
        title_en: 'Lifting hips off the floor',
        explanation_ar:
          'تحريك الحوض حركة صغيرة والوركان ملامسان للبساط؛ الرفع الكامل هو تمرين الجسر.',
        explanation_en:
          'Keep the tailbone resting on the mat during the rock; full hip elevation turns the move into a bridge.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=U0dfnyfhpwk',
      title: 'How to Do a Supine Pelvic Tilt | MedBridge',
      channel: 'Medbridge',
      duration: '01:00',
      language: 'en',
      why_chosen:
        'Clinical Medbridge instructional demonstration showing subtle lumbar flattening.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['supine pelvic tilt medbridge'],
    },
    sources: [
      {
        title: 'Pelvic tilt exercise',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/labor-and-delivery/multimedia/pelvic-tilt-exercise/img-20006410',
        accessed_at: ACCESSED,
      },
      {
        title: 'Pelvic Tilt overview',
        publisher: 'Cleveland Clinic',
        url: 'https://my.clevelandclinic.org/health/diseases/pelvic-tilt',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  G3: {
    goal_ar: 'تحسين مرونة حركة العمود الفقري.',
    goal_en: 'Improve spinal flexion-extension mobility.',
    mistakes: [
      {
        title_ar: 'مدّ الرقبة للأعلى بعنف',
        title_en: 'Snapping the head sharply upward',
        explanation_ar: 'انظر للأمام برفق دون ضغط مؤخر الرقبة عند تقويس الظهر للأسفل.',
        explanation_en: 'Lift gaze only gently ahead instead of crunching the cervical spine.',
      },
      {
        title_ar: 'ثني المرفقين بدلاً من تحريك العمود الفقري',
        title_en: 'Bending elbows instead of moving spine',
        explanation_ar: 'حافظ على استقامة الذراعين تحت الكتفين لتتركز الحركة في الفقرات.',
        explanation_en:
          'Keep arms straight under shoulders so motion occurs rhythmically along the spine.',
      },
      {
        title_ar: 'الإسراع في التكرارات',
        title_en: 'Rushing through spinal segments',
        explanation_ar: 'أدِّ الحركة ببطء متزامنة مع الشهيق والزفير.',
        explanation_en: 'Move slowly in sync with breathing rather than bouncing at end ranges.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=JJkjIKlimW8',
      title: 'Cat & Camel',
      channel: 'Royal Free London NHS Foundation Trust',
      duration: '01:00',
      language: 'en',
      why_chosen:
        'Official NHS hospital physiotherapy channel demonstrating controlled quadruped spinal flexion and extension.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['cat camel Royal Free NHS'],
    },
    sources: [
      {
        title: 'Cat-Cow Stretch: How To Do It and Benefits',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/cat-cow-stretch',
        accessed_at: ACCESSED,
      },
      {
        title: 'Cat-Camel Exercise',
        publisher: 'MyHealth Alberta',
        url: 'https://myhealth.alberta.ca/Health/pages/conditions.aspx?hwid=abk4473',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  G4: {
    goal_ar: 'تقوية عضلات الجذع وتحسين التوازن والتحكم الحركي.',
    goal_en: 'Strengthen trunk stabilizers and improve balance and motor control.',
    mistakes: [
      {
        title_ar: 'ميل الحوض إلى الجانب أو تقوّس الظهر',
        title_en: 'Rotating the pelvis or arching low back',
        explanation_ar:
          'لا ترفع الساق أعلى من مستوى الورك؛ أبقِ الحوض موازياً للأرض كأن فوقه كوب ماء.',
        explanation_en:
          'Avoid lifting the leg past hip height; keep pelvis level to prevent lumbar hyperextension.',
      },
      {
        title_ar: 'رفع الذقن للأعلى أثناء المد',
        title_en: 'Craning the neck upward',
        explanation_ar: 'وجّه نظرك إلى البساط بين يديك للحفاظ على استقامة الرقبة.',
        explanation_en: 'Keep gaze aimed down at the mat so the cervical spine stays neutral.',
      },
      {
        title_ar: 'فقدان الاتزان بالحركة السريعة',
        title_en: 'Swinging limbs with momentum',
        explanation_ar: 'مدّ الذراع والساق المعاكسة بثبات وبطء لمدة ثانيتين ثم اثبت بتركيز.',
        explanation_en:
          'Extend arm and opposite leg slowly with control instead of kicking backward.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=ww-6lRXvI9Y',
      title: 'Physical Therapy - Bird Dog Exercise',
      channel: 'ChoosePT',
      duration: '01:00',
      language: 'en',
      why_chosen:
        'Official American Physical Therapy Association (ChoosePT) demonstration emphasizing anti-rotation core control.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['ChoosePT bird dog physical therapy'],
    },
    sources: [
      {
        title: 'Bird dog exercise for your core: How to do it safely',
        publisher: 'Harvard Health Publishing',
        url: 'https://www.harvardhealth.org/exercise-and-fitness/bird-dog-exercise-for-your-core-how-to-do-it-safely',
        accessed_at: ACCESSED,
      },
      {
        title: 'Spine Conditioning Program',
        publisher: 'AAOS OrthoInfo',
        url: 'https://www.orthoinfo.org/bodypart/back/spine-conditioning-program/',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  G5: {
    goal_ar: 'تقوية عضلات الأرداف والحوض وتحسين ثبات أسفل الظهر.',
    goal_en: 'Strengthen glutes and hips and improve lower-back stability.',
    mistakes: [
      {
        title_ar: 'تقويس أسفل الظهر في أعلى الحركة',
        title_en: 'Hyperextending lumbar spine at top',
        explanation_ar:
          'توقّف عندما تصبح الكتفان والحوض والركبتان في خط مستقيم، وشدّ الأرداف دون تقويس الظهر.',
        explanation_en:
          'Stop once shoulders, hips, and knees align smoothly; squeeze glutes without flaring ribs.',
      },
      {
        title_ar: 'اقتراب الركبتين للداخل أو تباعدهما',
        title_en: 'Letting knees collapse inward',
        explanation_ar: 'حافظ على ثبات الركبتين بمحاذاة الوركين طوال الصعود والنزول.',
        explanation_en: 'Keep knees tracking directly in line with hips and second toes.',
      },
      {
        title_ar: 'النزول السريع المفاجئ',
        title_en: 'Dropping hips too quickly',
        explanation_ar:
          'تحكّم في النزول لمدة 2.5 ثانية على الأقل للاستفادة من الانقباض المتحكّم فيه.',
        explanation_en: 'Lower smoothly over a slow count instead of dropping onto the mat.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=YRqoIM0u0PY',
      title: 'Wellness Wednesday: The glutes exercise you need to know',
      channel: 'Mayo Clinic',
      duration: '01:30',
      language: 'en',
      why_chosen: 'Direct Mayo Clinic patient instruction on safe glute bridge alignment.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['Mayo Clinic glute bridge youtube'],
    },
    sources: [
      {
        title: 'Back exercises in 15 minutes a day',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859',
        accessed_at: ACCESSED,
      },
      {
        title: 'Glute Bridges: How To Do Them and Form Tips',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/glute-bridges',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  G6: {
    goal_ar: 'تقوية عضلات الرقبة العميقة وتحسين وضع الرأس.',
    goal_en: 'Strengthen deep cervical flexors and improve head posture.',
    mistakes: [
      {
        title_ar: 'إمالة الرأس للأسفل أو الأعلى',
        title_en: 'Tilting chin down toward chest',
        explanation_ar: 'اسحب الرأس أفقياً للخلف كأنك تُغلق درجاً دون خفض أو رفع النظرة.',
        explanation_en:
          'Glide the chin straight horizontally back; avoid nodding your eyes up or down.',
      },
      {
        title_ar: 'رفع الكتفين أو تقويس الظهر',
        title_en: 'Hunching shoulders or arching spine',
        explanation_ar: 'أبقِ الكتفين مسترخيين ومنخفضين والظهر مدعوماً ومستقيماً.',
        explanation_en: 'Keep shoulders relaxed down and away from ears.',
      },
      {
        title_ar: 'الضغط بعنف يسبّب صداعاً أو تنميلاً',
        title_en: 'Jamming back too forcefully',
        explanation_ar: 'تكفي حركة لطيفة مع ثبات 5 ثوانٍ؛ خفّف القوة إن شعرت بعدم ارتياح.',
        explanation_en: 'Apply light controlled retraction; forcing end-range causes neck tension.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=1v9e8PdmqEI',
      title: 'How to do the Chin Tuck',
      channel: '[BackSpace] Chiropractic Fitness TV',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clear lateral visual of horizontal cervical retraction with neutral eyes.',
      differences: 'Demonstrated seated; matches seated/standing guidance.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['chin tuck exercise posture physical therapy'],
    },
    sources: [
      {
        title: 'Exercises To Improve Posture',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/posture-exercises',
        accessed_at: ACCESSED,
      },
      {
        title: 'Mayo Clinic Q and A: Proper posture and body alignment',
        publisher: 'Mayo Clinic News Network',
        url: 'https://newsnetwork.mayoclinic.org/discussion/mayo-clinic-q-and-a-proper-posture-and-body-alignment/',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  B1: {
    goal_ar: 'تقوية عضلات منتصف الظهر وتحسين الكتفين.',
    goal_en: 'Strengthen mid-back muscles and improve shoulder posture.',
    mistakes: [
      {
        title_ar: 'رفع الكتفين نحو الأذنين',
        title_en: 'Shrugging shoulders up',
        explanation_ar: 'اسحب لوحي الكتف للخلف والأسفل وليس للأعلى نحو الرقبة.',
        explanation_en: 'Depress shoulder blades away from the ears before pulling elbows back.',
      },
      {
        title_ar: 'إرجاع الجذع للخلف بالزخم',
        title_en: 'Leaning torso backward to pull',
        explanation_ar: 'أبقِ الجذع مستقيماً وثابتاً لتعمل عضلات الظهر واللوحين بفعالية.',
        explanation_en: 'Keep trunk upright and still rather than rocking backward with momentum.',
      },
      {
        title_ar: 'إفلات الشريط بسرعة',
        title_en: 'Snapping forward on return',
        explanation_ar: 'قاوم عودة الشريط المطاطي ببطء لمدة 2.5 ثانية.',
        explanation_en:
          'Control the eccentric return smoothly so the band does not jerk arms forward.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=3DzjYvsAU8Y',
      title: 'How to Do a Standing Shoulder Row with Anchored Resistance | MedBridge',
      channel: 'Medbridge',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clinical Medbridge demonstration of anchored resistance band scapular rows.',
      differences: 'Standing anchored variation; seated anchor works identically.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['resistance band row Medbridge'],
    },
    sources: [
      {
        title: 'Rotator Cuff and Shoulder Conditioning Program',
        publisher: 'AAOS OrthoInfo',
        url: 'https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/',
        accessed_at: ACCESSED,
      },
      {
        title: 'Resistance Band Row: How to Do It',
        publisher: 'Nuprana Health',
        url: 'https://www.nupranahealth.com/exercises/band-row',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  B2: {
    goal_ar: 'تقوية عضلات الكفة المدورة وتحسين ثبات مفصل الكتف.',
    goal_en: 'Strengthen rotator cuff muscles and improve shoulder joint stability.',
    mistakes: [
      {
        title_ar: 'ابتعاد المرفق عن الجذع',
        title_en: 'Letting elbow drift away from ribs',
        explanation_ar: 'أبقِ المرفق ملتصقاً بالجنب (ويمكن وضع منشفة ملفوفة تحته للتثبيت).',
        explanation_en:
          'Pin the elbow at 90 degrees against the side; tucking a rolled towel helps prevent cheating.',
      },
      {
        title_ar: 'تدوير الجذع مع اليد',
        title_en: 'Twisting the trunk outward',
        explanation_ar: 'يجب أن تتحرك الساعد والكتف فقط مع بقاء الصدر للأمام.',
        explanation_en:
          'Rotate only the forearm outward while keeping chest and pelvis facing squarely forward.',
      },
      {
        title_ar: 'مقاومة ثقيلة جداً',
        title_en: 'Using an overly heavy band',
        explanation_ar: 'عضلات الكفة المدورة صغيرة وتحتاج مقاومة خفيفة بمدى ناعم دون ألم.',
        explanation_en:
          'Rotator cuff musculature responds best to light load and strict pain-free control.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=ybNV36DoRfY',
      title: 'Banded Shoulder External Rotation | Band | Strength and Conditioning Exercises',
      channel: 'Rehab My Patient',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clear side-anchored 90-degree elbow external rotation rehab tutorial.',
      differences:
        'Shows band anchored to wall/door; contralateral hand anchor is clinically equivalent.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['banded shoulder external rotation rehab'],
    },
    sources: [
      {
        title: 'Rotator Cuff and Shoulder Conditioning Program',
        publisher: 'AAOS OrthoInfo',
        url: 'https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/',
        accessed_at: ACCESSED,
      },
      {
        title: '6 Best Exercises for Rotator Cuff Tears',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/rotator-cuff-tear-exercises-stretches',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  B3: {
    goal_ar: 'تقوية عضلات الكتف الخلفية والجزء العلوي من الظهر وتحسين الوضعية.',
    goal_en: 'Strengthen posterior shoulders and upper back and improve posture.',
    mistakes: [
      {
        title_ar: 'ثني المرفقين كحركة تجديف',
        title_en: 'Bending elbows like a row',
        explanation_ar: 'أبقِ الذراعين ممدودتين بمستوى الكتف مع ثني بسيط جداً لحماية المفصل.',
        explanation_en:
          'Keep elbows straight with only a soft unlock so work stays in rear delts and rhomboids.',
      },
      {
        title_ar: 'رفع الكتفين للأعلى وتقويس الظهر',
        title_en: 'Shrugging shoulders or arching low back',
        explanation_ar: 'اسحب لوحي الكتف للخلف مع ثبات البطن والضلوع دون تقويس أسفل الظهر.',
        explanation_en: 'Keep ribcage stacked over pelvis and shoulders pressed down.',
      },
      {
        title_ar: 'ارتخاء الشريط بين التكرارات',
        title_en: 'Losing band tension at the start',
        explanation_ar: 'حافظ على شد خفيف مستمر وتحكّم في العودة لمنتصف الصدر.',
        explanation_en: 'Maintain light baseline tension instead of letting hands snap together.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=M16fGLKysto',
      title: 'How to Do Scapular Retraction with Resistance Band | Medbridge',
      channel: 'Medbridge',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Medbridge video demonstrating controlled scapular pull-apart mechanics.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['Medbridge scapular retraction resistance band'],
    },
    sources: [
      {
        title: 'Upper Limb Therapy Band Exercises (Patient Leaflet)',
        publisher: 'Torbay and South Devon NHS',
        url: 'https://www.torbayandsouthdevon.nhs.uk/uploads/25303.pdf?last-updated=20230809',
        accessed_at: ACCESSED,
      },
      {
        title: 'How to Do Band Pull Aparts: Tips and Recommended Variations',
        publisher: 'Hinge Health',
        url: 'https://www.hingehealth.com/resources/articles/band-pull-aparts/',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  B4: {
    goal_ar: 'تقوية عضلات الورك الجانبية وتحسين ثبات الحوض.',
    goal_en: 'Strengthen lateral hip muscles and improve pelvic stability.',
    mistakes: [
      {
        title_ar: 'تدحرج الحوض للخلف عند رفع الركبة',
        title_en: 'Rolling pelvis backward to lift knee',
        explanation_ar:
          'أبقِ الوركين متعامدين تماماً مع الأرض؛ رفع ركبة أعلى بالتدحرج يُفقد التمرين فائدته.',
        explanation_en: 'Keep top hip stacked directly above bottom hip without twisting backward.',
      },
      {
        title_ar: 'انفصال الكعبين عن بعضهما',
        title_en: 'Letting ankles lift apart',
        explanation_ar: 'أبقِ القدمين والكعبين متلامسين طوال التمرين ليتحرك مفصل الورك فقط.',
        explanation_en: 'Keep insides of feet touching throughout the arc.',
      },
      {
        title_ar: 'مدّ الجذع للأمام بدلاً من الحفاظ على المحاذاة',
        title_en: 'Slumping forward instead of aligned posture',
        explanation_ar: 'حافظ على محاذاة الكتف والورك والكعب مع ثني الركبتين نحو 90°.',
        explanation_en: 'Align shoulders, hips, and heels along one line with knees bent forward.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=t0ASA5CxgKI',
      title: 'How to Do a Clamshell Exercise | MedBridge',
      channel: 'Medbridge',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clinical Medbridge demonstration emphasizing strict pelvic alignment.',
      differences:
        'Shown without elastic loop band; adding a band above knees follows exact same form.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['clamshell exercise Medbridge'],
    },
    sources: [
      {
        title: 'Exercises for Patellofemoral Pain Syndrome',
        publisher: 'Cleveland Clinic',
        url: 'https://health.clevelandclinic.org/exercises-for-patellofemoral-pain-syndrome-pfps',
        accessed_at: ACCESSED,
      },
      {
        title: 'The Banded Clamshell: A Simple Move for Stronger Glutes',
        publisher: 'NASM',
        url: 'https://www.nasm.org/resource-center/blog/training/the-banded-clamshell-a-simple-move-for-stronger-glutes',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  S1: {
    goal_ar: 'إطالة عضلات الورك الأمامية وتقليل شدّ أسفل الظهر الناتج عن الجلوس الطويل.',
    goal_en: 'Lengthen tight front-of-hip flexors and ease sitting-related anterior pelvic pull.',
    mistakes: [
      {
        title_ar: 'تقويس أسفل الظهر عند التقدم للأمام',
        title_en: 'Arching the lower back instead of tucking pelvis',
        explanation_ar: 'اشدد البطن والأرداف برفق لتثبيت الحوض قبل دفع الورك للأمام قليلاً.',
        explanation_en:
          'Squeeze the glute of the back leg and tuck tailbone under before shifting forward slightly.',
      },
      {
        title_ar: 'ميل الجذع للأمام',
        title_en: 'Leaning chest forward over front thigh',
        explanation_ar: 'أبقِ الصدر والعمود الفقري مستقيمين نحو الأعلى.',
        explanation_en: 'Keep torso upright and tall rather than hinging at the waist.',
      },
      {
        title_ar: 'وضع الركبة على أرض صلبة دون وسادة',
        title_en: 'Kneeling on a hard surface unpadded',
        explanation_ar: 'ضع وسادة أو منشفة مطوية تحت الركبة الخلفية لحمايتها.',
        explanation_en: 'Place a folded towel or mat beneath the kneeling knee.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=qWMXPKLFF2A',
      title: 'Half kneeling hip flexor stretch',
      channel: 'PFP media',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Visualizes half-kneeling alignment with padded knee and posterior pelvic tuck.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['half kneeling hip flexor stretch physical therapy'],
    },
    sources: [
      {
        title: 'A guide to basic stretches',
        publisher: 'Mayo Clinic',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848',
        accessed_at: ACCESSED,
      },
      {
        title: 'Take time to stretch',
        publisher: 'Harvard Health Publishing',
        url: 'https://www.harvardhealth.org/exercise-and-fitness/take-time-to-stretch-FV8ERJTB',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  S2: {
    goal_ar: 'فتح عضلات الصدر المشدودة وتحسين استقامة الكتفين وأعلى الظهر.',
    goal_en: 'Open tight pectoral muscles and reduce rounded-shoulder posture.',
    mistakes: [
      {
        title_ar: 'تقويس أسفل الظهر لدفع الصدر للأمام',
        title_en: 'Arching the lumbar spine forward',
        explanation_ar: 'حرّك الوزن بلطف من الساقين مع ثبات البطن لتظل الإطالة في الصدر.',
        explanation_en:
          'Keep core braced and step forward smoothly so your lower back does not hyperextend.',
      },
      {
        title_ar: 'دفع الحائط بقوة تسبّب وخزاً في الكتف',
        title_en: 'Pushing too aggressively into shoulder pinch',
        explanation_ar: 'يجب أن تشعر بإطالة لطيفة في الصدر لا بألم أو ضغط داخل مفصل الكتف.',
        explanation_en: 'Ease depth if you feel anterior shoulder pinching or tingling.',
      },
      {
        title_ar: 'رفع الكتفين أو ثني الرقبة للأمام',
        title_en: 'Shrugging shoulders and jutting chin',
        explanation_ar: 'أبقِ الكتفين منخفضين والرقبة على استقامة واحدة.',
        explanation_en: 'Keep neck tall and shoulders down away from your ears.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=M850sCj9LHQ',
      title: 'How to Do a Doorway Pec Stretch Exercise | 90 Degrees Abduction | MedBridge',
      channel: 'Medbridge',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Medbridge pectoral stretch demonstrating safe core-braced forward weight shift.',
      differences:
        'Video uses a doorway frame at 90 degrees while sheet S2 uses two hands pressed against a flat wall at shoulder level.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['doorway chest stretch Medbridge'],
    },
    sources: [
      {
        title: 'Chest stretch — Medical Encyclopedia',
        publisher: 'MedlinePlus (NIH)',
        url: 'https://medlineplus.gov/ency/imagepages/19483.htm',
        accessed_at: ACCESSED,
      },
      {
        title: '5 Chest Stretch Variations to Improve Flexibility',
        publisher: 'ACE Fitness',
        url: 'https://www.acefitness.org/resources/everyone/blog/5657/5-chest-stretch-variations/',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [
      'Sheet illustrates two-hand flat-wall push stretch while clinical doorway pec stretch uses forearms on doorjamb; both safely lengthen pectorals.',
    ],
  },

  S3: {
    goal_ar: 'تخفيف الشد العضلي في جانب الرقبة والكتف وتقليل الصداع التوتري.',
    goal_en: 'Relieve lateral neck and upper-shoulder muscular tension.',
    mistakes: [
      {
        title_ar: 'سحب الرأس بقوة باليد',
        title_en: 'Pulling forcefully on the head',
        explanation_ar: 'وزن اليد الخفيف يكفي؛ الجذب الشديد قد يهيّج أعصاب الرقبة.',
        explanation_en:
          'Rest hand weight only lightly on the head; never yank or force side-bending.',
      },
      {
        title_ar: 'ارتفاع الكتف المقابل نحو الأذن',
        title_en: 'Letting opposite shoulder hike upward',
        explanation_ar: 'أبقِ الكتف المقابل منخفضاً (يمكن الإمساك بحافة الكرسي لتثبيته).',
        explanation_en:
          'Keep the stretched-side shoulder low by gently holding the seat edge or reaching toward the floor.',
      },
      {
        title_ar: 'ميل الجذع أو لف الرأس للجانب',
        title_en: 'Leaning the trunk instead of flexing neck',
        explanation_ar: 'أبقِ العمود الفقري مستقيماً ووجّه الأذن مباشرة نحو الكتف.',
        explanation_en:
          'Stay tall in the torso and glide ear cleanly toward shoulder without twisting.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=uwLcpgIqpnU',
      title: 'NUH Physiotherapy - Upper Trapezius Stretch',
      channel: 'National University Hospital (NUH) Singapore',
      duration: '01:00',
      language: 'en',
      why_chosen:
        'Academic hospital physiotherapy demonstration showing shoulder depression and gentle lateral tilt.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['upper trapezius stretch physiotherapy hospital'],
    },
    sources: [
      {
        title: 'Exercises: Neck Stretches & Strengthening',
        publisher: 'Mayfield Brain & Spine',
        url: 'https://mayfieldclinic.com/pe-neckex.htm',
        accessed_at: ACCESSED,
      },
      {
        title: 'Neck Exercises Patient Guide',
        publisher: 'Wrightington, Wigan and Leigh NHS',
        url: 'https://www.wwl.nhs.uk/pdfreader/accessiblePDF/cnv-wwl-68ca8bce9edd73.73954624',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },

  S4: {
    goal_ar: 'استعادة مرونة دوران منتصف الظهر وتقليل تيبّس العمود الصدري أثناء الجلوس.',
    goal_en: 'Restore mid-back rotational mobility and ease thoracic stiffness from sitting.',
    mistakes: [
      {
        title_ar: 'تحريك الحوض والركبتين مع الدوران',
        title_en: 'Twisting hips and knees along',
        explanation_ar: 'ثبّت القدمين والركبتين للأمام ليحدث الدوران من منتصف الظهر فقط.',
        explanation_en:
          'Keep knees pointing squarely forward so rotation comes strictly from the thoracic spine.',
      },
      {
        title_ar: 'التقوّس للأمام قبل الدوران',
        title_en: 'Slumping before rotating',
        explanation_ar: 'تطاول بعمودك الفقري للأعلى ثم لف الصدر بلطف.',
        explanation_en: 'Lengthen upward through the crown of your head before rotating.',
      },
      {
        title_ar: 'اللف بسرعة أو حتى الشعور بوخز',
        title_en: 'Forcing rapid end-range twists',
        explanation_ar: 'تحرّك ببطء وهدوء مع زفير لطيف وتوقف عند بداية الشد المريح.',
        explanation_en: 'Rotate smoothly on exhale and avoid jerking into painful end range.',
      },
    ],
    youtube: {
      url: 'https://www.youtube.com/watch?v=vJl8y436g5A',
      title: 'Thoracic, chest rotation stretches using chair (58)',
      channel: 'Clinical Examination Videos',
      duration: '01:00',
      language: 'en',
      why_chosen: 'Clear seated chair-based thoracic rotation matching crossed-arm posture.',
      differences: 'None significant.',
      verified_at: ACCESSED,
      status: 'verified',
      search_queries: ['seated thoracic rotation stretch chair'],
    },
    sources: [
      {
        title: 'Thoracic spine exercises',
        publisher: 'Cambridge University Hospitals NHS',
        url: 'https://www.cuh.nhs.uk/patient-information/thoracic-spine-exercises/',
        accessed_at: ACCESSED,
      },
      {
        title: 'Thoracic Range of Movement Exercises (985-v1)',
        publisher: 'Royal Devon University Healthcare NHS',
        url: 'https://www.royaldevon.nhs.uk/media/rnzfkr2p/thoracic-range-of-movement-exercises-985-v1.pdf',
        accessed_at: ACCESSED,
      },
    ],
    discrepancies: [],
  },
};
