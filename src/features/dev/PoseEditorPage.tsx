import { Copy, Download, Pause, Play, Plus, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Slider } from '@/components/ui/Slider';
import { MotionFigure } from '@/features/motion-figure/MotionFigure';
import { MuscleDiagram } from '@/features/motion-figure/MuscleDiagram';
import {
  G5_GLUTE_BRIDGE_SPEC,
  HERO_POSES,
  resolveExerciseAnimationSpec,
} from '@/features/motion-figure/poses';
import {
  VIEWBOX_HEIGHT,
  VIEWBOX_WIDTH,
  getCycleDurationMs,
  samplePoseAtTime,
  solveRig,
  validateAnimationSpecSize,
  type Point2D,
} from '@/features/motion-figure/rigSolver';
import {
  MAX_ANIMATION_JSON_BYTES,
  type CameraView,
  type EasingKind,
  type ExerciseAnimationSpec,
  type KeyframeSpec,
  type MuscleId,
  type PropType,
  type RigAnchor,
  type RigPose,
} from '@/features/motion-figure/types';
import { getRepository } from '@/repositories';
import type { Exercise } from '@/types/domain';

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

const KEYFRAME_NAMES: KeyframeSpec['name'][] = ['start', 'mid', 'peak', 'hold', 'return'];
const EASINGS: EasingKind[] = ['easeInOut', 'easeOut', 'linear'];
const CAMERAS: CameraView[] = ['side', 'front'];
const PROPS: PropType[] = ['none', 'mat', 'bed', 'wall', 'chair'];
const ANCHORS: RigAnchor[] = ['hips', 'feet', 'hands_and_knees', 'pelvis_side'];

interface JointSliderConfig {
  key: keyof RigPose;
  label: string;
  min: number;
  max: number;
  step: number;
}

const JOINT_SLIDERS: JointSliderConfig[] = [
  { key: 'rootX', label: 'Root X', min: 40, max: 280, step: 1 },
  { key: 'rootY', label: 'Root Y', min: 40, max: 195, step: 1 },
  { key: 'pelvisTilt', label: 'Pelvis Tilt', min: -180, max: 180, step: 1 },
  { key: 'torsoBend', label: 'Torso Bend', min: -90, max: 90, step: 1 },
  { key: 'neckAngle', label: 'Neck Angle', min: -60, max: 60, step: 1 },
  { key: 'headTilt', label: 'Head Tilt', min: -60, max: 60, step: 1 },
  { key: 'shoulderL', label: 'Shoulder L', min: -180, max: 180, step: 1 },
  { key: 'elbowL', label: 'Elbow L', min: -150, max: 150, step: 1 },
  { key: 'shoulderR', label: 'Shoulder R', min: -180, max: 180, step: 1 },
  { key: 'elbowR', label: 'Elbow R', min: -150, max: 150, step: 1 },
  { key: 'hipL', label: 'Hip L', min: -160, max: 160, step: 1 },
  { key: 'kneeL', label: 'Knee L', min: -150, max: 150, step: 1 },
  { key: 'ankleL', label: 'Ankle L', min: -90, max: 90, step: 1 },
  { key: 'hipR', label: 'Hip R', min: -160, max: 160, step: 1 },
  { key: 'kneeR', label: 'Knee R', min: -150, max: 150, step: 1 },
  { key: 'ankleR', label: 'Ankle R', min: -90, max: 90, step: 1 },
  { key: 'spineTwist', label: 'Spine Twist (-1..1)', min: -1, max: 1, step: 0.05 },
];

type DragHandleId =
  'hipCenter' | 'shoulderCenter' | 'headCenter' | 'wristL' | 'wristR' | 'kneeL' | 'ankleL';

function computeAngleFromUp(from: Point2D, to: Point2D): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

function normalizeDeg(deg: number): number {
  let d = ((deg + 180) % 360) - 180;
  if (d < -180) d += 360;
  return Math.round(d);
}

