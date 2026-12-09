import type { Locale } from '@tamreenak/core';

export interface BilingualText {
  ar: string;
  en: string;
}

export const GLOBAL_BREATHING: BilingualText = {
  ar: 'تنفّس بعمق من الأنف (شهيق) مع توسّع البطن، وأخرج الزفير ببطء من الفم مع إبقاء البطن مشدوداً للداخل والكتفين مسترخيين.',
  en: 'Inhale deeply through the nose (belly expands), exhale slowly through the mouth while keeping the belly drawn in and the shoulders relaxed.',
};

export const GLOBAL_GENERAL_TIPS: readonly BilingualText[] = [
  {
    ar: 'استخدم شريط مقاومة (Elastic Band) خفيفاً في التمارين المخصّصة لذلك.',
    en: 'Use a light elastic resistance band for the band exercises.',
  },
  {
    ar: 'أدِّ التمارين بتحكم، وضمن مدى حركة مريح بدون ألم.',
    en: 'Perform exercises with control and within a pain-free range.',
  },
  {
    ar: 'حافظ على وضعية جلوس ووقوف صحيحة وتجنّب الجلوس لفترات طويلة.',
    en: 'Keep good sitting and standing posture and avoid sitting for long periods.',
  },
  {
    ar: 'تجنّب رفع الأوزان الثقيلة أو الانحناء المتكرر.',
    en: 'Avoid heavy lifting and repeated bending.',
  },
  {
    ar: 'احرص على المشي الخفيف بالتدرّج حسب تحمّلك.',
    en: 'Keep up light walking gradually as tolerated.',
  },
];

export const GLOBAL_STOP_WARNINGS_TITLE: BilingualText = {
  ar: 'أوقف التمرين فوراً وتواصل مع طبيبك في حال:',
  en: 'Stop the exercise immediately and contact your doctor if:',
};

export const GLOBAL_STOP_WARNINGS: readonly BilingualText[] = [
  {
    ar: 'زيادة ألم الظهر أو امتداد الألم إلى الرجل.',
    en: 'Back pain increases or spreads down the leg.',
  },
  {
    ar: 'الإحساس بتنميل أو وخز في الرجل.',
    en: 'You feel numbness or tingling in the leg.',
  },
  {
    ar: 'ظهور أي ألم حاد أو غير معتاد.',
    en: 'Any sharp or unusual pain appears.',
  },
];

export const MEDICAL_DISCLAIMER: BilingualText = {
  ar: 'يدعم هذا التطبيق برنامج طبيبك ولا يغني عن الاستشارة أو الفحص الطبي.',
  en: "This app supports your doctor's program and does not replace medical advice.",
};

export function getNeutralDoctorLabel(
  displayName: string | null | undefined,
  locale: Locale,
): string {
  const trimmed = displayName?.trim();
  if (trimmed) return trimmed;
  return locale === 'ar' ? 'فريق العلاج' : 'Care Team';
}
