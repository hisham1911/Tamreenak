import { ChevronLeft, ChevronRight, ShieldAlert, Wind } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/Badge';
import { Sheet } from '@/components/ui/Sheet';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import {
  GLOBAL_BREATHING,
  GLOBAL_STOP_WARNINGS,
  GLOBAL_STOP_WARNINGS_TITLE,
} from '@/data/catalog/guidance.seed';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { MuscleDiagram } from '@/features/motion-figure/MuscleDiagram';
import { resolveExerciseAnimationSpec } from '@/features/motion-figure/poses';
import { formatDigits, formatDurationSeconds } from '@/i18n/formatters';
import type { Exercise, Locale, MuscleId, NumeralStyle, SessionItem } from '@/types/domain';

export interface ExerciseDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: Array<SessionItem & { exercise: Exercise }>;
  currentIndex: number;
  onIndexChange: (nextIndex: number) => void;
  locale: Locale;
  numeralStyle?: NumeralStyle;
}

const MUSCLE_LABELS: Record<MuscleId, { ar: string; en: string }> = {
  abs: { ar: 'عضلات البطن', en: 'Abdominals' },
  lower_back: { ar: 'أسفل الظهر', en: 'Lower back' },
  glutes: { ar: 'عضلات الحوض والأرداف', en: 'Glutes' },
  hip_flexors: { ar: 'أمام الحوض', en: 'Hip flexors' },
  neck: { ar: 'عضلات الرقبة', en: 'Neck' },
  upper_traps: { ar: 'أعلى الكتف والرقبة', en: 'Upper trapezius' },
  upper_back: { ar: 'أعلى الظهر', en: 'Upper back' },
  shoulders: { ar: 'الكتفان', en: 'Shoulders' },
  chest: { ar: 'عضلات الصدر', en: 'Chest' },
  outer_hip: { ar: 'جانب الحوض', en: 'Outer hip' },
};

function isTodoReview(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed === 'TODO_THERAPIST_REVIEW';
}

