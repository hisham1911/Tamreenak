import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Locale, NumeralStyle, SessionItemWithExercise } from '@tamreenak/core';
import { formatDigits } from '@tamreenak/core';
import { Sheet } from '@tamreenak/ui';
import { ExerciseSheetBody } from './ExerciseSheetBody';

export interface ExerciseSheetProps {
  item: SessionItemWithExercise | null;
  open: boolean;
  index: number;
  total: number;
  locale: Locale;
  numeralStyle: NumeralStyle;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function ExerciseSheet({
  item,
  open,
  index,
  total,
  locale,
  numeralStyle,
  onPrev,
  onNext,
  onClose,
}: ExerciseSheetProps) {
  const { t } = useTranslation();

  if (!item) return null;
  const isEn = locale === 'en';
  const title = isEn ? item.exercise.name_en : item.exercise.name_ar;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={title}
      closeLabel={t('sheet.close')}
    >
      <div className="flex flex-col max-h-[84dvh]" data-testid="exercise-sheet">
        <div className="flex-1 overflow-y-auto px-4 pb-5">
          <ExerciseSheetBody item={item} locale={locale} numeralStyle={numeralStyle} />
        </div>

        <div className="border-t border-border bg-bg px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={index <= 0}
              aria-label={t('player.prev')}
              className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F5F9] text-ink disabled:opacity-35"
            >
              <ChevronLeft className="h-5 w-5 rtl-mirror" aria-hidden="true" />
            </button>
            <span className="min-w-[44px] text-center text-[0.95rem] font-bold tabular-nums text-ink">
              {formatDigits(index + 1, numeralStyle)}/{formatDigits(total, numeralStyle)}
            </span>
            <button
              type="button"
              onClick={onNext}
              disabled={index >= total - 1}
              aria-label={t('player.next')}
              className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F5F9] text-ink disabled:opacity-35"
            >
              <ChevronRight className="h-5 w-5 rtl-mirror" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="exercise-sheet-close-btn"
            style={{
              background: 'linear-gradient(135deg, var(--cta-start-from), var(--cta-start-to))',
            }}
            className="touch-target flex-1 rounded-full py-3 text-[1rem] font-extrabold uppercase tracking-wide text-white shadow-md"
          >
            {t('sheet.close')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
