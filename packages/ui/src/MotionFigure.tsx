import { useEffect, useId, useMemo, useState } from 'react';
import {
  BODY_RADII,
  GROUND_Y,
  VIEWBOX_HEIGHT,
  VIEWBOX_WIDTH,
  computeBandSegment,
  resolveExerciseAnimationSpec,
  samplePoseAtTime,
  samplePoseForPhase,
  solveRig,
  type DirectionalArrow,
  type ExerciseAnimationSpec,
  type MotionPlaybackPhase,
  type Point2D,
  type PropType,
  type RigMuscleId,
  type SolvedJoints,
} from '@tamreenak/content';
import type { Exercise, Locale } from '@tamreenak/core';

export interface MotionFigureProps {
  spec?: ExerciseAnimationSpec;
  exercise?: Exercise;
  mode?: 'poster' | 'peak' | 'video';
  paused?: boolean;
  locale?: Locale;
  size?: 'sm' | 'md' | 'lg';
  videoUrl?: string | null;
  mirrored?: boolean;
  phase?: MotionPlaybackPhase;
  phaseProgress?: number;
  holdRemainingSec?: number | null;
  activeSide?: 'left' | 'right' | null;
  className?: string;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function PropLayer({ prop }: { prop: PropType }) {
  switch (prop) {
    case 'mat':
      return (
        <g aria-hidden="true">
          <line
            x1="24"
            y1={GROUND_Y + 4}
            x2="296"
            y2={GROUND_Y + 4}
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          <rect x="44" y={GROUND_Y - 1} width="232" height="6" rx="3" fill="var(--rig-prop)" />
        </g>
      );
    case 'bed':
      return (
        <g aria-hidden="true">
          {/* Mattress & bed frame */}
          <rect x="38" y={GROUND_Y - 2} width="244" height="16" rx="5" fill="var(--rig-prop)" />
          <line
            x1="44"
            y1={GROUND_Y + 14}
            x2="44"
            y2={GROUND_Y + 24}
            stroke="var(--rig-prop)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="276"
            y1={GROUND_Y + 14}
            x2="276"
            y2={GROUND_Y + 24}
            stroke="var(--rig-prop)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Subtle pillow under head on the left */}
          <rect
            x="48"
            y={GROUND_Y - 9}
            width="38"
            height="8"
            rx="4"
            fill="var(--surface-2)"
            stroke="var(--rig-prop)"
            strokeWidth="1.2"
          />
        </g>
      );
    case 'wall':
      return (
        <g aria-hidden="true">
          <line
            x1="24"
            y1={GROUND_Y + 2}
            x2="290"
            y2={GROUND_Y + 2}
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          <rect x="262" y="24" width="22" height={GROUND_Y - 22} rx="3" fill="var(--rig-prop)" />
        </g>
      );
    case 'chair':
      return (
        <g aria-hidden="true">
          <line
            x1="24"
            y1={GROUND_Y + 2}
            x2="296"
            y2={GROUND_Y + 2}
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          {/* Seat, backrest, legs */}
          <rect x="132" y={GROUND_Y - 38} width="56" height="6" rx="3" fill="var(--rig-prop)" />
          <rect x="132" y={GROUND_Y - 92} width="6" height="58" rx="3" fill="var(--rig-prop)" />
          <line
            x1="138"
            y1={GROUND_Y - 32}
            x2="138"
            y2={GROUND_Y + 2}
            stroke="var(--rig-prop)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="182"
            y1={GROUND_Y - 32}
            x2="182"
            y2={GROUND_Y + 2}
            stroke="var(--rig-prop)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      );
    case 'none':
    default:
      return (
        <line
          x1="32"
          y1={GROUND_Y + 2}
          x2="288"
          y2={GROUND_Y + 2}
          stroke="var(--border)"
          strokeWidth="1.5"
          aria-hidden="true"
        />
      );
  }
}

function MuscleOverlay({ joints, muscles }: { joints: SolvedJoints; muscles: RigMuscleId[] }) {
  if (muscles.length === 0) return null;
  const active = new Set<RigMuscleId>(muscles);

  const midPoint = (a: Point2D, b: Point2D): Point2D => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  const lowerBackPt = midPoint(joints.hipCenter, joints.midSpine);
  const absPt = { x: lowerBackPt.x, y: lowerBackPt.y - 3 };
  const upperBackPt = midPoint(joints.midSpine, joints.shoulderCenter);
  const hipFlexorPt = midPoint(joints.hipL, joints.kneeL);

  return (
    <g aria-hidden="true" opacity="0.58">
      {active.has('glutes') && (
        <circle cx={joints.hipCenter.x} cy={joints.hipCenter.y} r="9.5" fill="var(--rig-muscle)" />
      )}
      {active.has('lower_back') && (
        <line
          x1={joints.hipCenter.x}
          y1={joints.hipCenter.y}
          x2={joints.midSpine.x}
          y2={joints.midSpine.y}
          stroke="var(--rig-muscle)"
          strokeWidth="14"
          strokeLinecap="round"
        />
      )}
      {active.has('abs') && (
        <ellipse cx={absPt.x} cy={absPt.y} rx="8" ry="6" fill="var(--rig-muscle)" />
      )}
      {active.has('upper_back') && (
        <line
          x1={joints.midSpine.x}
          y1={joints.midSpine.y}
          x2={joints.shoulderCenter.x}
          y2={joints.shoulderCenter.y}
          stroke="var(--rig-muscle)"
          strokeWidth="13"
          strokeLinecap="round"
        />
      )}
      {active.has('chest') && (
        <circle cx={upperBackPt.x} cy={upperBackPt.y} r="8" fill="var(--rig-muscle)" />
      )}
      {active.has('shoulders') && (
        <>
          <circle cx={joints.shoulderL.x} cy={joints.shoulderL.y} r="7" fill="var(--rig-muscle)" />
          {joints.camera === 'front' && (
            <circle
              cx={joints.shoulderR.x}
              cy={joints.shoulderR.y}
              r="7"
              fill="var(--rig-muscle)"
            />
          )}
        </>
      )}
      {active.has('upper_traps') && (
        <line
          x1={joints.shoulderL.x}
          y1={joints.shoulderL.y}
          x2={joints.neckTop.x}
          y2={joints.neckTop.y}
          stroke="var(--rig-muscle)"
          strokeWidth="8"
          strokeLinecap="round"
        />
      )}
      {active.has('neck') && (
        <line
          x1={joints.shoulderCenter.x}
          y1={joints.shoulderCenter.y}
          x2={joints.neckTop.x}
          y2={joints.neckTop.y}
          stroke="var(--rig-muscle)"
          strokeWidth="8"
          strokeLinecap="round"
        />
      )}
      {active.has('hip_flexors') && (
        <circle cx={hipFlexorPt.x} cy={hipFlexorPt.y} r="7" fill="var(--rig-muscle)" />
      )}
      {active.has('outer_hip') && (
        <circle cx={joints.hipL.x} cy={joints.hipL.y} r="8" fill="var(--rig-muscle)" />
      )}
    </g>
  );
}

function GhostRig({ joints }: { joints: SolvedJoints }) {
  return (
    <g
      aria-hidden="true"
      opacity="0.24"
      fill="none"
      stroke="var(--rig-limb-back)"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="4 4"
    >
      <circle cx={joints.headCenter.x} cy={joints.headCenter.y} r="10.5" strokeWidth="2" />
      <path
        d={`M${joints.hipCenter.x},${joints.hipCenter.y} L${joints.midSpine.x},${joints.midSpine.y} L${joints.shoulderCenter.x},${joints.shoulderCenter.y}`}
        strokeWidth="12"
      />
      <path
        d={`M${joints.hipL.x},${joints.hipL.y} L${joints.kneeL.x},${joints.kneeL.y} L${joints.ankleL.x},${joints.ankleL.y} L${joints.footL.x},${joints.footL.y}`}
        strokeWidth="7"
      />
      <path
        d={`M${joints.shoulderL.x},${joints.shoulderL.y} L${joints.elbowL.x},${joints.elbowL.y} L${joints.wristL.x},${joints.wristL.y}`}
        strokeWidth="6"
      />
    </g>
  );
}

function AnatomicalRig({ joints }: { joints: SolvedJoints }) {
  const isTwistLeftFar = joints.spineTwist > 0.15;
  const backLimbColor = 'var(--rig-limb-back)';
  const frontLimbColor = isTwistLeftFar ? 'var(--rig-limb-back)' : 'var(--rig-body)';

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Back-side limbs (R) */}
      <g stroke={backLimbColor} fill="none">
        <path
          d={`M${joints.hipR.x},${joints.hipR.y} L${joints.kneeR.x},${joints.kneeR.y} L${joints.ankleR.x},${joints.ankleR.y}`}
          strokeWidth={BODY_RADII.limb * 2}
        />
        <line
          x1={joints.ankleR.x}
          y1={joints.ankleR.y}
          x2={joints.footR.x}
          y2={joints.footR.y}
          strokeWidth={BODY_RADII.ankle * 1.9}
        />
        <path
          d={`M${joints.shoulderR.x},${joints.shoulderR.y} L${joints.elbowR.x},${joints.elbowR.y} L${joints.wristR.x},${joints.wristR.y}`}
          strokeWidth={BODY_RADII.limb * 1.7}
        />
        <line
          x1={joints.wristR.x}
          y1={joints.wristR.y}
          x2={joints.handR.x}
          y2={joints.handR.y}
          strokeWidth={BODY_RADII.wrist * 1.8}
        />
      </g>

      {/* Neck & Head */}
      <line
        x1={joints.shoulderCenter.x}
        y1={joints.shoulderCenter.y}
        x2={joints.neckTop.x}
        y2={joints.neckTop.y}
        stroke="var(--rig-body)"
        strokeWidth="8"
      />
      <circle cx={joints.headCenter.x} cy={joints.headCenter.y} r="11" fill="var(--rig-body)" />

      {/* Torso (Pelvis -> Lumbar -> Upper Torso) */}
      {joints.camera === 'front' && (
        <line
          x1={joints.shoulderL.x}
          y1={joints.shoulderL.y}
          x2={joints.shoulderR.x}
          y2={joints.shoulderR.y}
          stroke="var(--rig-body)"
          strokeWidth="12"
        />
      )}
      <path
        d={`M${joints.hipCenter.x},${joints.hipCenter.y} L${joints.midSpine.x},${joints.midSpine.y} L${joints.shoulderCenter.x},${joints.shoulderCenter.y}`}
        fill="none"
        stroke="var(--rig-body)"
        strokeWidth={BODY_RADII.torso * 2}
      />

      {/* Front-side limbs (L) */}
      <g stroke={frontLimbColor} fill="none">
        <path
          d={`M${joints.hipL.x},${joints.hipL.y} L${joints.kneeL.x},${joints.kneeL.y} L${joints.ankleL.x},${joints.ankleL.y}`}
          strokeWidth={BODY_RADII.limb * 2.05}
        />
        <line
          x1={joints.ankleL.x}
          y1={joints.ankleL.y}
          x2={joints.footL.x}
          y2={joints.footL.y}
          strokeWidth={BODY_RADII.ankle * 2}
        />
        <path
          d={`M${joints.shoulderL.x},${joints.shoulderL.y} L${joints.elbowL.x},${joints.elbowL.y} L${joints.wristL.x},${joints.wristL.y}`}
          strokeWidth={BODY_RADII.limb * 1.75}
        />
        <line
          x1={joints.wristL.x}
          y1={joints.wristL.y}
          x2={joints.handL.x}
          y2={joints.handL.y}
          strokeWidth={BODY_RADII.wrist * 1.85}
        />
      </g>

      {/* Subtle anatomical joint markers */}
      <g fill="var(--rig-joint)">
        <circle cx={joints.shoulderL.x} cy={joints.shoulderL.y} r="2.6" />
        <circle cx={joints.hipL.x} cy={joints.hipL.y} r="2.8" />
        <circle cx={joints.kneeL.x} cy={joints.kneeL.y} r="2.5" />
        <circle cx={joints.elbowL.x} cy={joints.elbowL.y} r="2.2" />
        {joints.camera === 'front' && (
          <>
            <circle cx={joints.shoulderR.x} cy={joints.shoulderR.y} r="2.6" />
            <circle cx={joints.hipR.x} cy={joints.hipR.y} r="2.8" />
            <circle cx={joints.kneeR.x} cy={joints.kneeR.y} r="2.5" />
            <circle cx={joints.elbowR.x} cy={joints.elbowR.y} r="2.2" />
          </>
        )}
      </g>
    </g>
  );
}