export function ExerciseDetailSheet({
  open,
  onOpenChange,
  items,
  currentIndex,
  onIndexChange,
  locale,
  numeralStyle = 'western',
}: ExerciseDetailSheetProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('animation');

  const safeIndex = Math.max(0, Math.min(currentIndex, items.length - 1));
  const currentItem = items[safeIndex];
  if (!currentItem) {
    return null;
  }

  const isEn = locale === 'en';
  const exercise = currentItem.exercise;
  const title = isEn ? exercise.name_en : exercise.name_ar;
  const steps = isEn ? exercise.steps_en : exercise.steps_ar;
  const rawGoal = isEn ? exercise.goal_en : exercise.goal_ar;
  const rawMistakes = isEn ? exercise.mistakes_en : exercise.mistakes_ar;
  const authoredMistakes = rawMistakes.filter((m) => !isTodoReview(m));
  const breathing =
    (isEn ? exercise.breathing_en : exercise.breathing_ar) || GLOBAL_BREATHING[locale];
  const itemNotes = (isEn ? currentItem.notes_en : currentItem.notes_ar).trim();

  const holdSec =
    currentItem.hold_sec > 0
      ? currentItem.hold_sec
      : (currentItem.duration_override_sec ?? exercise.default_hold_sec);

  const doseSummary = `${formatDigits(currentItem.sets, numeralStyle)} × ${formatDigits(
    currentItem.reps,
    numeralStyle,
  )}`;

  const spec = resolveExerciseAnimationSpec(exercise);
  const canPrev = safeIndex > 0;
  const canNext = safeIndex < items.length - 1;

  const tabItems: TabItem[] = [
    {
      value: 'animation',
      label: isEn ? 'Animation' : 'الحركة',
      content: (
        <div className="space-y-4">
          <MotionFigure
            spec={spec}
            videoUrl={exercise.video_url}
            className="mx-auto aspect-[16/11] w-full max-w-md"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              {t('detail.setsLabel')}: {formatDigits(currentItem.sets, numeralStyle)}
            </Badge>
            <Badge variant="primary">
              {t('detail.repsLabel')}: {formatDigits(currentItem.reps, numeralStyle)}
            </Badge>
            <Badge variant="neutral">
              {t('detail.holdLabel')}: {formatDurationSeconds(holdSec, locale, numeralStyle)}
            </Badge>
            <Badge variant="neutral">
              {t('detail.restLabel')}:{' '}
              {formatDurationSeconds(currentItem.rest_sec, locale, numeralStyle)}
            </Badge>
          </div>

          {itemNotes ? (
            <div className="rounded-lg border border-border bg-primary-soft px-4 py-3 text-[0.95rem] text-ink">
              {itemNotes}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      value: 'muscles',
      label: isEn ? 'Muscles' : 'العضلات',
      content: (
        <div className="space-y-4">
          <div className="flex justify-center rounded-lg border border-border bg-surface p-4">
            <MuscleDiagram muscles={exercise.muscles} />
          </div>

          <div className="space-y-2">
            <p className="text-[0.95rem] font-semibold text-ink">
              {isEn ? 'Target areas' : 'العضلات المستهدفة'}
            </p>
            <div className="flex flex-wrap gap-2">
              {exercise.muscles.map((muscleId) => {
                const label = MUSCLE_LABELS[muscleId]?.[locale] ?? muscleId;
                return (
                  <Badge key={muscleId} variant="accent">
                    {label}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      ),
    },
    {
      value: 'howto',
      label: isEn ? 'How to do' : 'طريقة الأداء',
      content: (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-[1.05rem] font-semibold text-ink">{t('detail.stepsTab')}</h3>
            <ol className="space-y-2.5">
              {steps.map((step, index) => (
                <li
                  key={`${exercise.id}-step-${index}`}
                  className="flex items-start gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.875rem] font-bold text-primary tabular-nums">
                    {formatDigits(index + 1, numeralStyle)}
                  </span>
                  <span className="prose-limit text-[0.95rem] text-ink leading-relaxed">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-[0.95rem] font-semibold text-ink">{t('detail.goalTab')}</p>
            {isTodoReview(rawGoal) ? (
              <p className="text-[0.9rem] text-muted" data-testid="detail-goal-todo">
                {isEn
                  ? 'Goal note pending physiotherapist review.'
                  : 'ملاحظة الهدف بانتظار تأكيد أخصائي العلاج الطبيعي.'}
              </p>
            ) : (
              <p className="prose-limit text-[0.95rem] text-ink">{rawGoal}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-[0.95rem]">
            <span className="font-medium text-muted">
              {isEn ? 'Prescribed dose' : 'الجرعة الموصوفة'}
            </span>
            <span className="font-bold text-ink tabular-nums">
              {doseSummary} · {t('detail.holdLabel')}{' '}
              {formatDurationSeconds(holdSec, locale, numeralStyle)}
            </span>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-[0.95rem] font-semibold text-ink">{t('detail.mistakesTitle')}</p>
            {authoredMistakes.length > 0 ? (
              <ul className="list-disc ps-5 space-y-1 text-[0.9rem] text-ink">
                {authoredMistakes.map((mistake, idx) => (
                  <li key={idx}>{mistake}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.9rem] text-muted" data-testid="detail-mistakes-todo">
                {isEn
                  ? 'Common mistakes checklist pending physiotherapist review.'
                  : 'قائمة الأخطاء الشائعة بانتظار مراجعة أخصائي العلاج الطبيعي.'}
              </p>
            )}
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-border bg-primary-soft px-4 py-3">
            <Wind className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-[0.95rem] font-semibold text-ink">{t('detail.breathingTitle')}</p>
              <p className="prose-limit text-[0.9rem] text-ink">{breathing}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-border bg-danger-soft px-4 py-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="text-[0.95rem] font-semibold text-ink">
                {GLOBAL_STOP_WARNINGS_TITLE[locale]}
              </p>
              <ul className="list-disc ps-5 space-y-1 text-[0.9rem] text-ink">
                {GLOBAL_STOP_WARNINGS.map((item, idx) => (
                  <li key={idx}>{item[locale]}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={`${exercise.code} · ${doseSummary}`}
    >
      <div className="space-y-4" data-testid="exercise-detail-sheet">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => onIndexChange(safeIndex - 1)}
            aria-label={isEn ? 'Previous exercise' : 'التمرين السابق'}
            className="touch-target inline-flex items-center justify-center rounded-md border border-border bg-bg px-3 text-ink hover:bg-surface-2 disabled:opacity-40 ui-transition"
            data-testid="detail-prev-btn"
          >
            <ChevronLeft className="h-5 w-5 rtl-mirror" aria-hidden="true" />
          </button>

          <span className="text-[0.95rem] font-semibold text-ink tabular-nums">
            <span dir="ltr" className="inline-block whitespace-nowrap">
              {formatDigits(safeIndex + 1, numeralStyle)} /{' '}
              {formatDigits(items.length, numeralStyle)}
            </span>
          </span>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => onIndexChange(safeIndex + 1)}
            aria-label={isEn ? 'Next exercise' : 'التمرين التالي'}
            className="touch-target inline-flex items-center justify-center rounded-md border border-border bg-bg px-3 text-ink hover:bg-surface-2 disabled:opacity-40 ui-transition"
            data-testid="detail-next-btn"
          >
            <ChevronRight className="h-5 w-5 rtl-mirror" aria-hidden="true" />
          </button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} items={tabItems} ariaLabel={title} />
      </div>
    </Sheet>
  );
}
