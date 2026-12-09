import type { MuscleZoneId } from '@tamreenak/core';

export interface MuscleZoneMeta {
  zone: MuscleZoneId;
  view: 'front' | 'back' | 'both';
  label_ar: string;
  label_en: string;
  highlighterSlug?: string;
}

export const MUSCLE_ZONES: Record<MuscleZoneId, MuscleZoneMeta> = {
  neck_front: {
    zone: 'neck_front',
    view: 'front',
    label_ar: 'عضلات الرقبة الأمامية العميقة',
    label_en: 'Deep neck flexors',
    highlighterSlug: 'neck',
  },
  neck_back: {
    zone: 'neck_back',
    view: 'back',
    label_ar: 'عضلات الرقبة الخلفية',
    label_en: 'Posterior neck',
    highlighterSlug: 'neck',
  },
  upper_traps: {
    zone: 'upper_traps',
    view: 'back',
    label_ar: 'العضلة شبه المنحرفة العلوية',
    label_en: 'Upper trapezius',
    highlighterSlug: 'trapezius',
  },
  mid_back: {
    zone: 'mid_back',
    view: 'back',
    label_ar: 'عضلات منتصف وأعلى الظهر',
    label_en: 'Mid & upper back',
    highlighterSlug: 'upper-back',
  },
  lower_back: {
    zone: 'lower_back',
    view: 'back',
    label_ar: 'أسفل الظهر',
    label_en: 'Lower back',
    highlighterSlug: 'lower-back',
  },
  chest: {
    zone: 'chest',
    view: 'front',
    label_ar: 'عضلات الصدر',
    label_en: 'Chest (Pectorals)',
    highlighterSlug: 'chest',
  },
  front_shoulders: {
    zone: 'front_shoulders',
    view: 'front',
    label_ar: 'مقدمة الكتف',
    label_en: 'Anterior deltoid',
    highlighterSlug: 'front-deltoids',
  },
  rear_shoulders: {
    zone: 'rear_shoulders',
    view: 'back',
    label_ar: 'خلف الكتف والكفة المدورة',
    label_en: 'Posterior shoulder & rotator cuff',
    highlighterSlug: 'back-deltoids',
  },
  biceps: {
    zone: 'biceps',
    view: 'front',
    label_ar: 'العضلة ذات الرأسين',
    label_en: 'Biceps',
    highlighterSlug: 'biceps',
  },
  triceps: {
    zone: 'triceps',
    view: 'back',
    label_ar: 'العضلة ثلاثية الرؤوس',
    label_en: 'Triceps',
    highlighterSlug: 'triceps',
  },
  forearms: {
    zone: 'forearms',
    view: 'both',
    label_ar: 'الساعدان',
    label_en: 'Forearms',
    highlighterSlug: 'forearm',
  },
  abs: {
    zone: 'abs',
    view: 'front',
    label_ar: 'عضلات البطن',
    label_en: 'Abdominals',
    highlighterSlug: 'abs',
  },
  deep_core: {
    zone: 'deep_core',
    view: 'front',
    label_ar: 'عضلات البطن العميقة (المستعرضة)',
    label_en: 'Transversus abdominis (deep core)',
    highlighterSlug: 'abs',
  },
  obliques: {
    zone: 'obliques',
    view: 'front',
    label_ar: 'العضلات المائلة للبطن',
    label_en: 'Obliques',
    highlighterSlug: 'obliques',
  },
  hip_flexors: {
    zone: 'hip_flexors',
    view: 'front',
    label_ar: 'العضلات القابضة للحوض',
    label_en: 'Hip flexors',
  },
  glute_max: {
    zone: 'glute_max',
    view: 'back',
    label_ar: 'عضلة الألوية الكبرى',
    label_en: 'Gluteus maximus',
    highlighterSlug: 'gluteal',
  },
  glute_med: {
    zone: 'glute_med',
    view: 'back',
    label_ar: 'عضلة الورك الجانبية (الألوية الوسطى)',
    label_en: 'Gluteus medius (outer hip)',
    highlighterSlug: 'abductors',
  },
  quads: {
    zone: 'quads',
    view: 'front',
    label_ar: 'عضلات الفخذ الأمامية',
    label_en: 'Quadriceps',
    highlighterSlug: 'quadriceps',
  },
  hamstrings: {
    zone: 'hamstrings',
    view: 'back',
    label_ar: 'عضلات الفخذ الخلفية',
    label_en: 'Hamstrings',
    highlighterSlug: 'hamstring',
  },
  adductors: {
    zone: 'adductors',
    view: 'front',
    label_ar: 'العضلات المقربة للفخذ',
    label_en: 'Adductors',
    highlighterSlug: 'adductor',
  },
  calves: {
    zone: 'calves',
    view: 'back',
    label_ar: 'عضلات الساق الخلفية',
    label_en: 'Calves',
    highlighterSlug: 'calves',
  },
};