function ArrowOverlay({ arrow, markerId }: { arrow: DirectionalArrow; markerId: string }) {
  const cx = (arrow.x1 + arrow.x2) / 2;
  const cy = Math.min(arrow.y1, arrow.y2) - 14;
  const d = arrow.curved
    ? `M${arrow.x1},${arrow.y1} Q${cx},${cy} ${arrow.x2},${arrow.y2}`
    : `M${arrow.x1},${arrow.y1} L${arrow.x2},${arrow.y2}`;

  return (
    <path
      d={d}
      fill="none"
      stroke="var(--primary)"
      strokeWidth="2.4"
      strokeLinecap="round"
      markerEnd={`url(#${markerId})`}
      opacity="0.85"
      aria-hidden="true"
    />
  );
}

function HoldRing({ seconds }: { seconds: number }) {
  const displaySec = Math.max(1, Math.ceil(seconds));
  const r = 16;
  const cx = 286;
  const cy = 34;

  return (
    <g aria-hidden="true">
      <circle cx={cx} cy={cy} r={r} fill="var(--bg)" stroke="var(--border)" strokeWidth="2.5" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeDasharray="100"
        strokeDashoffset="20"
        strokeLinecap="round"
      />
      <text
        x={cx}
        y={cy + 5}
        textAnchor="middle"
        fill="var(--ink)"
        fontSize="14"
        fontWeight="700"
        className="tabular-nums"
      >
        {displaySec}
      </text>
    </g>
  );
}

