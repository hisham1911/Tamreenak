import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Slider } from '@/components/ui/Slider';
import { formatDigits } from '@/i18n/formatters';
import type { FeelingScore, Locale, NumeralStyle } from '@/types/domain';

export interface PostSessionCheckInSubmit {
  painScore: number;
  feeling: FeelingScore;
  note: string;
}

export interface PostSessionCheckInProps {
  locale: Locale;
  numeralStyle?: NumeralStyle;
  initialPainScore?: number;
  initialFeeling?: FeelingScore;
  loading?: boolean;
  onSubmit: (data: PostSessionCheckInSubmit) => void | Promise<void>;
  onSkip?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function PainExpressionFace({ score }: { score: number }) {
  // Calm, clinical inline vector expression matching pain score 0..10
  const toneColor =
    score <= 2
      ? 'var(--success)'
      : score <= 5
        ? 'var(--primary)'
        : score <= 7
          ? 'var(--warning)'
          : 'var(--danger)';

  const mouthPath =
    score <= 2
      ? 'M 14 23 Q 20 28 26 23'
      : score <= 5
        ? 'M 14 24 L 26 24'
        : score <= 7
          ? 'M 14 26 Q 20 22 26 26'
          : 'M 13 27 Q 20 20 27 27';

  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="var(--surface)" stroke={toneColor} strokeWidth="2.2" />
      <circle cx="14.5" cy="15.5" r="1.8" fill="var(--ink)" />
      <circle cx="25.5" cy="15.5" r="1.8" fill="var(--ink)" />
      <path d={mouthPath} fill="none" stroke={toneColor} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function PostSessionCheckIn({
  locale,
  numeralStyle = 'western',
  initialPainScore = 2,
  initialFeeling = 'same',
  loading = false,
  onSubmit,
  onSkip,
  open,
  onOpenChange,
}: PostSessionCheckInProps) {
  const { t } = useTranslation();
  const isEn = locale === 'en';

  const [painScore, setPainScore] = useState(initialPainScore);
  const [feeling, setFeeling] = useState<FeelingScore>(initialFeeling);
  const [note, setNote] = useState('');

  const painLabel = (() => {
    if (painScore === 0) return isEn ? 'No pain' : 'لا يوجد ألم';
    if (painScore <= 3) return isEn ? 'Mild' : 'خفيف';
    if (painScore <= 6) return isEn ? 'Moderate' : 'متوسط';
    return isEn ? 'Strong — tell your therapist' : 'قوي — أخبر الأخصائي';
  })();

  const content = (
    <div className="space-y-5" data-testid="post-session-checkin">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <PainExpressionFace score={painScore} />
            <div>
              <p className="font-semibold text-ink">{t('checkIn.painQuestion')}</p>
              <p className="text-[0.875rem] text-muted">{painLabel}</p>
            </div>
          </div>
          <span className="rounded-md bg-primary-soft px-3 py-1.5 text-[1.05rem] font-bold text-primary tabular-nums">
            {formatDigits(painScore, numeralStyle)} / {formatDigits(10, numeralStyle)}
          </span>
        </div>

        <Slider
          value={painScore}
          onValueChange={setPainScore}
          min={0}
          max={10}
          step={1}
          ariaLabel={t('checkIn.painQuestion')}
        />

        <div className="flex justify-between text-[0.875rem] text-muted tabular-nums">
          <span>
            {formatDigits(0, numeralStyle)} · {t('checkIn.painNone')}
          </span>
          <span>
            {formatDigits(10, numeralStyle)} · {t('checkIn.painSevere')}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <p className="font-semibold text-ink">{t('checkIn.feelingQuestion')}</p>
        <div className="grid grid-cols-3 gap-2">
          {(['easier', 'same', 'harder'] as const).map((option) => {
            const selected = feeling === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFeeling(option)}
                aria-pressed={selected}
                className={[
                  'min-h-[48px] min-w-[48px] rounded-lg border px-3 py-2.5 text-center font-semibold ui-transition',
                  selected
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border bg-bg text-ink hover:bg-surface-2',
                ].join(' ')}
              >
                {t(`checkIn.${option}`)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="checkin-note-input" className="block text-[0.9rem] font-medium text-muted">
          {t('checkIn.notePlaceholder')}
        </label>
        <textarea
          id="checkin-note-input"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('checkIn.notePlaceholder')}
          className="w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-primary focus:outline-none"
        />
      </div>

      <div className="space-y-2.5 pt-1">
        <Button
          type="button"
          variant="accent"
          size="lg"
          fullWidth
          loading={loading}
          onClick={() => void onSubmit({ painScore, feeling, note: note.trim() })}
          data-testid="checkin-submit-btn"
        >
          {t('checkIn.saveDone')}
        </Button>

        {onSkip ? (
          <Button
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            disabled={loading}
            onClick={onSkip}
          >
            {t('safety.returnHome')}
          </Button>
        ) : null}
      </div>
    </div>
  );

  if (open !== undefined && onOpenChange) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={t('checkIn.title')}>
        {content}
      </Sheet>
    );
  }

  return (
    <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
      <h2 className="text-[1.15rem] font-semibold text-ink">{t('checkIn.title')}</h2>
      {content}
    </section>
  );
}
