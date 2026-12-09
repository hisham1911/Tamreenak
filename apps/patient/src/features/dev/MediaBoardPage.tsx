import { useState } from 'react';
import { EXERCISES_SEED } from '@tamreenak/content';
import { Badge, ExerciseMedia, MuscleMap } from '@tamreenak/ui';

export function MediaBoardPage() {
  const [locale, setLocale] = useState<'ar' | 'en'>('en');
  const isEn = locale === 'en';

  return (
    <div className="min-h-screen bg-bg text-ink p-6 space-y-6" dir={isEn ? 'ltr' : 'rtl'}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-[1.5rem] font-extrabold">
            Tamreenak Media & Anatomical Contact Sheet (/dev/media-board)
          </h1>
          <p className="text-[0.875rem] text-muted">
            {EXERCISES_SEED.length} exercises · Static Start Poster, Live Loop Rig, Front/Back
            MuscleMap, Verified YouTube & Dossier Coverage
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLocale((l) => (l === 'en' ? 'ar' : 'en'))}
          className="rounded-lg border border-border bg-surface px-4 py-2 font-bold"
        >
          {isEn ? 'Switch to العربية' : 'Switch to English'}
        </button>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {EXERCISES_SEED.map((ex) => (
          <article
            key={ex.id}
            className="rounded-2xl border border-border bg-surface p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge variant="primary">{ex.code}</Badge>
              <div className="flex gap-1">
                <Badge variant="neutral">{ex.media.tier}</Badge>
                <Badge variant={ex.youtube.status === 'verified' ? 'success' : 'warning'}>
                  YT: {ex.youtube.status}
                </Badge>
              </div>
            </div>

            <h2 className="text-[1rem] font-bold">{isEn ? ex.name_en : ex.name_ar}</h2>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#F4F6F9] p-2 flex flex-col items-center">
                <span className="text-[0.65rem] font-bold text-muted mb-1">Start (Poster)</span>
                <ExerciseMedia exercise={ex} mode="poster" paused locale={locale} size="sm" />
              </div>
              <div className="rounded-xl bg-[#F4F6F9] p-2 flex flex-col items-center">
                <span className="text-[0.65rem] font-bold text-muted mb-1">Peak Hold</span>
                <ExerciseMedia exercise={ex} mode="peak" paused locale={locale} size="sm" />
              </div>
            </div>

            <div className="rounded-xl bg-bg p-2 border border-border/60">
              <MuscleMap
                primary={ex.primary_muscles}
                secondary={ex.secondary_muscles}
                locale={locale}
                compact
                showChips={false}
              />
            </div>

            <div className="text-[0.75rem] text-muted flex items-center justify-between">
              <span>{ex.mistakes.length} mistakes</span>
              <span>{ex.sources.length} sources</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
