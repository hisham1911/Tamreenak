import {
  AlertCircle,
  Check,
  CheckCircle2,
  Dumbbell,
  Edit3,
  FileWarning,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Switch } from '@/components/ui/Switch';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { MuscleDiagram } from '@/features/motion-figure/MuscleDiagram';
import { resolveExerciseAnimationSpec } from '@/features/motion-figure/poses';
import { createDefaultPose } from '@/features/motion-figure/rigSolver';
import { formatDigits } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type { SaveExerciseInput } from '@/repositories/types';
import type {
  ApprovalStatus,
  BodyArea,
  EquipmentType,
  Exercise,
  ExerciseType,
  MuscleId,
} from '@/types/domain';
import { useTherapistContext } from './TherapistLayout';

const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

const ALL_TYPES: ExerciseType[] = ['mobility', 'strength', 'band', 'stretch'];
const ALL_BODY_AREAS: BodyArea[] = [
  'lower_back',
  'pelvis',
  'hip',
  'core',
  'upper_back',
  'shoulder',
  'neck',
  'chest',
];
const ALL_MUSCLES: MuscleId[] = [
  'abs',
  'lower_back',
  'glutes',
  'hip_flexors',
  'neck',
  'upper_traps',
  'upper_back',
  'shoulders',
  'chest',
  'outer_hip',
];
const ALL_EQUIPMENT: EquipmentType[] = ['none', 'mat', 'bed', 'elastic_band', 'wall', 'chair'];

const TYPE_LABELS: Record<ExerciseType, { ar: string; en: string }> = {
  mobility: { ar: 'مرونة وحركة', en: 'Mobility' },
  strength: { ar: 'تقوية', en: 'Strength' },
  band: { ar: 'شريط مقاومة', en: 'Band' },
  stretch: { ar: 'إطالة', en: 'Stretch' },
};

const AREA_LABELS: Record<BodyArea, { ar: string; en: string }> = {
  lower_back: { ar: 'أسفل الظهر', en: 'Lower Back' },
  pelvis: { ar: 'الحوض', en: 'Pelvis' },
  hip: { ar: 'الورك', en: 'Hip' },
  core: { ar: 'الجذع', en: 'Core' },
  upper_back: { ar: 'أعلى الظهر', en: 'Upper Back' },
  shoulder: { ar: 'الكتف', en: 'Shoulder' },
  neck: { ar: 'الرقبة', en: 'Neck' },
  chest: { ar: 'الصدر', en: 'Chest' },
};

const MUSCLE_LABELS: Record<MuscleId, { ar: string; en: string }> = {
  abs: { ar: 'البطن', en: 'Abs' },
  lower_back: { ar: 'أسفل الظهر', en: 'Lower Back' },
  glutes: { ar: 'الأرداف', en: 'Glutes' },
  hip_flexors: { ar: 'ثانيات الورك', en: 'Hip Flexors' },
  neck: { ar: 'الرقبة', en: 'Neck' },
  upper_traps: { ar: 'شبه المنحرفة العلوية', en: 'Upper Traps' },
  upper_back: { ar: 'أعلى الظهر', en: 'Upper Back' },
  shoulders: { ar: 'الأكتاف', en: 'Shoulders' },
  chest: { ar: 'الصدر', en: 'Chest' },
  outer_hip: { ar: 'الورك الجانبي', en: 'Outer Hip' },
};

const EQUIPMENT_LABELS: Record<EquipmentType, { ar: string; en: string }> = {
  none: { ar: 'بدون أدوات', en: 'None' },
  mat: { ar: 'سجادة تمرين', en: 'Mat' },
  bed: { ar: 'السرير', en: 'Bed' },
  elastic_band: { ar: 'شريط مطاطي', en: 'Elastic Band' },
  wall: { ar: 'حائط', en: 'Wall' },
  chair: { ar: 'كرسي', en: 'Chair' },
};

interface ExerciseFormState {
  id?: string;
  code: string;
  name_ar: string;
  name_en: string;
  type: ExerciseType;
  body_area: BodyArea[];
  muscles: MuscleId[];
  equipment: EquipmentType[];
  steps_ar_text: string;
  steps_en_text: string;
  goal_ar: string;
  goal_en: string;
  breathing_ar: string;
  breathing_en: string;
  mistakes_ar_text: string;
  mistakes_en_text: string;
  default_sets: number;
  default_reps: number;
  default_hold_sec: number;
  default_rest_sec: number;
  tempo: string;
  left_right: boolean;
  animation_json: string;
  video_url: string | null;
  status: ApprovalStatus;
  source_notes: string;
}

