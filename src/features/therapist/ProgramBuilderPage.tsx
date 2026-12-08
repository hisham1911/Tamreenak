import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  CopyPlus,
  GripVertical,
  Layers,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Switch } from '@/components/ui/Switch';
import { formatDigits } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type { SaveProgramInput } from '@/repositories/types';
import type {
  BodyArea,
  Exercise,
  ExerciseSide,
  ExerciseType,
  PatientSummary,
  ProgramBundle,
} from '@/types/domain';
import { useTherapistContext } from './TherapistLayout';

interface DraftSessionItem {
  clientKey: string;
  id?: string;
  exercise_id: string;
  exercise: Exercise;
  sets: number;
  reps: number;
  hold_sec: number;
  rest_sec: number;
  side: ExerciseSide;
  duration_override_sec: number | null;
  notes_ar: string;
  notes_en: string;
}

interface DraftSession {
  clientKey: string;
  id?: string;
  name_ar: string;
  name_en: string;
  habit_cue_ar: string;
  habit_cue_en: string;
  days_of_week: number[];
  reminder_times: string[];
  target_minutes: number;
  short_version_exercise_ids: string[];
  items: DraftSessionItem[];
}

interface DraftProgram {
  id?: string;
  name_ar: string;
  name_en: string;
  phase: number;
  active: boolean;
  sessions: DraftSession[];
}

const BODY_AREAS: BodyArea[] = [
  'lower_back',
  'pelvis',
  'hip',
  'core',
  'upper_back',
  'shoulder',
  'neck',
  'chest',
];

const EXERCISE_TYPES: ExerciseType[] = ['mobility', 'strength', 'band', 'stretch'];
const EXERCISE_SIDES: ExerciseSide[] = ['none', 'left', 'right', 'both', 'alternate'];

const DAY_LABELS: Array<{ day: number; ar: string; en: string }> = [
  { day: 0, ar: 'الأحد', en: 'Sun' },
  { day: 1, ar: 'الإثنين', en: 'Mon' },
  { day: 2, ar: 'الثلاثاء', en: 'Tue' },
  { day: 3, ar: 'الأربعاء', en: 'Wed' },
  { day: 4, ar: 'الخميس', en: 'Thu' },
  { day: 5, ar: 'الجمعة', en: 'Fri' },
  { day: 6, ar: 'السبت', en: 'Sat' },
];

const TYPE_LABELS: Record<ExerciseType, { ar: string; en: string }> = {
  strength: { ar: 'تقوية', en: 'Strength' },
  band: { ar: 'شريط مقاومة', en: 'Band' },
  stretch: { ar: 'إطالة', en: 'Stretch' },
  mobility: { ar: 'مرونة وحركة', en: 'Mobility' },
};

const BODY_AREA_LABELS: Record<BodyArea, { ar: string; en: string }> = {
  lower_back: { ar: 'أسفل الظهر', en: 'Lower Back' },
  pelvis: { ar: 'الحوض', en: 'Pelvis' },
  hip: { ar: 'الورك', en: 'Hip' },
  core: { ar: 'الجذع', en: 'Core' },
  upper_back: { ar: 'أعلى الظهر', en: 'Upper Back' },
  shoulder: { ar: 'الكتف', en: 'Shoulder' },
  neck: { ar: 'الرقبة', en: 'Neck' },
  chest: { ar: 'الصدر', en: 'Chest' },
};

const SIDE_LABELS: Record<ExerciseSide, { ar: string; en: string }> = {
  none: { ar: 'بدون تحديد جانب', en: 'None / Bilateral' },
  left: { ar: 'الجانب الأيسر فقط', en: 'Left only' },
  right: { ar: 'الجانب الأيمن فقط', en: 'Right only' },
  both: { ar: 'كلا الجانبين', en: 'Both sides' },
  alternate: { ar: 'بالتبادل', en: 'Alternate sides' },
};

let keySeq = 0;
function nextKey(prefix: string): string {
  keySeq += 1;
  return `${prefix}-${keySeq}-${Date.now()}`;
}

function bundleToDraft(bundle: ProgramBundle, asNewCopy = false): DraftProgram {
  return {
    id: asNewCopy ? undefined : bundle.program.id,
    name_ar: bundle.program.name_ar,
    name_en: bundle.program.name_en,
    phase: asNewCopy ? 1 : bundle.program.phase,
    active: asNewCopy ? true : bundle.program.active,
    sessions: bundle.sessions.map((sess) => ({
      clientKey: nextKey('sess'),
      id: asNewCopy ? undefined : sess.id,
      name_ar: sess.name_ar,
      name_en: sess.name_en,
      habit_cue_ar: sess.habit_cue_ar,
      habit_cue_en: sess.habit_cue_en,
      days_of_week: [...sess.days_of_week],
      reminder_times: sess.reminder_times.length > 0 ? [...sess.reminder_times] : ['08:00'],
      target_minutes: sess.target_minutes,
      short_version_exercise_ids: [...sess.short_version_exercise_ids],
      items: sess.items.map((item) => ({
        clientKey: nextKey('item'),
        id: asNewCopy ? undefined : item.id,
        exercise_id: item.exercise_id,
        exercise: item.exercise,
        sets: item.sets,
        reps: item.reps,
        hold_sec: item.hold_sec,
        rest_sec: item.rest_sec,
        side: item.side,
        duration_override_sec: item.duration_override_sec,
        notes_ar: item.notes_ar,
        notes_en: item.notes_en,
      })),
    })),
  };
}