export function MotionFigure({
  spec: specProp,
  exercise,
  mode,
  paused = false,
  size = 'md',
  videoUrl,
  mirrored = false,
  phase,
  phaseProgress = 0,
  holdRemainingSec = null,
  activeSide = null,
  className = '',
}: MotionFigureProps) {
  const markerId = useId();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [videoFailed, setVideoFailed] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [reducedShowPeak, setReducedShowPeak] = useState(false);

  const spec = useMemo(() => {
    if (specProp) return specProp;
    if (exercise) return resolveExerciseAnimationSpec(exercise);
    throw new Error('MotionFigure requires either spec or exercise prop');
  }, [exercise, specProp]);

  const effectivePhase: MotionPlaybackPhase | undefined =
    phase ?? (mode === 'poster' ? 'idle' : mode === 'peak' ? 'hold' : undefined);
  const effectivePaused = paused || mode === 'poster' || mode === 'peak';
  const sizeClass =
    size === 'sm'
      ? 'h-full w-full'
      : size === 'lg'
        ? 'w-full max-w-[320px]'
        : 'w-full max-w-[240px]';

  const isControlled = effectivePhase !== undefined;
  const showVideo = Boolean(
    videoUrl && videoUrl.trim().length > 0 && !videoFailed && mode !== 'poster',
  );

  useEffect(() => {
    setVideoFailed(false);
  }, [videoUrl]);

  useEffect(() => {
    if (showVideo || isControlled || effectivePaused || prefersReducedMotion) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      setElapsedMs(now - startTime);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [showVideo, isControlled, effectivePaused, prefersReducedMotion, spec]);

  const startPose = spec.keyframes[0]?.pose;

  const activePose = useMemo(() => {
    if (isControlled && effectivePhase) {
      return samplePoseForPhase(spec, effectivePhase, phaseProgress);
    }
    if (effectivePaused) {
      return samplePoseForPhase(spec, 'idle', 0);
    }
    if (prefersReducedMotion) {
      return samplePoseForPhase(spec, reducedShowPeak ? 'hold' : 'idle', 0);
    }
    return samplePoseAtTime(spec, elapsedMs);
  }, [
    isControlled,
    effectivePhase,
    effectivePaused,
    phaseProgress,
    prefersReducedMotion,
    reducedShowPeak,
    spec,
    elapsedMs,
  ]);

  const ghostJoints = useMemo(() => {
    if (!startPose) return null;
    return solveRig(startPose, spec, startPose);
  }, [startPose, spec]);

  const solvedJoints = useMemo(
    () => solveRig(activePose, spec, startPose),
    [activePose, spec, startPose],
  );

  const bandSegment = useMemo(() => {
    if (!spec.bandAttachment) return null;
    return computeBandSegment(solvedJoints, spec.bandAttachment);
  }, [solvedJoints, spec.bandAttachment]);

  if (showVideo && videoUrl) {
    return (
      <div
        className={[
          'relative overflow-hidden rounded-lg border border-border bg-surface',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <video
          src={videoUrl}
          playsInline
          loop
          muted
          autoPlay={!prefersReducedMotion}
          controls={prefersReducedMotion}
          onError={() => setVideoFailed(true)}
          className={['h-full w-full object-contain', mirrored ? '-scale-x-100' : '']
            .filter(Boolean)
            .join(' ')}
        />
      </div>
    );
  }

  const labelParts = [`Exercise ${spec.id}`];
  if (activeSide) {
    labelParts.push(`${activeSide} side`);
  }

  return (
    <div
      className={[
        'relative flex flex-col items-center justify-center rounded-lg border border-border bg-surface',
        sizeClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <svg
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        role="img"
        aria-label={labelParts.join(' — ')}
        className="h-full w-full select-none"
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--primary)" />
          </marker>
        </defs>

        <PropLayer prop={spec.prop} />

        <g transform={mirrored ? `translate(${VIEWBOX_WIDTH}, 0) scale(-1, 1)` : undefined}>
          {ghostJoints && <GhostRig joints={ghostJoints} />}
          <AnatomicalRig joints={solvedJoints} />
          <MuscleOverlay joints={solvedJoints} muscles={spec.muscles} />
          {bandSegment && (
            <g aria-hidden="true">
              {bandSegment.isTense && (
                <line
                  x1={bandSegment.x1}
                  y1={bandSegment.y1}
                  x2={bandSegment.x2}
                  y2={bandSegment.y2}
                  stroke="var(--rig-band-tense)"
                  strokeWidth={bandSegment.strokeWidth + 3}
                  strokeLinecap="round"
                  opacity="0.28"
                />
              )}
              <line
                x1={bandSegment.x1}
                y1={bandSegment.y1}
                x2={bandSegment.x2}
                y2={bandSegment.y2}
                stroke={bandSegment.isTense ? 'var(--rig-band-tense)' : 'var(--rig-band)'}
                strokeWidth={bandSegment.strokeWidth}
                strokeLinecap="round"
              />
            </g>
          )}
          {spec.arrow && <ArrowOverlay arrow={spec.arrow} markerId={markerId} />}
        </g>

        {typeof holdRemainingSec === 'number' && holdRemainingSec > 0 && (
          <HoldRing seconds={holdRemainingSec} />
        )}
      </svg>

      {prefersReducedMotion && !isControlled && (
        <button
          type="button"
          onClick={() => setReducedShowPeak((prev) => !prev)}
          className="mb-2 min-h-[48px] min-w-[48px] rounded-md border border-border bg-bg px-3 py-1.5 text-[0.875rem] font-medium text-ink hover:bg-surface-2 ui-transition"
        >
          {reducedShowPeak ? 'Peak frame — tap for Start' : 'Start frame — tap for Peak'}
        </button>
      )}
    </div>
  );
}