function buildDefaultAnimationJson(code: string, muscles: MuscleId[]): string {
  const pose = createDefaultPose();
  return JSON.stringify({
    id: code || 'CUSTOM',
    camera: 'side',
    prop: 'mat',
    anchor: 'hips',
    muscles,
    keyframes: [
      { name: 'start', durationMs: 0, easing: 'easeInOut', pose },
      { name: 'peak', durationMs: 2500, holdMs: 3000, easing: 'easeInOut', pose },
      { name: 'return', durationMs: 2500, easing: 'easeInOut', pose },
    ],
    status: 'draft',
  });
}

function exerciseToForm(ex: Exercise): ExerciseFormState {
  return {
    id: ex.id,
    code: ex.code,
    name_ar: ex.name_ar,
    name_en: ex.name_en,
    type: ex.type,
    body_area: [...ex.body_area],
    muscles: [...ex.muscles],
    equipment: [...ex.equipment],
    steps_ar_text: ex.steps_ar.join('\n'),
    steps_en_text: ex.steps_en.join('\n'),
    goal_ar: ex.goal_ar,
    goal_en: ex.goal_en,
    breathing_ar: ex.breathing_ar,
    breathing_en: ex.breathing_en,
    mistakes_ar_text: ex.mistakes_ar.join('\n'),
    mistakes_en_text: ex.mistakes_en.join('\n'),
    default_sets: ex.default_sets,
    default_reps: ex.default_reps,
    default_hold_sec: ex.default_hold_sec,
    default_rest_sec: ex.default_rest_sec,
    tempo: ex.tempo,
    left_right: ex.left_right,
    animation_json: ex.animation_json,
    video_url: ex.video_url,
    status: ex.status,
    source_notes: ex.source_notes,
  };
}