function createBlankDraft(): DraftProgram {
  return {
    name_ar: 'البرنامج العلاجي — المرحلة الأولى',
    name_en: 'Rehab Program — Phase 1',
    phase: 1,
    active: true,
    sessions: [
      {
        clientKey: nextKey('sess'),
        name_ar: 'روتين الصباح في السرير',
        name_en: 'Morning In-Bed Routine',
        habit_cue_ar: 'قبل أن تنهض من السرير: 5 دقائق هادئة',
        habit_cue_en: 'Before you get up: 5 calm minutes',
        days_of_week: [0, 1, 2, 3, 4, 5, 6],
        reminder_times: ['07:30'],
        target_minutes: 5,
        short_version_exercise_ids: [],
        items: [],
      },
    ],
  };
}

export function ProgramBuilderPage() {
  const { t } = useTranslation();
  const { patientId: paramPatientId } = useParams<{ patientId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { therapistId, locale, numeralStyle } = useTherapistContext();

  const requestedPatientId = paramPatientId ?? searchParams.get('patientId') ?? '';

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(requestedPatientId);
  const [patientPrograms, setPatientPrograms] = useState<ProgramBundle[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<ProgramBundle[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  const [draft, setDraft] = useState<DraftProgram>(() => createBlankDraft());
  const [activeSessionKey, setActiveSessionKey] = useState<string>(
    () => draft.sessions[0]?.clientKey ?? '',
  );

  // Library filters
  const [libSearch, setLibSearch] = useState<string>('');
  const [libArea, setLibArea] = useState<BodyArea | 'all'>('all');
  const [libType, setLibType] = useState<ExerciseType | 'all'>('all');

  // Drag & drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync URL param if it changes
  useEffect(() => {
    if (requestedPatientId) {
      setSelectedPatientId(requestedPatientId);
    }
  }, [requestedPatientId]);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const repo = await getRepository();
      const [patientList, exerciseList, templateList] = await Promise.all([
        repo.listTherapistPatients(therapistId),
        repo.listExercises(true),
        repo.listTemplates(therapistId),
      ]);
      setPatients(patientList);
      setExercises(exerciseList);
      setTemplates(templateList);
      if (templateList[0]) {
        setSelectedTemplateId((prev) => prev || templateList[0]?.program.id || '');
      }

      const fallbackPatientId = requestedPatientId || patientList[0]?.patient.id || '';
      setSelectedPatientId(fallbackPatientId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [therapistId, requestedPatientId, t]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const loadPatientProgram = useCallback(
    async (patientId: string) => {
      if (!patientId) return;
      try {
        const repo = await getRepository();
        const bundles = await repo.getPatientPrograms(patientId);
        setPatientPrograms(bundles);
        const preferred = bundles.find((b) => b.program.active) ?? bundles[0];
        if (preferred) {
          const nextDraft = bundleToDraft(preferred, false);
          setDraft(nextDraft);
          setActiveSessionKey(nextDraft.sessions[0]?.clientKey ?? '');
        } else {
          const blank = createBlankDraft();
          setDraft(blank);
          setActiveSessionKey(blank.sessions[0]?.clientKey ?? '');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common.error'));
      }
    },
    [t],
  );

  useEffect(() => {
    if (selectedPatientId) {
      void loadPatientProgram(selectedPatientId);
    }
  }, [selectedPatientId, loadPatientProgram]);

  const filteredExercises = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (libType !== 'all' && ex.type !== libType) return false;
      if (libArea !== 'all' && !ex.body_area.includes(libArea)) return false;
      if (!q) return true;
      return (
        ex.code.toLowerCase().includes(q) ||
        ex.name_ar.toLowerCase().includes(q) ||
        ex.name_en.toLowerCase().includes(q)
      );
    });
  }, [exercises, libSearch, libArea, libType]);

  const activeSessionIndex = useMemo(() => {
    const idx = draft.sessions.findIndex((s) => s.clientKey === activeSessionKey);
    return idx >= 0 ? idx : 0;
  }, [draft.sessions, activeSessionKey]);

  const activeSession = draft.sessions[activeSessionIndex];

  const updateActiveSession = useCallback(
    (updater: (sess: DraftSession) => DraftSession) => {
      setDraft((prev) => ({
        ...prev,
        sessions: prev.sessions.map((sess, idx) =>
          idx === activeSessionIndex ? updater(sess) : sess,
        ),
      }));
    },
    [activeSessionIndex],
  );

  const handleAddExerciseToActiveSession = (ex: Exercise) => {
    if (!activeSession) return;
    const newItem: DraftSessionItem = {
      clientKey: nextKey('item'),
      exercise_id: ex.id,
      exercise: ex,
      sets: ex.default_sets,
      reps: ex.default_reps,
      hold_sec: ex.default_hold_sec,
      rest_sec: ex.default_rest_sec,
      side: ex.left_right ? 'both' : 'none',
      duration_override_sec: null,
      notes_ar: '',
      notes_en: '',
    };
    updateActiveSession((sess) => ({
      ...sess,
      items: [...sess.items, newItem],
    }));
    setStatusMessage(
      locale === 'ar'
        ? `تمت إضافة «${ex.name_ar}» إلى ${activeSession.name_ar}`
        : `Added "${ex.name_en}" to ${activeSession.name_en}`,
    );
  };

  const handleMoveItem = (fromIndex: number, toIndex: number) => {
    if (!activeSession) return;
    if (toIndex < 0 || toIndex >= activeSession.items.length || fromIndex === toIndex) {
      return;
    }
    updateActiveSession((sess) => {
      const next = [...sess.items];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return sess;
      next.splice(toIndex, 0, moved);
      return { ...sess, items: next };
    });
  };

  const handleRemoveItem = (clientKey: string, exerciseId: string) => {
    updateActiveSession((sess) => {
      const remaining = sess.items.filter((it) => it.clientKey !== clientKey);
      const stillHasExercise = remaining.some((it) => it.exercise_id === exerciseId);
      return {
        ...sess,
        items: remaining,
        short_version_exercise_ids: stillHasExercise
          ? sess.short_version_exercise_ids
          : sess.short_version_exercise_ids.filter((id) => id !== exerciseId),
      };
    });
  };

  const handleToggleShortVersion = (exerciseId: string) => {
    updateActiveSession((sess) => {
      const exists = sess.short_version_exercise_ids.includes(exerciseId);
      return {
        ...sess,
        short_version_exercise_ids: exists
          ? sess.short_version_exercise_ids.filter((id) => id !== exerciseId)
          : [...sess.short_version_exercise_ids, exerciseId],
      };
    });
  };

  const handleToggleDay = (day: number) => {
    updateActiveSession((sess) => {
      const exists = sess.days_of_week.includes(day);
      const next = exists
        ? sess.days_of_week.filter((d) => d !== day)
        : [...sess.days_of_week, day].sort((a, b) => a - b);
      return { ...sess, days_of_week: next };
    });
  };

  const handleAddSession = () => {
    const newSess: DraftSession = {
      clientKey: nextKey('sess'),
      name_ar: `جلسة ${draft.sessions.length + 1}`,
      name_en: `Session ${draft.sessions.length + 1}`,
      habit_cue_ar: '',
      habit_cue_en: '',
      days_of_week: [0, 1, 2, 3, 4, 5, 6],
      reminder_times: ['18:00'],
      target_minutes: 15,
      short_version_exercise_ids: [],
      items: [],
    };
    setDraft((prev) => ({ ...prev, sessions: [...prev.sessions, newSess] }));
    setActiveSessionKey(newSess.clientKey);
  };

  const handleRemoveActiveSession = () => {
    if (draft.sessions.length <= 1 || !activeSession) return;
    const remaining = draft.sessions.filter((s) => s.clientKey !== activeSession.clientKey);
    setDraft((prev) => ({ ...prev, sessions: remaining }));
    setActiveSessionKey(remaining[0]?.clientKey ?? '');
  };

  const handleApplyTemplate = () => {
    const tpl = templates.find((item) => item.program.id === selectedTemplateId);
    if (!tpl) return;
    const applied = bundleToDraft(tpl, true);
    setDraft((prev) => ({
      ...applied,
      id: prev.id,
      phase: prev.phase,
    }));
    setActiveSessionKey(applied.sessions[0]?.clientKey ?? '');
    setStatusMessage(
      locale === 'ar'
        ? `تم تطبيق القالب «${tpl.program.name_ar}». اضغط حفظ لاعتماده للمريض.`
        : `Template "${tpl.program.name_en}" applied. Save to assign to patient.`,
    );
  };

  const toSaveInput = (isTemplate: boolean): SaveProgramInput => ({
    id: isTemplate ? undefined : draft.id,
    patient_id: isTemplate ? null : selectedPatientId || null,
    is_template: isTemplate,
    name_ar: draft.name_ar.trim() || 'برنامج علاجي',
    name_en: draft.name_en.trim() || 'Rehab Program',
    phase: draft.phase,
    active: isTemplate ? false : draft.active,
    sessions: draft.sessions.map((sess, sIdx) => ({
      id: isTemplate ? undefined : sess.id,
      name_ar: sess.name_ar.trim() || `جلسة ${sIdx + 1}`,
      name_en: sess.name_en.trim() || `Session ${sIdx + 1}`,
      habit_cue_ar: sess.habit_cue_ar,
      habit_cue_en: sess.habit_cue_en,
      days_of_week: sess.days_of_week,
      reminder_times: sess.reminder_times.filter((rt) => rt.trim().length > 0),
      target_minutes: Math.max(1, Number(sess.target_minutes) || 5),
      short_version_exercise_ids: sess.short_version_exercise_ids,
      order_index: sIdx,
      items: sess.items.map((item, iIdx) => ({
        id: isTemplate ? undefined : item.id,
        exercise_id: item.exercise_id,
        order_index: iIdx,
        sets: Math.max(1, Number(item.sets) || 1),
        reps: Math.max(1, Number(item.reps) || 1),
        hold_sec: Math.max(0, Number(item.hold_sec) || 0),
        rest_sec: Math.max(0, Number(item.rest_sec) || 0),
        side: item.side,
        duration_override_sec: item.duration_override_sec,
        notes_ar: item.notes_ar,
        notes_en: item.notes_en,
      })),
    })),
  });

  const handleSaveProgram = async () => {
    if (!selectedPatientId) {
      setError(locale === 'ar' ? 'اختر مريضاً أولاً.' : 'Please select a patient first.');
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const repo = await getRepository();
      const saved = await repo.saveProgramBundle(therapistId, toSaveInput(false));
      const nextDraft = bundleToDraft(saved, false);
      setDraft(nextDraft);
      setActiveSessionKey(nextDraft.sessions[0]?.clientKey ?? '');
      const updatedPrograms = await repo.getPatientPrograms(selectedPatientId);
      setPatientPrograms(updatedPrograms);
      setStatusMessage(
        locale === 'ar'
          ? 'تم حفظ البرنامج وتحديثه لدى المريض بنجاح.'
          : 'Program saved and synced to patient view.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const repo = await getRepository();
      const tplInput = toSaveInput(true);
      tplInput.name_ar = `${tplInput.name_ar} (قالب)`;
      tplInput.name_en = `${tplInput.name_en} (Template)`;
      const savedTpl = await repo.saveProgramBundle(therapistId, tplInput);
      const updatedTemplates = await repo.listTemplates(therapistId);
      setTemplates(updatedTemplates);
      setSelectedTemplateId(savedTpl.program.id);
      setStatusMessage(
        locale === 'ar'
          ? 'تم حفظ نسخة كقالب قابل لإعادة الاستخدام.'
          : 'Saved as reusable template.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateNextPhase = async () => {
    if (!draft.id || !selectedPatientId) return;
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const repo = await getRepository();
      const nextBundle = await repo.duplicateAsNextPhase(draft.id, selectedPatientId);
      const nextDraft = bundleToDraft(nextBundle, false);
      setDraft(nextDraft);
      setActiveSessionKey(nextDraft.sessions[0]?.clientKey ?? '');
      const updatedPrograms = await repo.getPatientPrograms(selectedPatientId);
      setPatientPrograms(updatedPrograms);
      setStatusMessage(
        locale === 'ar'
          ? `تم إنشاء المرحلة ${formatDigits(nextBundle.program.phase, numeralStyle)} وتفعيلها.`
          : `Phase ${nextBundle.program.phase} created and activated.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const selectedPatient = patients.find((p) => p.patient.id === selectedPatientId)?.patient;

  const showMorningReviewHint = Boolean(
    activeSession &&
    (activeSession.target_minutes === 5 ||
      activeSession.items.some((it) => it.exercise.code === 'M1' || it.exercise.code === 'M2')),
  );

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
      {/* Header & Patient / Phase Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-ink">
            {locale === 'ar' ? 'منشئ البرنامج العلاجي' : 'Program Builder'}
          </h1>
          <p className="text-[0.9rem] text-muted">
            {locale === 'ar'
              ? 'صمّم برنامجاً من القوالب واضبط الجرعات والنسخة المختصرة في أقل من ٣ دقائق.'
              : 'Assemble from templates, tune sets/reps/holds and short version in under 3 minutes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="builder-patient-select"
            className="text-[0.875rem] font-semibold text-muted"
          >
            {locale === 'ar' ? 'المريض:' : 'Patient:'}
          </label>
          <select
            id="builder-patient-select"
            value={selectedPatientId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedPatientId(nextId);
              setSearchParams(nextId ? { patientId: nextId } : {});
            }}
            className="min-h-[44px] rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] font-medium text-ink"
          >
            {patients.map((p) => (
              <option key={p.patient.id} value={p.patient.id}>
                {p.patient.name}
              </option>
            ))}
          </select>

          {selectedPatient ? (
            <Link
              to={`/therapist/patients/${selectedPatient.id}`}
              className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-bg px-3 py-2 text-[0.875rem] font-medium text-ink hover:bg-surface ui-transition"
            >
              {locale === 'ar' ? 'ملف المريض' : 'Patient Profile'}
            </Link>
          ) : null}
        </div>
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

      {patients.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" aria-hidden="true" />}
          title={locale === 'ar' ? 'لا يوجد مرضى بعد' : 'No patients yet'}
          description={
            locale === 'ar'
              ? 'أضف مريضاً أولاً من صفحة المرضى لتتمكن من بناء برنامج له.'
              : 'Add a patient first in Patients list before assigning a program.'
          }
          action={
            <Link to="/therapist/patients">
              <Button variant="primary" size="sm" className="min-h-[44px]">
                {t('therapist.patients')}
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left/Start Pane: Exercise Library */}
          <section
            aria-label={t('therapist.library')}
            className="rounded-lg border border-border bg-surface p-4 space-y-3 lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[1.05rem] font-bold text-ink">{t('therapist.library')}</h2>
              <Badge variant="neutral" className="tabular-nums">
                {formatDigits(filteredExercises.length, numeralStyle)}
              </Badge>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder={
                  locale === 'ar' ? 'ابحث بالكود أو اسم التمرين...' : 'Search by code or name...'
                }
                aria-label={locale === 'ar' ? 'بحث في مكتبة التمارين' : 'Search exercise library'}
                className="min-h-[44px] w-full rounded-md border border-border bg-bg ps-9 pe-3 py-2 text-[0.9rem] text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={libArea}
                onChange={(e) => setLibArea(e.target.value as BodyArea | 'all')}
                aria-label={locale === 'ar' ? 'تصفية حسب المنطقة' : 'Filter by body area'}
                className="min-h-[44px] rounded-md border border-border bg-bg px-2.5 py-1.5 text-[0.875rem] text-ink"
              >
                <option value="all">{locale === 'ar' ? 'كل المناطق' : 'All areas'}</option>
                {BODY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {BODY_AREA_LABELS[area][locale]}
                  </option>
                ))}
              </select>

              <select
                value={libType}
                onChange={(e) => setLibType(e.target.value as ExerciseType | 'all')}
                aria-label={locale === 'ar' ? 'تصفية حسب النوع' : 'Filter by exercise type'}
                className="min-h-[44px] rounded-md border border-border bg-bg px-2.5 py-1.5 text-[0.875rem] text-ink"
              >
                <option value="all">{locale === 'ar' ? 'كل الأنواع' : 'All types'}</option>
                {EXERCISE_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {TYPE_LABELS[tp][locale]}
                  </option>
                ))}
              </select>
            </div>

            <ul className="max-h-[60vh] space-y-2 overflow-y-auto pe-1">
              {filteredExercises.map((ex) => (
                <li
                  key={ex.id}
                  className="flex items-center justify-between gap-2.5 rounded-md border border-border bg-bg p-2.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[0.78rem] font-bold text-primary tabular-nums">
                        {ex.code}
                      </span>
                      <span className="truncate text-[0.9rem] font-semibold text-ink">
                        {locale === 'ar' ? ex.name_ar : ex.name_en}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[0.78rem] text-muted tabular-nums">
                      <span>{TYPE_LABELS[ex.type][locale]}</span>
                      <span>·</span>
                      <span>
                        {formatDigits(ex.default_sets, numeralStyle)}×
                        {formatDigits(ex.default_reps, numeralStyle)} (
                        {formatDigits(ex.default_hold_sec, numeralStyle)}
                        {locale === 'ar' ? 'ث' : 's'})
                      </span>
                      {ex.status === 'draft' ? (
                        <Badge variant="warning" className="px-1.5 py-0 text-[0.72rem]">
                          {locale === 'ar' ? 'مسودة' : 'draft'}
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddExerciseToActiveSession(ex)}
                    disabled={!activeSession}
                    className="min-h-[44px] shrink-0 px-3 text-[0.85rem]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'إضافة' : 'Add'}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          {/* Right/Main Pane: Program & Session Editor */}
          <section className="space-y-5 lg:col-span-7 xl:col-span-8">
            {/* Program Metadata & Templates Bar */}
            <div className="rounded-lg border border-border bg-surface p-4 space-y-4">
              {/* Phase switcher if patient has multiple phases */}
              {patientPrograms.length > 1 ? (
                <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
                  <span className="text-[0.85rem] font-semibold text-muted">
                    {locale === 'ar' ? 'مراحل المريض:' : 'Patient Phases:'}
                  </span>
                  {patientPrograms.map((bundle) => (
                    <button
                      key={bundle.program.id}
                      type="button"
                      onClick={() => {
                        const nextDraft = bundleToDraft(bundle, false);
                        setDraft(nextDraft);
                        setActiveSessionKey(nextDraft.sessions[0]?.clientKey ?? '');
                      }}
                      className={[
                        'min-h-[40px] rounded-md border px-3 py-1 text-[0.85rem] font-semibold tabular-nums ui-transition',
                        draft.id === bundle.program.id
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-border bg-bg text-ink hover:bg-surface-2',
                      ].join(' ')}
                    >
                      {locale === 'ar' ? 'المرحلة' : 'Phase'}{' '}
                      {formatDigits(bundle.program.phase, numeralStyle)}
                      {bundle.program.active ? (locale === 'ar' ? ' (نشط)' : ' (Active)') : ''}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Template Apply & Phase Actions */}
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="template-select"
                      className="block text-[0.825rem] font-semibold text-muted"
                    >
                      {t('therapist.applyTemplate')}
                    </label>
                    <select
                      id="template-select"
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="min-h-[44px] rounded-md border border-border bg-bg px-3 py-2 text-[0.9rem] text-ink"
                    >
                      {templates.map((tpl) => (
                        <option key={tpl.program.id} value={tpl.program.id}>
                          {locale === 'ar' ? tpl.program.name_ar : tpl.program.name_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!selectedTemplateId}
                    onClick={handleApplyTemplate}
                    className="min-h-[44px]"
                  >
                    {locale === 'ar' ? 'تطبيق القالب' : 'Apply'}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleSaveAsTemplate()}
                    className="min-h-[44px]"
                  >
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'حفظ كقالب' : 'Save as Template'}</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saving || !draft.id}
                    onClick={() => void handleDuplicateNextPhase()}
                    className="min-h-[44px]"
                  >
                    <CopyPlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t('therapist.nextPhase')}</span>
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    loading={saving}
                    onClick={() => void handleSaveProgram()}
                    className="min-h-[44px]"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{t('therapist.saveProgram')}</span>
                  </Button>
                </div>
              </div>

              {/* Program Names, Phase, Active */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="space-y-1 sm:col-span-5">
                  <label htmlFor="program-name-ar" className="block text-[0.825rem] font-semibold">
                    {locale === 'ar' ? 'اسم البرنامج (عربي)' : 'Program Name (AR)'}
                  </label>
                  <input
                    id="program-name-ar"
                    type="text"
                    dir="rtl"
                    value={draft.name_ar}
                    onChange={(e) => setDraft((p) => ({ ...p, name_ar: e.target.value }))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 py-2 text-[0.95rem] text-ink"
                  />
                </div>

                <div className="space-y-1 sm:col-span-5">
                  <label htmlFor="program-name-en" className="block text-[0.825rem] font-semibold">
                    {locale === 'ar' ? 'اسم البرنامج (إنجليزي)' : 'Program Name (EN)'}
                  </label>
                  <input
                    id="program-name-en"
                    type="text"
                    dir="ltr"
                    value={draft.name_en}
                    onChange={(e) => setDraft((p) => ({ ...p, name_en: e.target.value }))}
                    className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 py-2 text-[0.95rem] text-ink"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="program-phase" className="block text-[0.825rem] font-semibold">
                    {locale === 'ar' ? 'المرحلة' : 'Phase'}
                  </label>
                  <input
                    id="program-phase"
                    type="number"
                    min={1}
                    value={draft.phase}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, phase: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 py-2 text-[0.95rem] text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-bg px-3 py-2">
                <span className="text-[0.9rem] font-medium text-ink">
                  {locale === 'ar'
                    ? 'برنامج نشط للمريض (يلغي تنشيط البرامج السابقة تلقائياً)'
                    : 'Active program for patient (deactivates prior active programs)'}
                </span>
                <Switch
                  checked={draft.active}
                  onCheckedChange={(checked) => setDraft((p) => ({ ...p, active: checked }))}
                  ariaLabel={locale === 'ar' ? 'تفعيل البرنامج' : 'Set program active'}
                />
              </div>
            </div>

            {/* Session Tabs Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {draft.sessions.map((sess) => {
                const isSelected = sess.clientKey === activeSession?.clientKey;
                return (
                  <button
                    key={sess.clientKey}
                    type="button"
                    onClick={() => setActiveSessionKey(sess.clientKey)}
                    className={[
                      'min-h-[44px] rounded-md border px-3.5 py-2 text-[0.9rem] font-semibold ui-transition',
                      isSelected
                        ? 'border-primary bg-primary text-primary-ink'
                        : 'border-border bg-surface text-ink hover:bg-surface-2',
                    ].join(' ')}
                  >
                    {locale === 'ar' ? sess.name_ar : sess.name_en} (
                    {formatDigits(sess.items.length, numeralStyle)})
                  </button>
                );
              })}

              <Button
                variant="outline"
                size="sm"
                onClick={handleAddSession}
                className="min-h-[44px]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{locale === 'ar' ? 'إضافة جلسة' : 'Add Session'}</span>
              </Button>
            </div>

            {/* Active Session Details + Items */}
            {activeSession ? (
              <div className="space-y-5 rounded-lg border border-border bg-bg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <h2 className="text-[1.05rem] font-bold text-ink">
                    {locale === 'ar' ? activeSession.name_ar : activeSession.name_en}
                  </h2>
                  {draft.sessions.length > 1 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRemoveActiveSession}
                      className="min-h-[44px] text-danger"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'حذف الجلسة' : 'Remove Session'}</span>
                    </Button>
                  ) : null}
                </div>

                {/* Session Fields */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="sess-name-ar" className="block text-[0.825rem] font-semibold">
                      {locale === 'ar' ? 'اسم الجلسة (عربي)' : 'Session Name (AR)'}
                    </label>
                    <input
                      id="sess-name-ar"
                      type="text"
                      dir="rtl"
                      value={activeSession.name_ar}
                      onChange={(e) =>
                        updateActiveSession((s) => ({ ...s, name_ar: e.target.value }))
                      }
                      className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="sess-name-en" className="block text-[0.825rem] font-semibold">
                      {locale === 'ar' ? 'اسم الجلسة (إنجليزي)' : 'Session Name (EN)'}
                    </label>
                    <input
                      id="sess-name-en"
                      type="text"
                      dir="ltr"
                      value={activeSession.name_en}
                      onChange={(e) =>
                        updateActiveSession((s) => ({ ...s, name_en: e.target.value }))
                      }
                      className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="sess-cue-ar" className="block text-[0.825rem] font-semibold">
                      {locale === 'ar' ? 'تذكير العادة (عربي)' : 'Habit Cue (AR)'}
                    </label>
                    <input
                      id="sess-cue-ar"
                      type="text"
                      dir="rtl"
                      value={activeSession.habit_cue_ar}
                      onChange={(e) =>
                        updateActiveSession((s) => ({ ...s, habit_cue_ar: e.target.value }))
                      }
                      className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="sess-cue-en" className="block text-[0.825rem] font-semibold">
                      {locale === 'ar' ? 'تذكير العادة (إنجليزي)' : 'Habit Cue (EN)'}
                    </label>
                    <input
                      id="sess-cue-en"
                      type="text"
                      dir="ltr"
                      value={activeSession.habit_cue_en}
                      onChange={(e) =>
                        updateActiveSession((s) => ({ ...s, habit_cue_en: e.target.value }))
                      }
                      className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
                    />
                  </div>
                </div>

                {/* Target minutes + Morning Routine TODO_THERAPIST_REVIEW hint */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="sess-target-minutes"
                      className="block text-[0.825rem] font-semibold"
                    >
                      {locale === 'ar'
                        ? 'المدة المستهدفة للجلسة (دقائق)'
                        : 'Target Session Duration (minutes)'}
                    </label>
                    <input
                      id="sess-target-minutes"
                      type="number"
                      min={1}
                      max={120}
                      value={activeSession.target_minutes}
                      onChange={(e) =>
                        updateActiveSession((s) => ({
                          ...s,
                          target_minutes: Math.max(1, Number(e.target.value) || 5),
                        }))
                      }
                      className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink tabular-nums"
                    />
                    {showMorningReviewHint ? (
                      <div className="flex items-start gap-2 rounded-md border border-border bg-warning-soft p-2.5 text-[0.825rem] text-ink">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                          aria-hidden="true"
                        />
                        <span>
                          {locale === 'ar'
                            ? 'مراجعة الأخصائي (TODO_THERAPIST_REVIEW): الافتراضي 5 دقائق لإجمالي روتين الصباح (وليس لكل تمرين). يمكنك تعديل المدة هنا أو ضبط مدة مخصصة لكل تمرين.'
                            : 'TODO_THERAPIST_REVIEW: Default 5 min reflects total Morning Routine estimate (vs. per-exercise). Adjust target minutes or per-item duration override below.'}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* Reminder Times Editor */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[0.825rem] font-semibold">
                        {locale === 'ar' ? 'أوقات التذكير' : 'Reminder Times'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveSession((s) => ({
                            ...s,
                            reminder_times: [...s.reminder_times, '12:00'],
                          }))
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-[0.8rem] font-medium text-ink hover:bg-surface-2"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'إضافة وقت' : 'Add time'}</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeSession.reminder_times.map((timeVal, idx) => (
                        <div key={`${timeVal}-${idx}`} className="flex items-center gap-1">
                          <input
                            type="time"
                            dir="ltr"
                            value={timeVal}
                            aria-label={`${locale === 'ar' ? 'وقت التذكير' : 'Reminder time'} ${idx + 1}`}
                            onChange={(e) =>
                              updateActiveSession((s) => ({
                                ...s,
                                reminder_times: s.reminder_times.map((rt, rIdx) =>
                                  rIdx === idx ? e.target.value : rt,
                                ),
                              }))
                            }
                            className="min-h-[44px] rounded-md border border-border bg-surface px-2.5 py-1.5 text-[0.9rem] text-ink tabular-nums"
                          />
                          {activeSession.reminder_times.length > 1 ? (
                            <button
                              type="button"
                              aria-label={locale === 'ar' ? 'حذف الوقت' : 'Remove time'}
                              onClick={() =>
                                updateActiveSession((s) => ({
                                  ...s,
                                  reminder_times: s.reminder_times.filter(
                                    (_, rIdx) => rIdx !== idx,
                                  ),
                                }))
                              }
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-bg text-muted hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Days of Week Checkboxes */}
                <div className="space-y-1.5">
                  <span className="block text-[0.825rem] font-semibold">
                    {locale === 'ar' ? 'أيام الجدول الأسبوعي' : 'Weekly Schedule'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {DAY_LABELS.map((d) => {
                      const checked = activeSession.days_of_week.includes(d.day);
                      return (
                        <label
                          key={d.day}
                          className={[
                            'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-[0.875rem] font-medium select-none ui-transition',
                            checked
                              ? 'border-primary bg-primary-soft text-primary'
                              : 'border-border bg-surface text-muted hover:text-ink',
                          ].join(' ')}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleDay(d.day)}
                            className="h-4 w-4 accent-primary"
                          />
                          <span>{locale === 'ar' ? d.ar : d.en}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Session Items List (Drag-and-drop + Move Up/Down) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[1rem] font-bold text-ink">
                      {locale === 'ar' ? 'تمارين الجلسة' : 'Session Exercises'}
                    </h3>
                    <span className="text-[0.825rem] text-muted">
                      {locale === 'ar'
                        ? 'اسحب للترتيب أو استخدم أزرار التحريك'
                        : 'Drag to reorder or use Move Up / Down buttons'}
                    </span>
                  </div>

                  {activeSession.items.length === 0 ? (
                    <EmptyState
                      icon={<Plus className="h-5 w-5" aria-hidden="true" />}
                      title={
                        locale === 'ar'
                          ? 'لا توجد تمارين في هذه الجلسة بعد'
                          : 'No exercises in this session yet'
                      }
                      description={
                        locale === 'ar'
                          ? 'اضغط «إضافة» بجانب أي تمرين في المكتبة لإضافته هنا فوراً.'
                          : 'Click "Add" next to any exercise in the library pane to append it.'
                      }
                    />
                  ) : (
                    <ul className="space-y-3">
                      {activeSession.items.map((item, idx) => {
                        const isShort = activeSession.short_version_exercise_ids.includes(
                          item.exercise_id,
                        );
                        const isDragTarget = dragOverIndex === idx && draggedIndex !== idx;

                        return (
                          <li
                            key={item.clientKey}
                            draggable
                            onDragStart={() => setDraggedIndex(idx)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (dragOverIndex !== idx) setDragOverIndex(idx);
                            }}
                            onDragLeave={() => {
                              if (dragOverIndex === idx) setDragOverIndex(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (draggedIndex !== null) {
                                handleMoveItem(draggedIndex, idx);
                              }
                              setDraggedIndex(null);
                              setDragOverIndex(null);
                            }}
                            onDragEnd={() => {
                              setDraggedIndex(null);
                              setDragOverIndex(null);
                            }}
                            className={[
                              'rounded-lg border p-3.5 space-y-3 ui-transition',
                              isDragTarget
                                ? 'border-primary bg-primary-soft/40'
                                : 'border-border bg-surface',
                            ].join(' ')}
                          >
                            {/* Item Header Row */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <GripVertical
                                  className="h-5 w-5 shrink-0 text-muted cursor-grab"
                                  aria-hidden="true"
                                />
                                <span className="rounded bg-primary-soft px-2 py-0.5 text-[0.8rem] font-bold text-primary tabular-nums">
                                  {item.exercise.code}
                                </span>
                                <span className="truncate text-[0.95rem] font-bold text-ink">
                                  {locale === 'ar' ? item.exercise.name_ar : item.exercise.name_en}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItem(idx, idx - 1)}
                                  aria-label={
                                    locale === 'ar'
                                      ? `تحريك ${item.exercise.name_ar} لأعلى`
                                      : `Move ${item.exercise.name_en} up`
                                  }
                                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-bg text-ink hover:bg-surface-2 disabled:opacity-40 ui-transition"
                                >
                                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <button
                                  type="button"
                                  disabled={idx === activeSession.items.length - 1}
                                  onClick={() => handleMoveItem(idx, idx + 1)}
                                  aria-label={
                                    locale === 'ar'
                                      ? `تحريك ${item.exercise.name_ar} لأسفل`
                                      : `Move ${item.exercise.name_en} down`
                                  }
                                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-bg text-ink hover:bg-surface-2 disabled:opacity-40 ui-transition"
                                >
                                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.clientKey, item.exercise_id)}
                                  aria-label={
                                    locale === 'ar'
                                      ? `حذف ${item.exercise.name_ar}`
                                      : `Remove ${item.exercise.name_en}`
                                  }
                                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-bg text-danger hover:bg-danger-soft ui-transition"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {/* Dose & Side Inputs */}
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
                              <label className="space-y-1 text-[0.8rem]">
                                <span className="font-semibold text-muted">
                                  {t('detail.setsLabel')}
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={item.sets}
                                  onChange={(e) => {
                                    const val = Math.max(1, Number(e.target.value) || 1);
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey ? { ...it, sets: val } : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.9rem] text-ink tabular-nums"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem]">
                                <span className="font-semibold text-muted">
                                  {t('detail.repsLabel')}
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={item.reps}
                                  onChange={(e) => {
                                    const val = Math.max(1, Number(e.target.value) || 1);
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey ? { ...it, reps: val } : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.9rem] text-ink tabular-nums"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem]">
                                <span className="font-semibold text-muted">
                                  {t('detail.holdLabel')} ({locale === 'ar' ? 'ث' : 's'})
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={120}
                                  value={item.hold_sec}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey
                                          ? { ...it, hold_sec: val }
                                          : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.9rem] text-ink tabular-nums"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem]">
                                <span className="font-semibold text-muted">
                                  {t('detail.restLabel')} ({locale === 'ar' ? 'ث' : 's'})
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={300}
                                  value={item.rest_sec}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey
                                          ? { ...it, rest_sec: val }
                                          : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.9rem] text-ink tabular-nums"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem] sm:col-span-2">
                                <span className="font-semibold text-muted">
                                  {locale === 'ar' ? 'الجانب' : 'Side'}
                                </span>
                                <select
                                  value={item.side}
                                  onChange={(e) => {
                                    const val = e.target.value as ExerciseSide;
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey ? { ...it, side: val } : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.875rem] text-ink"
                                >
                                  {EXERCISE_SIDES.map((side) => (
                                    <option key={side} value={side}>
                                      {SIDE_LABELS[side][locale]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>

                            {/* Duration Override, Notes & Short Version Checkbox */}
                            <div className="grid gap-2.5 sm:grid-cols-12 items-end">
                              <label className="space-y-1 text-[0.8rem] sm:col-span-3">
                                <span className="font-semibold text-muted">
                                  {locale === 'ar'
                                    ? 'تجاوز المدة (ثانية)'
                                    : 'Duration override (s)'}
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  placeholder="—"
                                  value={item.duration_override_sec ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const val = raw === '' ? null : Math.max(1, Number(raw) || 1);
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey
                                          ? { ...it, duration_override_sec: val }
                                          : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.875rem] text-ink tabular-nums"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem] sm:col-span-3">
                                <span className="font-semibold text-muted">
                                  {locale === 'ar' ? 'ملاحظة (عربي)' : 'Note (AR)'}
                                </span>
                                <input
                                  type="text"
                                  dir="rtl"
                                  value={item.notes_ar}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey
                                          ? { ...it, notes_ar: val }
                                          : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.875rem] text-ink"
                                />
                              </label>

                              <label className="space-y-1 text-[0.8rem] sm:col-span-3">
                                <span className="font-semibold text-muted">
                                  {locale === 'ar' ? 'ملاحظة (إنجليزي)' : 'Note (EN)'}
                                </span>
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={item.notes_en}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    updateActiveSession((s) => ({
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.clientKey === item.clientKey
                                          ? { ...it, notes_en: val }
                                          : it,
                                      ),
                                    }));
                                  }}
                                  className="min-h-[44px] w-full rounded-md border border-border bg-bg px-2.5 text-[0.875rem] text-ink"
                                />
                              </label>

                              <label
                                className={[
                                  'flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-[0.85rem] font-medium select-none sm:col-span-3 ui-transition',
                                  isShort
                                    ? 'border-accent bg-accent-soft text-accent-text'
                                    : 'border-border bg-bg text-ink hover:bg-surface-2',
                                ].join(' ')}
                              >
                                <input
                                  type="checkbox"
                                  checked={isShort}
                                  onChange={() => handleToggleShortVersion(item.exercise_id)}
                                  className="h-4 w-4 accent-primary"
                                />
                                <span>{locale === 'ar' ? 'نسخة خفيفة' : 'Short Version'}</span>
                              </label>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
