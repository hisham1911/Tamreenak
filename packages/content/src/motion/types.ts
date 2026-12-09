export type RigMuscleId =
  | 'abs'
  | 'lower_back'
  | 'glutes'
  | 'hip_flexors'
  | 'neck'
  | 'upper_traps'
  | 'upper_back'
  | 'shoulders'
  | 'chest'
  | 'outer_hip';

export type CameraView = 'side' | 'front';
export type PropType = 'none' | 'mat' | 'bed' | 'wall' | 'chair';
export type RigAnchor = 'hips' | 'feet' | 'hands_and_knees' | 'pelvis_side';
export type EasingKind = 'easeInOut' | 'easeOut' | 'linear';

export interface RigPose {
  rootX: number;
  rootY: number;
  pelvisTilt: number;
  torsoBend: number;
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
  id: string;
  camera: CameraView;
  prop: PropType;
  anchor: RigAnchor;
  muscles: RigMuscleId[];
  arrow?: DirectionalArrow;
  bandAttachment?: BandAttachment;
  keyframes: KeyframeSpec[];
  status: 'draft' | 'reviewed';
}

export const MAX_ANIMATION_JSON_BYTES = 5120;

export type MotionPlaybackPhase =
  'idle' | 'get_ready' | 'concentric' | 'hold' | 'eccentric' | 'paused';