export function PoseEditorPage() {
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get('code') ?? 'G5';

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [spec, setSpec] = useState<ExerciseAnimationSpec>(() => {
    return HERO_POSES[initialCode] ?? G5_GLUTE_BRIDGE_SPEC;
  });
  const [activeKeyframeIndex, setActiveKeyframeIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [scrubMs, setScrubMs] = useState(0);
  const [mirrored, setMirrored] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [draggingHandle, setDraggingHandle] = useState<DragHandleId | null>(null);
  const svgOverlayRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    let active = true;
    void getRepository()
      .then((repo) => repo.listExercises(true))
      .then((list) => {
        if (!active) return;
        setExercises(list);
        const match = list.find((item) => item.code === initialCode);
        if (match) {
          setSpec(resolveExerciseAnimationSpec(match));
          setActiveKeyframeIndex(0);
        }
      })
      .catch(() => {
        // Fallback already initialized with HERO_POSES
      });
    return () => {
      active = false;
    };
  }, [initialCode]);

  const totalCycleMs = useMemo(() => getCycleDurationMs(spec), [spec]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const startPerf = performance.now() - scrubMs;
    const tick = (now: number) => {
      const next = (now - startPerf) % totalCycleMs;
      setScrubMs(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalCycleMs, scrubMs]);

  const activeKeyframe = spec.keyframes[activeKeyframeIndex] ?? spec.keyframes[0];
  const sizeReport = useMemo(() => validateAnimationSpecSize(spec), [spec]);
  const sizePct = Math.min(100, Math.round((sizeReport.bytes / MAX_ANIMATION_JSON_BYTES) * 100));

  const previewSpec = useMemo<ExerciseAnimationSpec>(() => {
    if (isPlaying) return spec;
    const pose = activeKeyframe?.pose ?? spec.keyframes[0]?.pose;
    if (!pose) return spec;
    // When paused & timeline scrubbed > 0, sample interpolated pose; at 0 show active keyframe directly
    const effectivePose = scrubMs > 0 ? samplePoseAtTime(spec, scrubMs) : pose;
    return {
      ...spec,
      keyframes: [{ name: 'start', durationMs: 0, easing: 'linear', pose: effectivePose }],
    };
  }, [isPlaying, spec, activeKeyframe, scrubMs]);

  const solvedPreviewJoints = useMemo(() => {
    const pose = previewSpec.keyframes[0]?.pose ?? activeKeyframe?.pose;
    if (!pose) return null;
    const refPose = spec.keyframes[0]?.pose;
    return solveRig(pose, spec, refPose);
  }, [previewSpec, activeKeyframe, spec]);

  const updateActivePose = useCallback(
    (patch: Partial<RigPose>) => {
      setSpec((prev) => ({
        ...prev,
        keyframes: prev.keyframes.map((kf, idx) =>
          idx === activeKeyframeIndex ? { ...kf, pose: { ...kf.pose, ...patch } } : kf,
        ),
      }));
    },
    [activeKeyframeIndex],
  );

  const handleLoadPreset = (code: string) => {
    setIsPlaying(false);
    setScrubMs(0);
    setActiveKeyframeIndex(0);
    const ex = exercises.find((item) => item.code === code);
    if (ex) {
      setSpec(resolveExerciseAnimationSpec(ex));
      return;
    }
    const hero = HERO_POSES[code];
    if (hero) {
      setSpec(hero);
    }
  };

  const handleAddKeyframe = () => {
    if (!activeKeyframe) return;
    const nextKf: KeyframeSpec = {
      name: 'mid',
      durationMs: 1500,
      easing: 'easeInOut',
      pose: { ...activeKeyframe.pose },
    };
    setSpec((prev) => {
      const copy = [...prev.keyframes];
      copy.splice(activeKeyframeIndex + 1, 0, nextKf);
      return { ...prev, keyframes: copy };
    });
    setActiveKeyframeIndex((idx) => idx + 1);
  };

  const handleDeleteKeyframe = () => {
    if (spec.keyframes.length <= 1) return;
    setSpec((prev) => ({
      ...prev,
      keyframes: prev.keyframes.filter((_, idx) => idx !== activeKeyframeIndex),
    }));
    setActiveKeyframeIndex((idx) => Math.max(0, idx - 1));
  };

  const handleToggleMuscle = (muscle: MuscleId) => {
    setSpec((prev) => {
      const exists = prev.muscles.includes(muscle);
      return {
        ...prev,
        muscles: exists ? prev.muscles.filter((m) => m !== muscle) : [...prev.muscles, muscle],
      };
    });
  };

  const handleCopyJson = async () => {
    const formatted = JSON.stringify(spec, null, 2);
    setJsonText(formatted);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(JSON.stringify(spec));
        setCopyFeedback(true);
        window.setTimeout(() => setCopyFeedback(false), 1800);
      } catch {
        // Textarea fallback remains populated
      }
    }
  };

  const handleExportDownload = () => {
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${spec.id || 'pose'}.animation.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = () => {
    setImportError(null);
    try {
      const parsed: unknown = JSON.parse(jsonText);
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('keyframes' in parsed) ||
        !Array.isArray((parsed as ExerciseAnimationSpec).keyframes) ||
        (parsed as ExerciseAnimationSpec).keyframes.length === 0
      ) {
        setImportError('Invalid ExerciseAnimationSpec JSON: missing non-empty keyframes array.');
        return;
      }
      setSpec(parsed as ExerciseAnimationSpec);
      setActiveKeyframeIndex(0);
      setScrubMs(0);
      setIsPlaying(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse JSON');
    }
  };

  const handlePointerMoveOnSvg = (clientX: number, clientY: number) => {
    if (!draggingHandle || !svgOverlayRef.current || !activeKeyframe || !solvedPreviewJoints) {
      return;
    }
    const rect = svgOverlayRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    let svgX = ((clientX - rect.left) / rect.width) * VIEWBOX_WIDTH;
    const svgY = ((clientY - rect.top) / rect.height) * VIEWBOX_HEIGHT;
    if (mirrored) {
      svgX = VIEWBOX_WIDTH - svgX;
    }

    const pt: Point2D = { x: svgX, y: svgY };
    const pose = activeKeyframe.pose;

    switch (draggingHandle) {
      case 'hipCenter':
        updateActivePose({
          rootX: Math.round(Math.max(40, Math.min(280, pt.x))),
          rootY: Math.round(Math.max(40, Math.min(195, pt.y))),
        });
        break;
      case 'shoulderCenter': {
        const tilt = normalizeDeg(computeAngleFromUp(solvedPreviewJoints.hipCenter, pt));
        updateActivePose({ pelvisTilt: tilt });
        break;
      }
      case 'headCenter': {
        const worldHead = computeAngleFromUp(solvedPreviewJoints.neckTop, pt);
        const baseNeck = pose.pelvisTilt + pose.torsoBend + pose.neckAngle;
        updateActivePose({ headTilt: normalizeDeg(worldHead - baseNeck) });
        break;
      }
      case 'wristL': {
        const worldArm = computeAngleFromUp(solvedPreviewJoints.shoulderL, pt);
        const upperTorso = pose.pelvisTilt + pose.torsoBend;
        updateActivePose({ shoulderL: normalizeDeg(worldArm - (upperTorso + 180)) });
        break;
      }
      case 'wristR': {
        const worldArm = computeAngleFromUp(solvedPreviewJoints.shoulderR, pt);
        const upperTorso = pose.pelvisTilt + pose.torsoBend;
        const delta =
          spec.camera === 'front'
            ? -(worldArm - (upperTorso + 180))
            : worldArm - (upperTorso + 180);
        updateActivePose({ shoulderR: normalizeDeg(delta) });
        break;
      }
      case 'kneeL': {
        const worldThigh = computeAngleFromUp(solvedPreviewJoints.hipL, pt);
        updateActivePose({ hipL: normalizeDeg(worldThigh - (pose.pelvisTilt + 180)) });
        break;
      }
      case 'ankleL': {
        const worldShin = computeAngleFromUp(solvedPreviewJoints.kneeL, pt);
        const thighAngle = pose.pelvisTilt + 180 + pose.hipL;
        updateActivePose({ kneeL: normalizeDeg(worldShin - thighAngle) });
        break;
      }
    }
  };

  const presetOptions = useMemo(() => {
    if (exercises.length > 0) {
      return exercises.map((ex) => ({ code: ex.code, label: `${ex.code} — ${ex.name_en}` }));
    }
    return Object.keys(HERO_POSES).map((code) => ({ code, label: code }));
  }, [exercises]);

  return (
    <div dir="ltr" className="min-h-screen bg-bg text-ink p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1>Pose Editor (Dev)</h1>
            <p className="text-[0.9rem] text-muted">
              Author & verify MotionFigure JSON rigs (&lt; 5 KB) with drag handles and timeline
              scrubbing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={sizeReport.valid ? 'success' : 'danger'} className="tabular-nums">
              {sizeReport.bytes} / {sizeReport.maxBytes} B ({sizePct}%)
            </Badge>
            <Link to="/dev/contact-sheet">
              <Button variant="outline" size="sm">
                Contact Sheet
              </Button>
            </Link>
            <Link to="/">
              <Button variant="ghost" size="sm">
                App Home
              </Button>
            </Link>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: Stage, Interactive Handles, Timeline, MuscleDiagram */}
          <section className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="pose-preset" className="text-[0.9rem] font-semibold">
                Preset:
              </label>
              <select
                id="pose-preset"
                value={spec.id}
                onChange={(e) => handleLoadPreset(e.target.value)}
                className="min-h-[48px] rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
              >
                {presetOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <Button
                variant={mirrored ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setMirrored((m) => !m)}
              >
                {mirrored ? 'Mirrored: ON' : 'Mirrored: OFF'}
              </Button>

              <Badge variant={spec.status === 'reviewed' ? 'success' : 'warning'}>
                {spec.status}
              </Badge>
            </div>

            {/* Preview Canvas + Drag Handles Overlay */}
            <div className="relative rounded-lg border border-border bg-surface p-2">
              <MotionFigure
                spec={isPlaying ? spec : previewSpec}
                phase={isPlaying ? undefined : 'idle'}
                mirrored={mirrored}
                className="aspect-[320/220] w-full"
              />

              {!isPlaying && solvedPreviewJoints && (
                <svg
                  ref={svgOverlayRef}
                  viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
                  className="pointer-events-auto absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] touch-none"
                  onPointerMove={(e) => {
                    if (draggingHandle) {
                      handlePointerMoveOnSvg(e.clientX, e.clientY);
                    }
                  }}
                  onPointerUp={() => setDraggingHandle(null)}
                  onPointerLeave={() => setDraggingHandle(null)}
                >
                  {(
                    [
                      ['hipCenter', solvedPreviewJoints.hipCenter, 'var(--accent)'],
                      ['shoulderCenter', solvedPreviewJoints.shoulderCenter, 'var(--primary)'],
                      ['headCenter', solvedPreviewJoints.headCenter, 'var(--primary)'],
                      ['wristL', solvedPreviewJoints.wristL, 'var(--success)'],
                      ['wristR', solvedPreviewJoints.wristR, 'var(--warning)'],
                      ['kneeL', solvedPreviewJoints.kneeL, 'var(--success)'],
                      ['ankleL', solvedPreviewJoints.ankleL, 'var(--accent)'],
                    ] as Array<[DragHandleId, Point2D, string]>
                  ).map(([id, pt, color]) => {
                    const cx = mirrored ? VIEWBOX_WIDTH - pt.x : pt.x;
                    return (
                      <circle
                        key={id}
                        cx={cx}
                        cy={pt.y}
                        r="6"
                        fill={color}
                        fillOpacity="0.45"
                        stroke="var(--bg)"
                        strokeWidth="1.5"
                        className="cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setScrubMs(0);
                          setDraggingHandle(id);
                        }}
                      >
                        <title>{`Drag ${id}`}</title>
                      </circle>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Timeline & Playback Controls */}
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? 'Pause' : 'Play Loop'}</span>
                </Button>
                <span className="text-[0.875rem] text-muted tabular-nums">
                  {Math.round(scrubMs)} ms / {totalCycleMs} ms
                </span>
              </div>

              <Slider
                value={Math.round(scrubMs)}
                min={0}
                max={totalCycleMs}
                step={20}
                ariaLabel="Animation timeline scrubber"
                onValueChange={(val) => {
                  setIsPlaying(false);
                  setScrubMs(val);
                }}
              />
            </div>

            {/* Target Muscles & Diagram */}
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <h2 className="text-[1.05rem] font-semibold">Active Muscles</h2>
              <div className="flex flex-wrap gap-1.5">
                {ALL_MUSCLES.map((m) => {
                  const selected = spec.muscles.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleToggleMuscle(m)}
                      className={[
                        'min-h-[48px] rounded-md border px-3 py-1.5 text-[0.875rem] font-medium ui-transition',
                        selected
                          ? 'border-accent bg-accent-soft text-accent-text'
                          : 'border-border bg-bg text-muted hover:text-ink',
                      ].join(' ')}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-center pt-2">
                <MuscleDiagram muscles={spec.muscles} />
              </div>
            </div>
          </section>

          {/* Right column: Keyframe editor, Metadata, Joint Sliders, JSON Import/Export */}
          <section className="space-y-4 lg:col-span-6">
            {/* Spec Metadata */}
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-4">
              <label className="space-y-1 text-[0.875rem]">
                <span className="font-medium text-muted">Camera</span>
                <select
                  value={spec.camera}
                  onChange={(e) => setSpec((p) => ({ ...p, camera: e.target.value as CameraView }))}
                  className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                >
                  {CAMERAS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[0.875rem]">
                <span className="font-medium text-muted">Prop</span>
                <select
                  value={spec.prop}
                  onChange={(e) => setSpec((p) => ({ ...p, prop: e.target.value as PropType }))}
                  className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                >
                  {PROPS.map((prop) => (
                    <option key={prop} value={prop}>
                      {prop}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[0.875rem]">
                <span className="font-medium text-muted">Anchor</span>
                <select
                  value={spec.anchor}
                  onChange={(e) => setSpec((p) => ({ ...p, anchor: e.target.value as RigAnchor }))}
                  className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                >
                  {ANCHORS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[0.875rem]">
                <span className="font-medium text-muted">Status</span>
                <select
                  value={spec.status}
                  onChange={(e) =>
                    setSpec((p) => ({ ...p, status: e.target.value as 'draft' | 'reviewed' }))
                  }
                  className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                >
                  <option value="draft">draft</option>
                  <option value="reviewed">reviewed</option>
                </select>
              </label>
            </div>

            {/* Keyframe Selector */}
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[1.05rem] font-semibold">Keyframes</h2>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleAddKeyframe}>
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={spec.keyframes.length <= 1}
                    onClick={handleDeleteKeyframe}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {spec.keyframes.map((kf, idx) => (
                  <button
                    key={`${kf.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setScrubMs(0);
                      setActiveKeyframeIndex(idx);
                    }}
                    className={[
                      'min-h-[48px] rounded-md border px-3 py-1.5 text-[0.875rem] font-semibold ui-transition',
                      idx === activeKeyframeIndex
                        ? 'border-primary bg-primary-soft text-primary'
                        : 'border-border bg-bg text-ink hover:bg-surface-2',
                    ].join(' ')}
                  >
                    {idx + 1}. {kf.name}
                  </button>
                ))}
              </div>

              {activeKeyframe && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="space-y-1 text-[0.875rem]">
                    <span className="text-muted">Name</span>
                    <select
                      value={activeKeyframe.name}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          keyframes: p.keyframes.map((kf, idx) =>
                            idx === activeKeyframeIndex
                              ? { ...kf, name: e.target.value as KeyframeSpec['name'] }
                              : kf,
                          ),
                        }))
                      }
                      className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                    >
                      {KEYFRAME_NAMES.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[0.875rem]">
                    <span className="text-muted">Easing</span>
                    <select
                      value={activeKeyframe.easing}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          keyframes: p.keyframes.map((kf, idx) =>
                            idx === activeKeyframeIndex
                              ? { ...kf, easing: e.target.value as EasingKind }
                              : kf,
                          ),
                        }))
                      }
                      className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink"
                    >
                      {EASINGS.map((ease) => (
                        <option key={ease} value={ease}>
                          {ease}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[0.875rem]">
                    <span className="text-muted">Duration (ms)</span>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={activeKeyframe.durationMs}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          keyframes: p.keyframes.map((kf, idx) =>
                            idx === activeKeyframeIndex
                              ? { ...kf, durationMs: Math.max(0, Number(e.target.value) || 0) }
                              : kf,
                          ),
                        }))
                      }
                      className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink tabular-nums"
                    />
                  </label>

                  <label className="space-y-1 text-[0.875rem]">
                    <span className="text-muted">Hold (ms)</span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={activeKeyframe.holdMs ?? 0}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          keyframes: p.keyframes.map((kf, idx) =>
                            idx === activeKeyframeIndex
                              ? { ...kf, holdMs: Math.max(0, Number(e.target.value) || 0) }
                              : kf,
                          ),
                        }))
                      }
                      className="min-h-[48px] w-full rounded-md border border-border bg-bg px-2 text-ink tabular-nums"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Joint Angle Sliders */}
            {activeKeyframe && (
              <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                <h2 className="text-[1.05rem] font-semibold">Joint Angles &amp; Root</h2>
                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  {JOINT_SLIDERS.map((cfg) => {
                    const val = activeKeyframe.pose[cfg.key] ?? 0;
                    return (
                      <div key={cfg.key} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[0.875rem]">
                          <span className="text-muted">{cfg.label}</span>
                          <span className="font-semibold tabular-nums">{val}</span>
                        </div>
                        <Slider
                          value={val}
                          min={cfg.min}
                          max={cfg.max}
                          step={cfg.step}
                          ariaLabel={cfg.label}
                          onValueChange={(nextVal) => {
                            setIsPlaying(false);
                            setScrubMs(0);
                            updateActivePose({ [cfg.key]: nextVal });
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* JSON Copy / Export / Import */}
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[1.05rem] font-semibold">JSON Import / Export</h2>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={() => void handleCopyJson()}>
                    <Copy className="h-4 w-4" />
                    <span>{copyFeedback ? 'Copied!' : 'Copy JSON'}</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportDownload}>
                    <Download className="h-4 w-4" />
                    <span>Export .json</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleImportJson}>
                    <Upload className="h-4 w-4" />
                    <span>Import JSON</span>
                  </Button>
                </div>
              </div>

              <textarea
                rows={6}
                aria-label="Animation JSON payload"
                placeholder="Paste ExerciseAnimationSpec JSON here and click Import JSON..."
                value={jsonText || JSON.stringify(spec, null, 2)}
                onChange={(e) => setJsonText(e.target.value)}
                className="w-full rounded-md border border-border bg-bg p-3 font-mono text-[0.85rem] text-ink"
              />
              {importError && <p className="text-[0.875rem] text-danger">{importError}</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
