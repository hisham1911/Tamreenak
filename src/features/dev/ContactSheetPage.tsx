import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { resolveExerciseAnimationSpec } from '@/features/motion-figure/poses';
import { validateAnimationSpecSize } from '@/features/motion-figure/rigSolver';
import { getRepository } from '@/repositories';
import type { ApprovalStatus, Exercise } from '@/types/domain';

const ANATOMICAL_CHECKS: Record<string, string> = {
  G5: 'Verified: Supine bent-knee start -> peak forms straight shoulder-hip-knee line with feet anchored & shoulders on mat.',
  M1: 'Verified: Supine bent-knee start on bed -> knees rotate together right (-1) and left (+1) while shoulders stay flat.',
  G4: 'Verified: Quadruped on mat -> opposite arm forward & opposite leg backward in a level horizontal line; support hand & knee grounded.',
};

type FilterMode = 'all' | ApprovalStatus;

export function ContactSheetPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>('all');

  useEffect(() => {
    let active = true;
    void getRepository()
      .then((repo) => repo.listExercises(true))
      .then((items) => {
        if (!active) return;
        setExercises(items);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load exercises');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = useMemo(() => {
    return exercises
      .map((exercise) => {
        const spec = resolveExerciseAnimationSpec(exercise);
        const size = validateAnimationSpecSize(spec);
        return { exercise, spec, size };
      })
      .filter((item) => (filter === 'all' ? true : item.spec.status === filter));
  }, [exercises, filter]);

  const counts = useMemo(() => {
    let reviewed = 0;
    let draft = 0;
    for (const ex of exercises) {
      const spec = resolveExerciseAnimationSpec(ex);
      if (spec.status === 'reviewed') reviewed += 1;
      else draft += 1;
    }
    return { total: exercises.length, reviewed, draft };
  }, [exercises]);

  return (
    <div dir="ltr" className="min-h-screen bg-bg text-ink p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1>MotionFigure Contact Sheet (Dev)</h1>
            <p className="text-[0.9rem] text-muted">
              Side-by-side Start &amp; Peak verification frames for therapist anatomical review.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" className="tabular-nums">
              Reviewed: {counts.reviewed}
            </Badge>
            <Badge variant="warning" className="tabular-nums">
              Draft: {counts.draft}
            </Badge>
            <Link to="/dev/pose-editor">
              <Button variant="primary" size="sm">
                Open Pose Editor
              </Button>
            </Link>
            <Link to="/">
              <Button variant="ghost" size="sm">
                App Home
              </Button>
            </Link>
          </div>
        </header>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter exercises by status">
          {(['all', 'reviewed', 'draft'] as FilterMode[]).map((mode) => (
            <Button
              key={mode}
              variant={filter === mode ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setFilter(mode)}
            >
              {mode === 'all'
                ? `All (${counts.total})`
                : mode === 'reviewed'
                  ? `Reviewed (${counts.reviewed})`
                  : `Draft (${counts.draft})`}
            </Button>
          ))}
        </div>

        {loading && <p className="text-muted">Loading catalog exercises...</p>}
        {error && <p className="text-danger">{error}</p>}

        <div className="grid gap-5 md:grid-cols-2">
          {cards.map(({ exercise, spec, size }) => {
            const verificationNote = ANATOMICAL_CHECKS[exercise.code] ?? exercise.source_notes;
            return (
              <article
                key={exercise.id}
                className="rounded-lg border border-border bg-surface p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[1.1rem] font-bold">
                      {exercise.code} — {exercise.name_en} ({exercise.name_ar})
                    </h2>
                    <p className="text-[0.875rem] text-muted">
                      Camera: {spec.camera} · Prop: {spec.prop} · Anchor: {spec.anchor}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={spec.status === 'reviewed' ? 'success' : 'warning'}>
                      {spec.status}
                    </Badge>
                    <Badge variant={size.valid ? 'primary' : 'danger'} className="tabular-nums">
                      {size.bytes} B
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="block text-[0.875rem] font-semibold text-muted">Start</span>
                    <MotionFigure
                      spec={spec}
                      phase="idle"
                      phaseProgress={0}
                      className="aspect-[320/220] w-full bg-bg"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="block text-[0.875rem] font-semibold text-muted">Peak</span>
                    <MotionFigure
                      spec={spec}
                      phase="hold"
                      phaseProgress={0.15}
                      className="aspect-[320/220] w-full bg-bg"
                    />
                  </div>
                </div>

                <p className="prose-limit text-[0.875rem] text-ink">{verificationNote}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[0.875rem] text-muted">
                    Muscles: {spec.muscles.join(', ')}
                  </span>
                  <Link to={`/dev/pose-editor?code=${encodeURIComponent(exercise.code)}`}>
                    <Button variant="outline" size="sm">
                      Edit in Pose Editor
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
