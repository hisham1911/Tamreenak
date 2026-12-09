import { ExternalLink, LayoutGrid, List, Search, Upload } from 'lucide-react';
import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import type { ClinicianProfile, Exercise, SessionPhase } from '@tamreenak/core';
import { PHASE_LABELS, SESSION_PHASES } from '@tamreenak/core';
import { Badge, Button, ExerciseMedia, MuscleMap, Sheet } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories/httpClinicRepository';

export function LibraryPage({ profile }: { profile: ClinicianProfile }) {
  const isEn = profile.locale === 'en';
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<SessionPhase | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'reviewed' | 'draft'>('all');
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    clinicRepository
      .listExercises()
      .then(setExercises)
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (statusFilter !== 'all' && ex.content_status !== statusFilter) return false;
      if (phaseFilter !== 'all' && !ex.suggested_phases.includes(phaseFilter)) return false;
      if (q) {
        const hay =
          `${ex.code} ${ex.name_en} ${ex.name_ar} ${ex.goal_en} ${ex.goal_ar}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, phaseFilter, search, statusFilter]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      const kind = file.type.includes('webm')
        ? 'video_webm'
        : file.type.includes('mp4')
          ? 'video_mp4'
          : 'poster';
      const updated = await clinicRepository.uploadExerciseMedia(selected.code, kind, dataUrl);
      setSelected(updated);
      setExercises((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>{isEn ? 'Exercise Library' : 'مكتبة التمارين'}</h1>
          <p className="text-[0.875rem] text-muted">
            {filtered.length} / {exercises.length} {isEn ? 'exercises' : 'تمرين'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === 'grid' ? 'primary' : 'secondary'}
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'primary' : 'secondary'}
            onClick={() => setViewMode('list')}
            aria-label="List view"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-muted absolute start-3 top-3" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEn ? 'Search code or exercise name...' : 'ابحث بالرمز أو الاسم...'}
            className="w-full rounded-md border border-border bg-surface ps-9 pe-3 py-2 text-[0.9rem]"
          />
        </div>

        <select
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value as SessionPhase | 'all')}
          aria-label={isEn ? 'Filter by phase' : 'تصفية حسب المرحلة'}
          className="rounded-md border border-border bg-surface px-3 py-2 text-[0.9rem]"
        >
          <option value="all">{isEn ? 'All phases' : 'كل المراحل'}</option>
          {SESSION_PHASES.map((p) => (
            <option key={p} value={p}>
              {isEn ? PHASE_LABELS[p].en : PHASE_LABELS[p].ar}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'reviewed' | 'draft')}
          aria-label={isEn ? 'Filter by review status' : 'تصفية حسب حالة المراجعة'}
          className="rounded-md border border-border bg-surface px-3 py-2 text-[0.9rem]"
        >
          <option value="all">{isEn ? 'All statuses' : 'كل الحالات'}</option>
          <option value="reviewed">{isEn ? 'Reviewed (16 core)' : 'مراجَع (الأساسية)'}</option>
          <option value="draft">{isEn ? 'Draft starter' : 'مسودة إضافية'}</option>
        </select>
      </div>

      <div
        className={viewMode === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-2.5'}
      >
        {filtered.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => setSelected(ex)}
            className={[
              'text-start rounded-lg border border-border bg-surface p-4 hover:border-primary ui-transition',
              viewMode === 'list' ? 'flex w-full items-center gap-4' : 'space-y-3',
            ].join(' ')}
          >
            <div
              className={
                viewMode === 'list'
                  ? 'h-20 w-20 shrink-0 rounded-md bg-[#F4F6F9] p-1'
                  : 'rounded-md bg-[#F4F6F9] p-3 flex justify-center'
              }
            >
              <ExerciseMedia
                exercise={ex}
                mode="poster"
                paused
                preferStaticAsset
                locale={profile.locale}
                size="sm"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="primary">{ex.code}</Badge>
                <Badge variant={ex.content_status === 'reviewed' ? 'neutral' : 'warning'}>
                  {ex.content_status}
                </Badge>
                <Badge variant="neutral">{ex.media.tier}</Badge>
              </div>
              <p className="font-bold text-ink truncate">{isEn ? ex.name_en : ex.name_ar}</p>
              <p className="text-[0.8rem] text-muted line-clamp-2">
                {isEn ? ex.goal_en : ex.goal_ar}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Exercise Clinical Dossier Drawer */}
      <Sheet
        open={selected !== null}
        onOpenChange={(o) => !o && setSelected(null)}
        title={selected ? `${selected.code} — ${isEn ? selected.name_en : selected.name_ar}` : ''}
      >
        {selected ? (
          <div className="p-4 space-y-5 max-h-[82dvh] overflow-y-auto">
            <div className="rounded-xl bg-[#F4F6F9] p-4 flex justify-center">
              <ExerciseMedia exercise={selected} mode="video" locale={profile.locale} size="lg" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant={selected.content_status === 'reviewed' ? 'success' : 'warning'}>
                  {selected.content_status}
                </Badge>
                <Badge variant="neutral">{selected.media.tier}</Badge>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-[0.825rem] font-semibold">
                <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{uploading ? '...' : isEn ? 'Upload Poster/Video' : 'رفع صورة/فيديو'}</span>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e)}
                />
              </label>
            </div>

            <section className="space-y-2">
              <h3 className="font-bold text-[0.9rem]">
                {isEn ? 'Target Muscles' : 'العضلات المستهدفة'}
              </h3>
              <MuscleMap
                primary={selected.primary_muscles}
                secondary={selected.secondary_muscles}
                locale={profile.locale}
              />
            </section>

            {selected.mistakes.length > 0 ? (
              <section className="space-y-2">
                <h3 className="font-bold text-[0.9rem]">
                  {isEn ? 'Common Mistakes' : 'الأخطاء الشائعة'}
                </h3>
                <ul className="space-y-1.5 text-[0.875rem]">
                  {selected.mistakes.map((m, i) => (
                    <li key={i}>
                      <strong>
                        {i + 1}. {isEn ? m.title_en : m.title_ar}:
                      </strong>{' '}
                      {isEn ? m.explanation_en : m.explanation_ar}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {selected.sources.length > 0 ? (
              <section className="space-y-1.5">
                <h3 className="font-bold text-[0.9rem]">
                  {isEn ? 'Verified Clinical Citations' : 'المصادر الطبية'}
                </h3>
                {selected.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[0.825rem] text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {src.publisher}: {src.title}
                    </span>
                  </a>
                ))}
              </section>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