function createEmptyForm(nextNum: number): ExerciseFormState {
  const code = `C${nextNum}`;
  return {
    code,
    name_ar: '',
    name_en: '',
    type: 'mobility',
    body_area: ['lower_back'],
    muscles: ['lower_back'],
    equipment: ['mat'],
    steps_ar_text: '',
    steps_en_text: '',
    goal_ar: 'TODO_THERAPIST_REVIEW',
    goal_en: 'TODO_THERAPIST_REVIEW',
    breathing_ar: 'تنفّس بعمق من الأنف وأخرج الزفير ببطء من الفم.',
    breathing_en: 'Inhale deeply through the nose and exhale slowly through the mouth.',
    mistakes_ar_text: 'TODO_THERAPIST_REVIEW',
    mistakes_en_text: 'TODO_THERAPIST_REVIEW',
    default_sets: 3,
    default_reps: 10,
    default_hold_sec: 3,
    default_rest_sec: 30,
    tempo: 'slow-3s',
    left_right: false,
    animation_json: buildDefaultAnimationJson(code, ['lower_back']),
    video_url: null,
    status: 'draft',
    source_notes: 'Clinician custom exercise. TODO_THERAPIST_REVIEW',
  };
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function ExerciseLibraryPage() {
  const { t } = useTranslation();
  const { locale, numeralStyle } = useTherapistContext();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterType, setFilterType] = useState<ExerciseType | 'all'>('all');
  const [filterArea, setFilterArea] = useState<BodyArea | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<ApprovalStatus | 'all'>('all');

  const [mode, setMode] = useState<'view' | 'edit' | 'create'>('view');
  const [form, setForm] = useState<ExerciseFormState | null>(null);
  const [preferRigPreview, setPreferRigPreview] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingVideo, setUploadingVideo] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadExercises = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const repo = await getRepository();
      const list = await repo.listExercises(true);
      setExercises(list);
      setSelectedId((prev) => {
        if (prev && list.some((ex) => ex.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (filterType !== 'all' && ex.type !== filterType) return false;
      if (filterArea !== 'all' && !ex.body_area.includes(filterArea)) return false;
      if (filterStatus !== 'all' && ex.status !== filterStatus) return false;
      if (!q) return true;
      return (
        ex.code.toLowerCase().includes(q) ||
        ex.name_ar.toLowerCase().includes(q) ||
        ex.name_en.toLowerCase().includes(q)
      );
    });
  }, [exercises, searchQuery, filterType, filterArea, filterStatus]);

  const selectedExercise = useMemo(
    () => exercises.find((ex) => ex.id === selectedId) ?? filteredExercises[0] ?? null,
    [exercises, selectedId, filteredExercises],
  );

  const handleToggleStatus = async (ex: Exercise) => {
    const nextStatus: ApprovalStatus = ex.status === 'reviewed' ? 'draft' : 'reviewed';
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const repo = await getRepository();
      const updated = await repo.setExerciseStatus(ex.id, nextStatus);
      setExercises((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setStatusMessage(
        locale === 'ar'
          ? `تم تحديث حالة ${updated.code} إلى ${nextStatus === 'reviewed' ? 'معتمد (reviewed)' : 'مسودة (draft)'}.`
          : `${updated.code} status updated to ${nextStatus}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleVideoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedExercise) return;

    setVideoError(null);
    setStatusMessage(null);

    const lowerName = file.name.toLowerCase();
    const isValidMime =
      file.type === 'video/mp4' ||
      file.type === 'video/webm' ||
      (file.type === '' && (lowerName.endsWith('.mp4') || lowerName.endsWith('.webm')));

    if (!isValidMime) {
      setVideoError(
        locale === 'ar'
          ? 'صيغة الفيديو غير مدعومة. يرجى اختيار ملف MP4 أو WebM فقط.'
          : 'Unsupported video format. Please select an MP4 or WebM file.',
      );
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setVideoError(
        locale === 'ar'
          ? 'حجم الفيديو يتجاوز الحد الأقصى (25 ميجابايت).'
          : 'Video file exceeds the 25 MB limit.',
      );
      return;
    }

    setUploadingVideo(true);
    try {
      const repo = await getRepository();
      const videoUrl = await repo.uploadExerciseVideo(selectedExercise.id, file);
      setExercises((prev) =>
        prev.map((item) =>
          item.id === selectedExercise.id ? { ...item, video_url: videoUrl } : item,
        ),
      );
      setPreferRigPreview(false);
      setStatusMessage(
        locale === 'ar' ? 'تم رفع فيديو التمرين بنجاح.' : 'Exercise video uploaded.',
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleClearVideo = async (ex: Exercise) => {
    setUploadingVideo(true);
    setVideoError(null);
    try {
      const repo = await getRepository();
      const updated = await repo.saveExercise({
        id: ex.id,
        code: ex.code,
        name_ar: ex.name_ar,
        name_en: ex.name_en,
        type: ex.type,
        body_area: ex.body_area,
        steps_ar: ex.steps_ar,
        steps_en: ex.steps_en,
        goal_ar: ex.goal_ar,
        goal_en: ex.goal_en,
        muscles: ex.muscles,
        mistakes_ar: ex.mistakes_ar,
        mistakes_en: ex.mistakes_en,
        breathing_ar: ex.breathing_ar,
        breathing_en: ex.breathing_en,
        default_sets: ex.default_sets,
        default_reps: ex.default_reps,
        default_hold_sec: ex.default_hold_sec,
        default_rest_sec: ex.default_rest_sec,
        tempo: ex.tempo,
        left_right: ex.left_right,
        equipment: ex.equipment,
        animation_json: ex.animation_json,
        video_url: null,
        status: ex.status,
        source_notes: ex.source_notes,
      });
      setExercises((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setStatusMessage(
        locale === 'ar'
          ? 'تمت إزالة الفيديو والعودة للرسم الحركي.'
          : 'Video removed; reverted to vector MotionFigure.',
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSaveExerciseForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;

    if (!form.code.trim() || !form.name_ar.trim() || !form.name_en.trim()) {
      setError(
        locale === 'ar'
          ? 'يرجى إدخال الكود واسم التمرين بالعربية والإنجليزية.'
          : 'Code, Arabic name, and English name are required.',
      );
      return;
    }

    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const repo = await getRepository();
      const payload: SaveExerciseInput = {
        id: form.id,
        code: form.code.trim().toUpperCase(),
        name_ar: form.name_ar.trim(),
        name_en: form.name_en.trim(),
        type: form.type,
        body_area: form.body_area.length > 0 ? form.body_area : ['lower_back'],
        muscles: form.muscles.length > 0 ? form.muscles : ['lower_back'],
        equipment: form.equipment.length > 0 ? form.equipment : ['none'],
        steps_ar: splitLines(form.steps_ar_text),
        steps_en: splitLines(form.steps_en_text),
        goal_ar: form.goal_ar.trim(),
        goal_en: form.goal_en.trim(),
        breathing_ar: form.breathing_ar.trim(),
        breathing_en: form.breathing_en.trim(),
        mistakes_ar: splitLines(form.mistakes_ar_text),
        mistakes_en: splitLines(form.mistakes_en_text),
        default_sets: Math.max(1, Number(form.default_sets) || 1),
        default_reps: Math.max(1, Number(form.default_reps) || 1),
        default_hold_sec: Math.max(0, Number(form.default_hold_sec) || 0),
        default_rest_sec: Math.max(0, Number(form.default_rest_sec) || 0),
        tempo: form.tempo.trim() || 'slow-3s',
        left_right: form.left_right,
        animation_json:
          form.id && form.animation_json
            ? form.animation_json
            : buildDefaultAnimationJson(form.code.trim().toUpperCase(), form.muscles),
        video_url: form.video_url,
        status: form.status,
        source_notes: form.source_notes.trim(),
      };

      const saved = await repo.saveExercise(payload);
      setExercises((prev) => {
        const exists = prev.some((ex) => ex.id === saved.id);
        const next = exists
          ? prev.map((ex) => (ex.id === saved.id ? saved : ex))
          : [...prev, saved];
        return next.sort((a, b) => a.code.localeCompare(b.code));
      });
      setSelectedId(saved.id);
      setMode('view');
      setForm(null);
      setStatusMessage(
        locale === 'ar'
          ? `تم حفظ التمرين «${saved.name_ar}» بنجاح.`
          : `Saved "${saved.name_en}" successfully.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-72 rounded-md bg-surface animate-pulse" />
        <div className="h-96 rounded-lg border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-ink">{t('therapist.library')}</h1>
          <p className="text-[0.9rem] text-muted">
            {locale === 'ar'
              ? 'مراجعة التمارين، اعتماد المسودات (draft → reviewed)، ورفع فيديوهات الشرح.'
              : 'Browse exercises, review TODO_THERAPIST_REVIEW notes, approve drafts, and upload MP4/WebM videos.'}
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setForm(createEmptyForm(exercises.length + 1));
            setMode('create');
            setError(null);
            setStatusMessage(null);
          }}
          className="min-h-[44px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{locale === 'ar' ? 'إضافة تمرين جديد' : 'Add Exercise'}</span>
        </Button>
      </div>

      {error ? (
        <div className="rounded-lg border border-border bg-danger-soft p-3 text-[0.9rem] text-danger">
          {error}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-border bg-success-soft p-3 text-[0.9rem] font-medium text-success"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left/Start List Pane */}
        <section className="rounded-lg border border-border bg-surface p-4 space-y-3 lg:col-span-5 xl:col-span-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                locale === 'ar' ? 'ابحث بالكود أو الاسم...' : 'Search by code or name...'
              }
              aria-label={locale === 'ar' ? 'بحث في التمارين' : 'Search exercises'}
              className="min-h-[44px] w-full rounded-md border border-border bg-bg ps-9 pe-3 py-2 text-[0.9rem] text-ink"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as ExerciseType | 'all')}
              aria-label={locale === 'ar' ? 'النوع' : 'Type'}
              className="min-h-[40px] rounded-md border border-border bg-bg px-2 text-[0.825rem] text-ink"
            >
              <option value="all">{locale === 'ar' ? 'كل الأنواع' : 'All types'}</option>
              {ALL_TYPES.map((tp) => (
                <option key={tp} value={tp}>
                  {TYPE_LABELS[tp][locale]}
                </option>
              ))}
            </select>

            <select
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value as BodyArea | 'all')}
              aria-label={locale === 'ar' ? 'المنطقة' : 'Area'}
              className="min-h-[40px] rounded-md border border-border bg-bg px-2 text-[0.825rem] text-ink"
            >
              <option value="all">{locale === 'ar' ? 'كل المناطق' : 'All areas'}</option>
              {ALL_BODY_AREAS.map((area) => (
                <option key={area} value={area}>
                  {AREA_LABELS[area][locale]}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as ApprovalStatus | 'all')}
              aria-label={locale === 'ar' ? 'الحالة' : 'Status'}
              className="min-h-[40px] rounded-md border border-border bg-bg px-2 text-[0.825rem] text-ink"
            >
              <option value="all">{locale === 'ar' ? 'الكل' : 'All'}</option>
              <option value="reviewed">{locale === 'ar' ? 'معتمد' : 'reviewed'}</option>
              <option value="draft">{locale === 'ar' ? 'مسودة' : 'draft'}</option>
            </select>
          </div>

          {filteredExercises.length === 0 ? (
            <EmptyState
              icon={<Dumbbell className="h-5 w-5" aria-hidden="true" />}
              title={locale === 'ar' ? 'لا توجد تمارين مطابقة' : 'No matching exercises'}
              description={
                locale === 'ar' ? 'جرّب تغيير عوامل التصفية.' : 'Try clearing the filters.'
              }
            />
          ) : (
            <ul className="max-h-[65vh] space-y-2 overflow-y-auto pe-1">
              {filteredExercises.map((ex) => {
                const isSelected = selectedExercise?.id === ex.id && mode !== 'create';
                const hasTodo =
                  ex.source_notes.includes('TODO_THERAPIST_REVIEW') ||
                  ex.goal_ar.includes('TODO_THERAPIST_REVIEW');

                return (
                  <li key={ex.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(ex.id);
                        setMode('view');
                        setForm(null);
                        setVideoError(null);
                        setPreferRigPreview(false);
                      }}
                      className={[
                        'w-full rounded-md border p-3 text-start ui-transition',
                        isSelected
                          ? 'border-primary bg-primary-soft/60'
                          : 'border-border bg-bg hover:bg-surface-2',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[0.78rem] font-bold text-primary tabular-nums">
                            {ex.code}
                          </span>
                          <span className="truncate text-[0.9rem] font-bold text-ink">
                            {locale === 'ar' ? ex.name_ar : ex.name_en}
                          </span>
                        </div>

                        <Badge variant={ex.status === 'reviewed' ? 'success' : 'warning'}>
                          {ex.status === 'reviewed'
                            ? locale === 'ar'
                              ? 'معتمد'
                              : 'reviewed'
                            : locale === 'ar'
                              ? 'مسودة'
                              : 'draft'}
                        </Badge>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.78rem] text-muted">
                        <span>{TYPE_LABELS[ex.type][locale]}</span>
                        {ex.video_url ? (
                          <span className="inline-flex items-center gap-1 text-primary font-medium">
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                            {locale === 'ar' ? 'فيديو' : 'Video'}
                          </span>
                        ) : null}
                        {hasTodo ? (
                          <span className="inline-flex items-center gap-1 text-accent-text font-medium">
                            <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                            TODO_THERAPIST_REVIEW
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right/Main Preview & Editor Pane */}
        <section className="rounded-lg border border-border bg-bg p-5 space-y-5 lg:col-span-7 xl:col-span-8">
          {mode !== 'view' && form ? (
            <form onSubmit={(e) => void handleSaveExerciseForm(e)} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="text-[1.1rem] font-bold text-ink">
                  {mode === 'create'
                    ? locale === 'ar'
                      ? 'إضافة تمرين جديد'
                      : 'New Exercise'
                    : locale === 'ar'
                      ? `تعديل التمرين: ${form.code}`
                      : `Edit Exercise: ${form.code}`}
                </h2>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMode('view');
                    setForm(null);
                  }}
                  className="min-h-[40px]"
                >
                  {t('common.cancel')}
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-12">
                <label className="space-y-1 text-[0.85rem] sm:col-span-2">
                  <span className="font-semibold">{locale === 'ar' ? 'الكود' : 'Code'}</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={form.code}
                    onChange={(e) => setForm((p) => (p ? { ...p, code: e.target.value } : p))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-ink font-semibold"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem] sm:col-span-5">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الاسم (عربي)' : 'Name (AR)'}
                  </span>
                  <input
                    type="text"
                    required
                    dir="rtl"
                    value={form.name_ar}
                    onChange={(e) => setForm((p) => (p ? { ...p, name_ar: e.target.value } : p))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem] sm:col-span-5">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الاسم (إنجليزي)' : 'Name (EN)'}
                  </span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={form.name_en}
                    onChange={(e) => setForm((p) => (p ? { ...p, name_en: e.target.value } : p))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-5">
                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">{locale === 'ar' ? 'النوع' : 'Type'}</span>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, type: e.target.value as ExerciseType } : p))
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2 text-ink"
                  >
                    {ALL_TYPES.map((tp) => (
                      <option key={tp} value={tp}>
                        {TYPE_LABELS[tp][locale]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">{t('detail.setsLabel')}</span>
                  <input
                    type="number"
                    min={1}
                    value={form.default_sets}
                    onChange={(e) =>
                      setForm((p) =>
                        p ? { ...p, default_sets: Math.max(1, Number(e.target.value) || 1) } : p,
                      )
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-ink tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">{t('detail.repsLabel')}</span>
                  <input
                    type="number"
                    min={1}
                    value={form.default_reps}
                    onChange={(e) =>
                      setForm((p) =>
                        p ? { ...p, default_reps: Math.max(1, Number(e.target.value) || 1) } : p,
                      )
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-ink tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {t('detail.holdLabel')} ({locale === 'ar' ? 'ث' : 's'})
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={form.default_hold_sec}
                    onChange={(e) =>
                      setForm((p) =>
                        p
                          ? { ...p, default_hold_sec: Math.max(0, Number(e.target.value) || 0) }
                          : p,
                      )
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-ink tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {t('detail.restLabel')} ({locale === 'ar' ? 'ث' : 's'})
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={form.default_rest_sec}
                    onChange={(e) =>
                      setForm((p) =>
                        p
                          ? { ...p, default_rest_sec: Math.max(0, Number(e.target.value) || 0) }
                          : p,
                      )
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-ink tabular-nums"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2">
                <span className="text-[0.9rem] font-medium text-ink">
                  {locale === 'ar'
                    ? 'يُؤدّى لكل جانب على حدة (يسار ثم يمين)'
                    : 'Bilateral side-by-side execution (left_right)'}
                </span>
                <Switch
                  checked={form.left_right}
                  onCheckedChange={(checked) =>
                    setForm((p) => (p ? { ...p, left_right: checked } : p))
                  }
                  ariaLabel={locale === 'ar' ? 'تمرين جانبي' : 'Left and right sides'}
                />
              </div>

              {/* Body Areas */}
              <div className="space-y-1.5">
                <span className="block text-[0.85rem] font-semibold">
                  {locale === 'ar' ? 'المناطق المستهدفة' : 'Body Areas'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_BODY_AREAS.map((area) => {
                    const checked = form.body_area.includes(area);
                    return (
                      <label
                        key={area}
                        className={[
                          'inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[0.825rem] font-medium select-none',
                          checked
                            ? 'border-primary bg-primary-soft text-primary'
                            : 'border-border bg-surface text-muted',
                        ].join(' ')}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setForm((p) => {
                              if (!p) return p;
                              const next = checked
                                ? p.body_area.filter((a) => a !== area)
                                : [...p.body_area, area];
                              return { ...p, body_area: next };
                            })
                          }
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span>{AREA_LABELS[area][locale]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Muscles & Equipment */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-[0.85rem] font-semibold">
                    {locale === 'ar' ? 'العضلات' : 'Target Muscles'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_MUSCLES.map((m) => {
                      const checked = form.muscles.includes(m);
                      return (
                        <label
                          key={m}
                          className={[
                            'inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[0.8rem] font-medium select-none',
                            checked
                              ? 'border-accent bg-accent-soft text-accent-text'
                              : 'border-border bg-surface text-muted',
                          ].join(' ')}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm((p) => {
                                if (!p) return p;
                                const next = checked
                                  ? p.muscles.filter((item) => item !== m)
                                  : [...p.muscles, m];
                                return { ...p, muscles: next };
                              })
                            }
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span>{MUSCLE_LABELS[m][locale]}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[0.85rem] font-semibold">
                    {locale === 'ar' ? 'الأدوات' : 'Equipment'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_EQUIPMENT.map((eq) => {
                      const checked = form.equipment.includes(eq);
                      return (
                        <label
                          key={eq}
                          className={[
                            'inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[0.8rem] font-medium select-none',
                            checked
                              ? 'border-primary bg-primary-soft text-primary'
                              : 'border-border bg-surface text-muted',
                          ].join(' ')}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm((p) => {
                                if (!p) return p;
                                const next = checked
                                  ? p.equipment.filter((item) => item !== eq)
                                  : [...p.equipment, eq];
                                return { ...p, equipment: next };
                              })
                            }
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span>{EQUIPMENT_LABELS[eq][locale]}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Steps AR / EN */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الخطوات (عربي — سطر لكل خطوة)' : 'Steps (AR, one per line)'}
                  </span>
                  <textarea
                    rows={3}
                    dir="rtl"
                    value={form.steps_ar_text}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, steps_ar_text: e.target.value } : p))
                    }
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-ink"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar'
                      ? 'الخطوات (إنجليزي — سطر لكل خطوة)'
                      : 'Steps (EN, one per line)'}
                  </span>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={form.steps_en_text}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, steps_en_text: e.target.value } : p))
                    }
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-ink"
                  />
                </label>
              </div>

              {/* Goal AR / EN */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الهدف (عربي)' : 'Goal (AR)'}
                  </span>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.goal_ar}
                    onChange={(e) => setForm((p) => (p ? { ...p, goal_ar: e.target.value } : p))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الهدف (إنجليزي)' : 'Goal (EN)'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.goal_en}
                    onChange={(e) => setForm((p) => (p ? { ...p, goal_en: e.target.value } : p))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>
              </div>

              {/* Breathing AR / EN */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'التنفس (عربي)' : 'Breathing (AR)'}
                  </span>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.breathing_ar}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, breathing_ar: e.target.value } : p))
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'التنفس (إنجليزي)' : 'Breathing (EN)'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.breathing_en}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, breathing_en: e.target.value } : p))
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-ink"
                  />
                </label>
              </div>

              {/* Mistakes AR / EN */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الأخطاء الشائعة (عربي)' : 'Common Mistakes (AR)'}
                  </span>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={form.mistakes_ar_text}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, mistakes_ar_text: e.target.value } : p))
                    }
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-ink"
                  />
                </label>

                <label className="space-y-1 text-[0.85rem]">
                  <span className="font-semibold">
                    {locale === 'ar' ? 'الأخطاء الشائعة (إنجليزي)' : 'Common Mistakes (EN)'}
                  </span>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={form.mistakes_en_text}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, mistakes_en_text: e.target.value } : p))
                    }
                    className="w-full rounded-md border border-border bg-surface p-2.5 text-ink"
                  />
                </label>
              </div>

              {/* Source Notes (TODO_THERAPIST_REVIEW) */}
              <label className="block space-y-1 text-[0.85rem]">
                <span className="font-semibold">
                  {locale === 'ar'
                    ? 'ملاحظات المرجع الطبي (source_notes / TODO_THERAPIST_REVIEW)'
                    : 'Clinical Source Notes (source_notes / TODO_THERAPIST_REVIEW)'}
                </span>
                <textarea
                  rows={2}
                  value={form.source_notes}
                  onChange={(e) => setForm((p) => (p ? { ...p, source_notes: e.target.value } : p))}
                  className="w-full rounded-md border border-border bg-surface p-2.5 text-ink"
                />
              </label>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMode('view');
                    setForm(null);
                  }}
                  className="min-h-[44px]"
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={saving}
                  className="min-h-[44px]"
                >
                  {t('common.save')}
                </Button>
              </div>
            </form>
          ) : selectedExercise ? (
            <>
              {/* Selected Exercise Header & Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-primary-soft px-2 py-0.5 text-[0.85rem] font-bold text-primary tabular-nums">
                      {selectedExercise.code}
                    </span>
                    <h2 className="text-[1.2rem] font-bold text-ink">
                      {locale === 'ar' ? selectedExercise.name_ar : selectedExercise.name_en}
                    </h2>
                    <Badge variant={selectedExercise.status === 'reviewed' ? 'success' : 'warning'}>
                      {selectedExercise.status === 'reviewed'
                        ? locale === 'ar'
                          ? 'معتمد (reviewed)'
                          : 'reviewed'
                        : locale === 'ar'
                          ? 'مسودة (draft)'
                          : 'draft'}
                    </Badge>
                  </div>
                  <p className="text-[0.875rem] text-muted">
                    {locale === 'ar' ? selectedExercise.name_en : selectedExercise.name_ar} ·{' '}
                    {TYPE_LABELS[selectedExercise.type][locale]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={selectedExercise.status === 'reviewed' ? 'outline' : 'primary'}
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleToggleStatus(selectedExercise)}
                    className="min-h-[44px]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {selectedExercise.status === 'reviewed'
                        ? locale === 'ar'
                          ? 'إرجاع إلى مسودة (draft)'
                          : 'Revert to draft'
                        : locale === 'ar'
                          ? 'اعتماد التمرين (reviewed)'
                          : 'Approve (draft → reviewed)'}
                    </span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setForm(exerciseToForm(selectedExercise));
                      setMode('edit');
                    }}
                    className="min-h-[44px]"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'تعديل' : 'Edit'}</span>
                  </Button>
                </div>
              </div>

              {/* TODO_THERAPIST_REVIEW Callout if present */}
              {selectedExercise.source_notes.includes('TODO_THERAPIST_REVIEW') ||
              selectedExercise.goal_ar.includes('TODO_THERAPIST_REVIEW') ||
              selectedExercise.mistakes_ar.some((m) => m.includes('TODO_THERAPIST_REVIEW')) ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-warning-soft p-3 text-[0.875rem] text-ink">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-semibold">{t('detail.todoReview')}</p>
                    <p className="text-muted prose-limit">{selectedExercise.source_notes}</p>
                  </div>
                </div>
              ) : selectedExercise.source_notes ? (
                <p className="text-[0.85rem] text-muted prose-limit">
                  {selectedExercise.source_notes}
                </p>
              ) : null}

              {/* Preview: MotionFigure / Video + MuscleDiagram */}
              <div className="grid gap-4 md:grid-cols-12 items-start">
                <div className="space-y-2 md:col-span-8">
                  <MotionFigure
                    spec={resolveExerciseAnimationSpec(selectedExercise)}
                    videoUrl={preferRigPreview ? null : selectedExercise.video_url}
                    className="aspect-[320/220] w-full"
                  />

                  {selectedExercise.video_url ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreferRigPreview((p) => !p)}
                        className="min-h-[40px]"
                      >
                        {preferRigPreview
                          ? locale === 'ar'
                            ? 'عرض الفيديو المرفوع'
                            : 'Show Uploaded Video'
                          : locale === 'ar'
                            ? 'معاينة الرسم الحركي'
                            : 'Preview Vector MotionFigure'}
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        disabled={uploadingVideo}
                        onClick={() => void handleClearVideo(selectedExercise)}
                        className="min-h-[40px] text-danger"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'إزالة الفيديو' : 'Remove Video'}</span>
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface p-3 md:col-span-4">
                  <MuscleDiagram muscles={selectedExercise.muscles} />
                  <div className="flex flex-wrap justify-center gap-1">
                    {selectedExercise.muscles.map((m) => (
                      <Badge key={m} variant="accent" className="text-[0.75rem]">
                        {MUSCLE_LABELS[m][locale]}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              {/* Upload Self-Recorded Video */}
              <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <h3 className="text-[0.95rem] font-bold text-ink">
                      {locale === 'ar'
                        ? 'رفع فيديو مسجّل من الأخصائي (MP4 / WebM)'
                        : 'Upload Self-Recorded Video (MP4 / WebM)'}
                    </h3>
                    <p className="text-[0.825rem] text-muted">
                      {locale === 'ar'
                        ? 'الحد الأقصى 25 ميجابايت — يظهر تلقائياً للمريض مع إمكانية التخزين دون اتصال.'
                        : 'Max 25 MB — replaces the vector figure for patients and caches offline.'}
                    </p>
                  </div>

                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border bg-bg px-4 py-2 text-[0.9rem] font-semibold text-ink hover:bg-surface-2 ui-transition">
                    <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>
                      {uploadingVideo
                        ? locale === 'ar'
                          ? 'جارٍ الرفع...'
                          : 'Uploading...'
                        : locale === 'ar'
                          ? 'اختيار ملف فيديو'
                          : 'Choose Video File'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      disabled={uploadingVideo}
                      onChange={(e) => void handleVideoFileChange(e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                {videoError ? <p className="text-[0.875rem] text-danger">{videoError}</p> : null}
              </div>

              {/* Clinical Details Readout */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                  <h3 className="text-[0.95rem] font-bold text-ink">{t('detail.stepsTab')}</h3>
                  <ol className="list-decimal list-inside space-y-1 text-[0.9rem] text-ink prose-limit">
                    {(locale === 'ar' ? selectedExercise.steps_ar : selectedExercise.steps_en).map(
                      (step, idx) => (
                        <li key={idx}>{step}</li>
                      ),
                    )}
                  </ol>
                </div>

                <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                  <h3 className="text-[0.95rem] font-bold text-ink">{t('detail.goalTab')}</h3>
                  <p className="text-[0.9rem] text-ink prose-limit">
                    {locale === 'ar' ? selectedExercise.goal_ar : selectedExercise.goal_en}
                  </p>
                  <h4 className="pt-1 text-[0.85rem] font-semibold text-muted">
                    {t('detail.breathingTitle')}
                  </h4>
                  <p className="text-[0.875rem] text-ink prose-limit">
                    {locale === 'ar'
                      ? selectedExercise.breathing_ar
                      : selectedExercise.breathing_en}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-surface p-3.5 space-y-1.5">
                  <h3 className="text-[0.95rem] font-bold text-ink">{t('detail.mistakesTitle')}</h3>
                  <ul className="list-disc list-inside space-y-1 text-[0.875rem] text-ink">
                    {(locale === 'ar'
                      ? selectedExercise.mistakes_ar
                      : selectedExercise.mistakes_en
                    ).map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2 text-[0.9rem] tabular-nums">
                  <h3 className="text-[0.95rem] font-bold text-ink">
                    {locale === 'ar' ? 'الجرعة الافتراضية' : 'Default Dose'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-muted">{t('detail.setsLabel')}: </span>
                      <span className="font-semibold">
                        {formatDigits(selectedExercise.default_sets, numeralStyle)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted">{t('detail.repsLabel')}: </span>
                      <span className="font-semibold">
                        {formatDigits(selectedExercise.default_reps, numeralStyle)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted">{t('detail.holdLabel')}: </span>
                      <span className="font-semibold">
                        {formatDigits(selectedExercise.default_hold_sec, numeralStyle)}
                        {locale === 'ar' ? 'ث' : 's'}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted">{t('detail.restLabel')}: </span>
                      <span className="font-semibold">
                        {formatDigits(selectedExercise.default_rest_sec, numeralStyle)}
                        {locale === 'ar' ? 'ث' : 's'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
