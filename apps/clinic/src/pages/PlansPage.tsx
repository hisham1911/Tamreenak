import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  GripVertical,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  ClinicianProfile,
  Exercise,
  PatientSummary,
  ProgramBundle,
  SessionPhase,
  SideMode,
} from '@tamreenak/core';
import {
  PHASE_LABELS,
  SESSION_PHASES,
  estimateSessionItemSeconds,
  evaluatePlanWarnings,
  sortPlanItemsByPhase,
} from '@tamreenak/core';
import { Badge, Button, Dialog } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories/httpClinicRepository';

interface DraftItem {
  localKey: string;
  exercise_id: string;
  phase: SessionPhase;
  order_index: number;
  sets: number;
  reps: number;
  hold_sec: number;
  rest_sec: number;
  time_based_sec: number | null;
  side_mode: SideMode;
  tempo_up: number;
  tempo_hold: number;
  tempo_down: number;
  notes_ar: string;
  notes_en: string;
  short_version: boolean;
  exercise: Exercise;
}

export function PlansPage({ profile }: { profile: ClinicianProfile }) {
  const [params] = useSearchParams();
  const isEn = profile.locale === 'en';

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState(params.get('patientId') ?? '');
  const [activeProgramId, setActiveProgramId] = useState<string | null>(null);
  const [templates, setTemplates] = useState<ProgramBundle[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [copyOpen, setCopyOpen] = useState(false);
  const [copySourceId, setCopySourceId] = useState('');
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateNameAr, setTemplateNameAr] = useState('قالب برنامج علاجي');
  const [templateNameEn, setTemplateNameEn] = useState('Rehab Program Template');

  const hydrateFromBundle = useCallback((bundle: ProgramBundle | null) => {
    setActiveProgramId(bundle?.program.id ?? null);
    if (!bundle || bundle.sessions.length === 0) {
      setItems([]);
      return;
    }
    const allItems = sortPlanItemsByPhase(bundle.sessions.flatMap((s) => s.items));
    setItems(
      allItems.map((it, idx) => ({
        localKey: `${it.id}-${idx}`,
        exercise_id: it.exercise_id,
        phase: it.phase,
        order_index: idx,
        sets: it.sets,
        reps: it.reps,
        hold_sec: it.hold_sec,
        rest_sec: it.rest_sec,
        time_based_sec: it.time_based_sec,
        side_mode: it.side_mode,
        tempo_up: it.tempo_up,
        tempo_hold: it.tempo_hold,
        tempo_down: it.tempo_down,
        notes_ar: it.notes_ar,
        notes_en: it.notes_en,
        short_version: it.short_version,
        exercise: it.exercise,
      })),
    );
  }, []);

  useEffect(() => {
    Promise.all([
      clinicRepository.listPatients(),
      clinicRepository.listTemplates(),
      clinicRepository.listExercises(),
    ]).then(([pts, tmpls, exs]) => {
      setPatients(pts);
      setTemplates(tmpls);
      setExercises(exs);
      if (!selectedPatientId && pts[0]) {
        setSelectedPatientId(pts[0].patient.id);
      }
    });
  }, [selectedPatientId]);

  useEffect(() => {
    if (!selectedPatientId) return;
    clinicRepository
      .getPatientDetail(selectedPatientId)
      .then((detail) => hydrateFromBundle(detail.program));
  }, [hydrateFromBundle, selectedPatientId]);

  const warnings = evaluatePlanWarnings(items);

  const updateItem = (localKey: string, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it) => (it.localKey === localKey ? { ...it, ...patch } : it)));
  };

  const moveWithinPhase = (localKey: string, delta: -1 | 1) => {
    setItems((prev) => {
      const target = prev.find((x) => x.localKey === localKey);
      if (!target) return prev;
      const lane = prev.filter((x) => x.phase === target.phase);
      const pos = lane.findIndex((x) => x.localKey === localKey);
      const nextPos = pos + delta;
      if (pos < 0 || nextPos < 0 || nextPos >= lane.length) return prev;
      const reordered = [...lane];
      const [moved] = reordered.splice(pos, 1);
      if (moved) reordered.splice(nextPos, 0, moved);
      const others = prev.filter((x) => x.phase !== target.phase);
      return sortPlanItemsByPhase([
        ...others,
        ...reordered.map((x, idx) => ({ ...x, order_index: idx })),
      ]);
    });
  };

  const moveToPhase = (localKey: string, nextPhase: SessionPhase) => {
    setItems((prev) => {
      const updated = prev.map((it) =>
        it.localKey === localKey ? { ...it, phase: nextPhase, order_index: 999 } : it,
      );
      return sortPlanItemsByPhase(updated).map((it, idx) => ({ ...it, order_index: idx }));
    });
  };

  const removeItem = (localKey: string) => {
    setItems((prev) => prev.filter((x) => x.localKey !== localKey));
  };

  const handleSave = async () => {
    if (!selectedPatientId) return;
    setSaving(true);
    setSavedMsg(null);
    const ordered = sortPlanItemsByPhase(items).map((it, idx) => ({
      exercise_id: it.exercise_id,
      phase: it.phase,
      order_index: idx,
      sets: it.sets,
      reps: it.reps,
      hold_sec: it.hold_sec,
      rest_sec: it.rest_sec,
      time_based_sec: it.time_based_sec,
      side_mode: it.side_mode,
      tempo_up: it.tempo_up,
      tempo_hold: it.tempo_hold,
      tempo_down: it.tempo_down,
      notes_ar: it.notes_ar,
      notes_en: it.notes_en,
      short_version: it.short_version,
    }));

    const saved = await clinicRepository.savePatientPlan({
      patient_id: selectedPatientId,
      name_ar: 'البرنامج العلاجي المنزلي',
      name_en: 'Home Rehab Program',
      phase: 1,
      sessions: [
        {
          name_ar: 'الجلسة اليومية',
          name_en: 'Daily Session',
          habit_cue_ar: 'بعد كوب الماء الصباحي',
          habit_cue_en: 'Right after morning water',
          days_of_week: [0, 1, 2, 3, 4, 5, 6],
          reminder_times: ['08:00'],
          target_minutes: Math.max(5, warnings.totalMinutes),
          items: ordered,
        },
      ],
    });
    hydrateFromBundle(saved);
    setSaving(false);
    setSavedMsg(isEn ? 'Phased plan saved.' : 'تم حفظ الخطة المرحلية.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>{isEn ? 'Phased Program Builder' : 'منشئ الخطط المرحلية'}</h1>
          <p className="text-[0.875rem] text-muted">
            {isEn
              ? 'Canonical phase sequence enforced: Wake-up -> Warm-up -> Main -> Cool-down'
              : 'ترتيب المراحل الإلزامي: الاستيقاظ ← الإحماء ← التمرين الأساسي ← التهدئة'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            aria-label={isEn ? 'Select patient' : 'اختر المريض'}
            className="rounded-md border border-border bg-surface px-3 py-2 text-[0.9rem]"
          >
            {patients.map((p) => (
              <option key={p.patient.id} value={p.patient.id}>
                {p.patient.name}
              </option>
            ))}
          </select>

          <select
            value=""
            onChange={(e) => {
              const found = templates.find((t) => t.program.id === e.target.value);
              if (found) hydrateFromBundle(found);
            }}
            aria-label={isEn ? 'Apply template' : 'تطبيق قالب'}
            className="rounded-md border border-border bg-surface px-3 py-2 text-[0.9rem]"
          >
            <option value="">{isEn ? 'Load template...' : 'تطبيق قالب...'}</option>
            {templates.map((t) => (
              <option key={t.program.id} value={t.program.id}>
                {isEn ? t.program.name_en : t.program.name_ar}
              </option>
            ))}
          </select>

          <Button variant="secondary" onClick={() => setCopyOpen(true)}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Copy from patient' : 'نسخ من مريض'}</span>
          </Button>

          {activeProgramId ? (
            <Button variant="secondary" onClick={() => setTemplateOpen(true)}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? 'Save template' : 'حفظ كقالب'}</span>
            </Button>
          ) : null}

          <Button
            variant="primary"
            disabled={saving}
            onClick={() => void handleSave()}
            data-testid="save-plan-btn"
          >
            {saving ? '...' : isEn ? 'Save Plan' : 'حفظ الخطة'}
          </Button>
        </div>
      </div>

      {savedMsg ? (
        <div
          data-testid="plan-saved-banner"
          className="rounded-md border border-primary/30 bg-primary-soft px-4 py-2 text-[0.9rem] font-medium text-primary"
        >
          {savedMsg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 text-[0.875rem]">
        <Badge variant="primary">
          {isEn ? 'Total Est.:' : 'المدة التقديرية:'} {warnings.totalMinutes} {isEn ? 'min' : 'د'}
        </Badge>
        {warnings.missingWarmUp ? (
          <Badge variant="warning" data-testid="warning-missing-warmup">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Missing warm-up phase' : 'تنبيه: مرحلة الإحماء فارغة'}</span>
          </Badge>
        ) : null}
        {warnings.exceeds25Minutes ? (
          <Badge variant="warning" data-testid="warning-exceeds-25m">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Session exceeds 25 min' : 'تنبيه: الجلسة تتجاوز 25 دقيقة'}</span>
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {SESSION_PHASES.map((phase) => {
          const phaseItems = items.filter((it) => it.phase === phase);
          return (
            <section
              key={phase}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedKey) {
                  moveToPhase(draggedKey, phase);
                  setDraggedKey(null);
                }
              }}
              data-testid={`builder-lane-${phase}`}
              className="rounded-xl border border-border bg-surface p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[1rem] font-bold">
                  {isEn ? PHASE_LABELS[phase].en : PHASE_LABELS[phase].ar}
                </h2>
                <Badge variant="neutral">
                  {warnings.minutesByPhase[phase]} {isEn ? 'min' : 'د'}
                </Badge>
              </div>

              {phaseItems.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-[0.85rem] text-muted">
                  {isEn ? 'Drop exercises here or add below' : 'اسحب تمريناً هنا أو أضف من القائمة'}
                </p>
              ) : (
                <div className="space-y-2">
                  {phaseItems.map((it, idx) => {
                    const isExpanded = expandedKey === it.localKey;
                    const secEst = estimateSessionItemSeconds(it);
                    return (
                      <div
                        key={it.localKey}
                        draggable
                        onDragStart={() => setDraggedKey(it.localKey)}
                        onDragEnd={() => setDraggedKey(null)}
                        className="rounded-lg border border-border bg-bg p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <GripVertical
                              className="h-4 w-4 shrink-0 text-muted cursor-grab"
                              aria-hidden="true"
                            />
                            <Badge variant="primary">{it.exercise.code}</Badge>
                            <span className="truncate font-semibold text-[0.9rem]">
                              {isEn ? it.exercise.name_en : it.exercise.name_ar}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveWithinPhase(it.localKey, -1)}
                              disabled={idx === 0}
                              aria-label="Move up"
                              className="p-1 text-muted hover:text-ink disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveWithinPhase(it.localKey, 1)}
                              disabled={idx === phaseItems.length - 1}
                              aria-label="Move down"
                              className="p-1 text-muted hover:text-ink disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedKey(isExpanded ? null : it.localKey)}
                              aria-label="Edit prescription"
                              className="p-1 text-primary"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(it.localKey)}
                              aria-label="Remove exercise"
                              className="p-1 text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-muted tabular-nums">
                          <span>
                            {it.time_based_sec
                              ? `${it.time_based_sec}s × ${it.sets}`
                              : `${it.sets} × ${it.reps} · hold ${it.hold_sec}s · rest ${it.rest_sec}s`}{' '}
                            · ~{Math.round(secEst)}s
                          </span>
                          <select
                            value={it.phase}
                            onChange={(e) =>
                              moveToPhase(it.localKey, e.target.value as SessionPhase)
                            }
                            aria-label="Change phase"
                            className="rounded border border-border bg-surface px-1.5 py-0.5 text-[0.75rem]"
                          >
                            {SESSION_PHASES.map((ph) => (
                              <option key={ph} value={ph}>
                                {isEn ? PHASE_LABELS[ph].en : PHASE_LABELS[ph].ar}
                              </option>
                            ))}
                          </select>
                        </div>

                        {isExpanded ? (
                          <div className="border-t border-border pt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[0.8rem]">
                            <label className="space-y-1">
                              <span>{isEn ? 'Sets' : 'المجموعات'}</span>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={it.sets}
                                onChange={(e) =>
                                  updateItem(it.localKey, { sets: Number(e.target.value) || 1 })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Reps' : 'التكرارات'}</span>
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={it.reps}
                                onChange={(e) =>
                                  updateItem(it.localKey, { reps: Number(e.target.value) || 1 })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Hold (s)' : 'الثبات (ث)'}</span>
                              <input
                                type="number"
                                min={0}
                                max={120}
                                value={it.hold_sec}
                                onChange={(e) =>
                                  updateItem(it.localKey, { hold_sec: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Rest (s)' : 'الراحة (ث)'}</span>
                              <input
                                type="number"
                                min={0}
                                max={300}
                                value={it.rest_sec}
                                onChange={(e) =>
                                  updateItem(it.localKey, { rest_sec: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Time-based (s)' : 'مؤقت ثابت (ث)'}</span>
                              <input
                                type="number"
                                min={0}
                                max={300}
                                value={it.time_based_sec ?? ''}
                                placeholder="Off"
                                onChange={(e) =>
                                  updateItem(it.localKey, {
                                    time_based_sec: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Side Mode' : 'الجانب'}</span>
                              <select
                                value={it.side_mode}
                                onChange={(e) =>
                                  updateItem(it.localKey, { side_mode: e.target.value as SideMode })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              >
                                <option value="none">None / symmetric</option>
                                <option value="both">Both sides</option>
                                <option value="alternate">Alternate</option>
                                <option value="left">Left only</option>
                                <option value="right">Right only</option>
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Tempo Up (s)' : 'صعود (ث)'}</span>
                              <input
                                type="number"
                                step="0.5"
                                min={1}
                                max={15}
                                value={it.tempo_up}
                                onChange={(e) =>
                                  updateItem(it.localKey, {
                                    tempo_up: Number(e.target.value) || 2.5,
                                  })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Tempo Hold (s)' : 'ثبات إيقاع (ث)'}</span>
                              <input
                                type="number"
                                step="0.5"
                                min={0}
                                max={60}
                                value={it.tempo_hold}
                                onChange={(e) =>
                                  updateItem(it.localKey, {
                                    tempo_hold: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>{isEn ? 'Tempo Down (s)' : 'نزول (ث)'}</span>
                              <input
                                type="number"
                                step="0.5"
                                min={1}
                                max={15}
                                value={it.tempo_down}
                                onChange={(e) =>
                                  updateItem(it.localKey, {
                                    tempo_down: Number(e.target.value) || 2.5,
                                  })
                                }
                                className="w-full rounded border border-border px-2 py-1"
                              />
                            </label>
                            <label className="col-span-2 sm:col-span-3 flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={it.short_version}
                                onChange={(e) =>
                                  updateItem(it.localKey, { short_version: e.target.checked })
                                }
                              />
                              <span>
                                {isEn ? 'Include in Short Version' : 'تضمين في النسخة المختصرة'}
                              </span>
                            </label>
                            <input
                              type="text"
                              value={it.notes_ar}
                              onChange={(e) =>
                                updateItem(it.localKey, { notes_ar: e.target.value })
                              }
                              placeholder="توجيه الطبيب بالعربية"
                              className="col-span-2 sm:col-span-3 rounded border border-border px-2 py-1"
                            />
                            <input
                              type="text"
                              dir="ltr"
                              value={it.notes_en}
                              onChange={(e) =>
                                updateItem(it.localKey, { notes_en: e.target.value })
                              }
                              placeholder="English doctor cue"
                              className="col-span-2 sm:col-span-3 rounded border border-border px-2 py-1"
                            />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}

              <select
                value=""
                onChange={(e) => {
                  const ex = exercises.find((x) => x.id === e.target.value);
                  if (!ex) return;
                  setItems((prev) =>
                    sortPlanItemsByPhase([
                      ...prev,
                      {
                        localKey: `${ex.id}-${Date.now()}`,
                        exercise_id: ex.id,
                        phase,
                        order_index: prev.length,
                        sets: ex.default_sets,
                        reps: ex.default_reps,
                        hold_sec: ex.default_hold_sec,
                        rest_sec: ex.default_rest_sec,
                        time_based_sec: ex.default_time_based_sec,
                        side_mode: ex.left_right ? 'both' : 'none',
                        tempo_up: ex.default_tempo_up,
                        tempo_hold: ex.default_tempo_hold,
                        tempo_down: ex.default_tempo_down,
                        notes_ar: '',
                        notes_en: '',
                        short_version: false,
                        exercise: ex,
                      },
                    ]),
                  );
                }}
                aria-label={`Add exercise to ${phase}`}
                className="w-full rounded-md border border-border bg-bg px-2.5 py-2 text-[0.875rem]"
              >
                <option value="">
                  {isEn
                    ? '+ Add reviewed exercise to this phase...'
                    : '+ أضف تمريناً مراجعاً لهذه المرحلة...'}
                </option>
                {exercises
                  .filter((ex) => ex.content_status === 'reviewed')
                  .map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.code} — {isEn ? ex.name_en : ex.name_ar}
                    </option>
                  ))}
              </select>
            </section>
          );
        })}
      </div>

      {/* Copy Plan From Another Patient Dialog */}
      <Dialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        title={isEn ? 'Copy Plan from Another Patient' : 'نسخ خطة من مريض آخر'}
      >
        <div className="space-y-4">
          <select
            value={copySourceId}
            onChange={(e) => setCopySourceId(e.target.value)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          >
            <option value="">{isEn ? 'Choose source patient...' : 'اختر المريض المصدر...'}</option>
            {patients
              .filter((p) => p.patient.id !== selectedPatientId)
              .map((p) => (
                <option key={p.patient.id} value={p.patient.id}>
                  {p.patient.name}
                </option>
              ))}
          </select>
          <Button
            variant="primary"
            fullWidth
            disabled={!copySourceId || !selectedPatientId}
            onClick={async () => {
              const copied = await clinicRepository.copyPlanFromPatient(
                copySourceId,
                selectedPatientId,
              );
              hydrateFromBundle(copied);
              setCopyOpen(false);
            }}
          >
            {isEn ? 'Copy & Activate Plan' : 'نسخ وتفعيل الخطة'}
          </Button>
        </div>
      </Dialog>

      {/* Save As Template Dialog */}
      <Dialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        title={isEn ? 'Save Program as Template' : 'حفظ البرنامج كقالب'}
      >
        <div className="space-y-3">
          <input
            type="text"
            value={templateNameAr}
            onChange={(e) => setTemplateNameAr(e.target.value)}
            placeholder="اسم القالب بالعربية"
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          />
          <input
            type="text"
            dir="ltr"
            value={templateNameEn}
            onChange={(e) => setTemplateNameEn(e.target.value)}
            placeholder="English template name"
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          />
          <Button
            variant="primary"
            fullWidth
            onClick={async () => {
              if (!activeProgramId) return;
              await clinicRepository.saveAsTemplate(
                activeProgramId,
                templateNameAr,
                templateNameEn,
              );
              setTemplates(await clinicRepository.listTemplates());
              setTemplateOpen(false);
            }}
          >
            {isEn ? 'Save Template' : 'حفظ القالب'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
