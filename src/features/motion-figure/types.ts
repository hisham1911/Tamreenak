export type { MuscleId } from '@/types/domain';
import type { MuscleId } from '@/types/domain';

export type CameraView = 'side' | 'front';
export type PropType = 'none' | 'mat' | 'bed' | 'wall' | 'chair';
export type RigAnchor = 'hips' | 'feet' | 'hands_and_knees' | 'pelvis_side';
export type EasingKind = 'easeInOut' | 'easeOut' | 'linear';

/**
 * 11-segment planar rig joint angles (degrees) + root offset/rotation.
 * Coordinates operate in a normalized 320x220 SVG viewBox.
 */
export interface RigPose {
  rootX: number;
  rootY: number;
  pelvisTilt: number; // -180..180 deg (0 = upright standing, -90 = supine, 90 = prone/quadruped)
  torsoBend: number; // spinal flexion/extension relative to pelvis
  neckAngle: number;
  headTilt: number;
  shoulderL: number;
  elbowL: number;
  shoulderR: number;
  elbowR: number;
  hipL: number;
  kneeL: number;
  ankleL: number;
  hipR: number;
  kneeR: number;
  ankleR: number;
  /** Optional twist indicator (-1..1) for M1 Lumbar Rotation & S4 Thoracic Rotation */
  spineTwist?: number;
}

export interface KeyframeSpec {
  name: 'start' | 'mid' | 'peak' | 'hold' | 'return';
  durationMs: number;
  holdMs?: number;
  easing: EasingKind;
  pose: RigPose;
}

export interface BandAttachment {
  from: 'handL' | 'handR' | 'anchorWall' | 'thighL' | 'thighR';
  to: 'handL' | 'handR' | 'anchorWall' | 'thighL' | 'thighR';
  restLength: number;
}

export interface DirectionalArrow {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  curved?: boolean;
}

export interface ExerciseAnimationSpec {
  id: string; // e.g. 'G5', 'M1', 'G4'
  camera: CameraView;
  prop: PropType;
  anchor: RigAnchor;
  muscles: MuscleId[];
  arrow?: DirectionalArrow;
  bandAttachment?: BandAttachment;
  keyframes: KeyframeSpec[];
  status: 'draft' | 'reviewed';
}

export const MAX_ANIMATION_JSON_BYTES = 5120; // Strict < 5 KB JSON invariant

export type MotionPlaybackPhase =
  'idle' | 'get_ready' | 'concentric' | 'hold' | 'eccentric' | 'paused';

export interface MotionFigureProps {
  spec: ExerciseAnimationSpec;
  videoUrl?: string | null;
  mirrored?: boolean;
  /** Controlled playback phase from SessionPlayerPage */
  phase?: MotionPlaybackPhase;
  /** Normalized 0..1 progress within the current controlled phase */
  phaseProgress?: number;
  /** Remaining hold seconds to display inside the hold countdown ring */
  holdRemainingSec?: number | null;
  /** Active side label when applicable */
  activeSide?: 'left' | 'right' | null;
  className?: string;
}
