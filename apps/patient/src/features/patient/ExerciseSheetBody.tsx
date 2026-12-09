import { AlertTriangle, ExternalLink, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Locale, NumeralStyle, SessionItemWithExercise } from '@tamreenak/core';
import { formatDigits, formatDurationSeconds } from '@tamreenak/core';
import { ExerciseMedia, MuscleMap } from '@tamreenak/ui';

export interface ExerciseSheetBodyProps {
  item: SessionItemWithExercise;
  locale: Locale;
  numeralStyle: NumeralStyle;
  onMediaInteraction?: () => void;
}

function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube-nocookie.com/embed/${v}?rel=0`;
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '');
      if (id) return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export function ExerciseSheetBody({
  item,
  locale,
  numeralStyle,
  onMediaInteraction,
}: ExerciseSheetBodyProps) {
  const { t } = useTranslation();
  const [mediaTab, setMediaTab] = useState<'video' | 'muscle' | 'howto'>('video');
  const [embedOpen, setEmbedOpen] = useState(false);

  const ex = item.exercise;
  const isEn = locale === 'en';
  const steps = isEn ? ex.steps_en : ex.steps_ar;
  const goal = isEn ? ex.goal_en : ex.goal_ar;
  const breathing = isEn ? ex.breathing_en : ex.breathing_ar;
  const safety = isEn ? ex.safety_en : ex.safety_ar;
  const doctorCue = isEn ? item.notes_en : item.notes_ar;

  const doseLabel =
    item.time_based_sec !== null && item.time_based_sec > 0
      ? formatDurationSeconds(item.time_based_sec, locale, numeralStyle)
      : `${formatDigits(item.sets, numeralStyle)} × ${formatDigits(item.reps, numeralStyle)}`;

  const holdLabel =
    item.hold_sec > 0
      ? `${isEn ? 'Hold' : 'ثبات'} ${formatDurationSeconds(item.hold_sec, locale, numeralStyle)}`
      : null;

  const embedUrl =
    ex.youtube.status === 'verified' && ex.youtube.url
      ? extractYouTubeEmbedUrl(ex.youtube.url)
      : null;

  const handleTabSwitch = (next: 'video' | 'muscle' | 'howto') => {
    setMediaTab(next);
    onMediaInteraction?.();
  };

  return (
    <div className="space-y-5" onPointerDown={() => onMediaInteraction?.()}>
      <div className="rounded-2xl bg-[#F4F6F9] p-4 flex items-center justify-center min-h-[210px]">
        {mediaTab === 'muscle' ? (
          <div className="w-full py-1">
            <MuscleMap
              primary={ex.primary_muscles}
              secondary={ex.secondary_muscles}
              locale={locale}
              compact
              showChips={false}
            />
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-2">
            <div className="w-full max-w-[260px] aspect-square flex items-center justify-center">
              <ExerciseMedia
                exercise={ex}
                mode={mediaTab === 'video' ? 'video' : 'peak'}
                paused={mediaTab !== 'video'}
                locale={locale}
                size="lg"
              />
            </div>
            {mediaTab === 'howto' && steps[0] ? (
              <p className="text-center text-[0.825rem] font-medium text-muted px-2">
                {steps[1] ?? steps[0]}
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* Reference-style rounded pill tabs: Video | Muscle | How to do */}
      <div
        role="tablist"
        aria-label={isEn ? 'Exercise view modes' : 'أوضاع عرض التمرين'}
        className="mx-auto grid max-w-sm grid-cols-3 rounded-full bg-[#EEF2F7] p-1"
      >
        {(
          [
            { id: 'video', label: t('sheet.tabVideo') },
            { id: 'muscle', label: t('sheet.tabMuscle') },
            { id: 'howto', label: t('sheet.tabHowTo') },
          ] as const
        ).map((tab) => {
          const active = mediaTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabSwitch(tab.id)}
              data-testid={`sheet-tab-${tab.id}`}
              className={[
                'min-h-[40px] rounded-full px-3 text-[0.875rem] font-bold transition-colors duration-75',
                active ? 'bg-[#0B63F6] text-white shadow-sm' : 'text-muted hover:text-ink',
              ].join(' ')}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* DURATION / DOSE */}
      <section className="flex items-center justify-between border-y border-border py-3.5">
        <span className="text-[0.875rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
          {t('sheet.duration')}
        </span>
        <div className="text-end">
          <span className="text-[1.15rem] font-extrabold text-ink tabular-nums">{doseLabel}</span>
          {holdLabel ? <p className="text-[0.78rem] text-muted">{holdLabel}</p> : null}
        </div>
      </section>

      {doctorCue ? (
        <section className="rounded-xl border border-[#0B63F6]/20 bg-[#EDF4FF] px-3.5 py-2.5 text-[0.9rem] text-ink">
          <span className="font-bold text-[#0B63F6]">
            {isEn ? 'Doctor cue: ' : 'توجيه طبيبك: '}
          </span>
          {doctorCue}
        </section>
      ) : null}

      {/* INSTRUCTIONS + GOAL */}
      <section className="space-y-2.5">
        <h3 className="text-[0.875rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
          {t('sheet.instructions')}
        </h3>
        <ol className="space-y-2 text-[0.95rem] text-ink">
          {steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EDF4FF] text-[0.75rem] font-bold text-[#0B63F6] tabular-nums">
                {formatDigits(idx + 1, numeralStyle)}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        {goal ? (
          <div className="rounded-xl bg-[#F4F6F9] px-3.5 py-2.5 text-[0.875rem] text-ink">
            <span className="font-bold text-[#0B63F6]">{t('sheet.goal')}: </span>
            {goal}
          </div>
        ) : null}
      </section>

      {/* FOCUS AREA + FRONT/BACK MUSCLE MAP */}
      <section className="space-y-3">
        <h3 className="text-[0.875rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
          {t('sheet.focusArea')}
        </h3>
        <MuscleMap primary={ex.primary_muscles} secondary={ex.secondary_muscles} locale={locale} />
      </section>

      {/* COMMON MISTAKES (1, 2, 3) */}
      {ex.mistakes.length > 0 ? (
        <section className="space-y-3" data-testid="sheet-common-mistakes">
          <h3 className="text-[0.875rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
            {t('sheet.commonMistakes')}
          </h3>
          <ul className="space-y-3">
            {ex.mistakes.slice(0, 3).map((m, idx) => (
              <li key={idx} className="flex items-start gap-3 text-[0.9rem]">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[0.8rem] font-extrabold text-[#0B63F6] tabular-nums">
                  {formatDigits(idx + 1, numeralStyle)}
                </span>
                <div className="space-y-0.5">
                  <p className="font-bold text-ink">{isEn ? m.title_en : m.title_ar}</p>
                  <p className="text-muted leading-relaxed">
                    {isEn ? m.explanation_en : m.explanation_ar}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* BREATHING TIPS */}
      <section className="space-y-2">
        <h3 className="text-[0.875rem] font-extrabold uppercase tracking-wide text-[#0B63F6]">
          {t('sheet.breathingTips')}
        </h3>
        <ul className="space-y-1 text-[0.9rem] text-ink list-disc list-inside">
          <li>{breathing}</li>
        </ul>
      </section>

      {/* SAFETY STOP CALLOUT */}
      <section className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-[0.875rem] text-danger">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>{t('sheet.safetyNote')}: </strong>
          {safety}
        </p>
      </section>

      {/* VERIFIED YOUTUBE VIDEO (click-to-load privacy-enhanced embed + link) */}
      {ex.youtube.status === 'verified' && ex.youtube.url ? (
        <section className="rounded-xl border border-border bg-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[0.78rem] font-bold uppercase text-[#0B63F6]">
                {t('sheet.youtubeWatch')}
              </p>
              <p className="truncate text-[0.875rem] font-semibold text-ink">
                {ex.youtube.title} · {ex.youtube.channel}
              </p>
            </div>
            {embedUrl ? (
              <button
                type="button"
                onClick={() => setEmbedOpen((v) => !v)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#0B63F6] px-3 py-1.5 text-[0.8rem] font-bold text-white"
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                <span>{embedOpen ? (isEn ? 'Hide' : 'إخفاء') : isEn ? 'Watch' : 'مشاهدة'}</span>
              </button>
            ) : null}
          </div>

          {embedOpen && embedUrl ? (
            <div className="overflow-hidden rounded-lg aspect-video bg-black">
              <iframe
                src={embedUrl}
                title={ex.youtube.title ?? (isEn ? ex.name_en : ex.name_ar)}
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          ) : null}

          {ex.youtube.differences && ex.youtube.differences !== 'None significant.' ? (
            <p className="text-[0.78rem] text-muted">{ex.youtube.differences}</p>
          ) : null}

          <a
            href={ex.youtube.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[0.825rem] font-semibold text-[#0B63F6] hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Open on YouTube' : 'فتح في يوتيوب'}</span>
          </a>
        </section>
      ) : null}
    </div>
  );
}
