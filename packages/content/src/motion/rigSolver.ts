import type {
  BandAttachment,
  CameraView,
  EasingKind,
  ExerciseAnimationSpec,
  KeyframeSpec,
  MotionPlaybackPhase,
  RigAnchor,
  RigPose,
} from './types.ts';
import { MAX_ANIMATION_JSON_BYTES } from './types.ts';

export const VIEWBOX_WIDTH = 320;
export const VIEWBOX_HEIGHT = 220;
export const GROUND_Y = 186;

export const SEGMENT_LENGTHS = {
  lumbar: 16,
  upperTorso: 32,
  neck: 10,
  headRadius: 11,
  upperArm: 22,
  forearm: 20,
  hand: 7,
  thigh: 38,
  shin: 38,
  foot: 13,
} as const;

export const BODY_RADII = {
  torso: 10,
  limb: 5,
  wrist: 3.5,
  ankle: 4,
  knee: 5,
} as const;

export interface Point2D {
  x: number;
  y: number;
}

export interface SolvedJoints {
  camera: CameraView;
  spineTwist: number;
  hipCenter: Point2D;
  hipL: Point2D;
  hipR: Point2D;
  midSpine: Point2D;
  shoulderCenter: Point2D;
  shoulderL: Point2D;
  shoulderR: Point2D;
  neckTop: Point2D;
  headCenter: Point2D;
  elbowL: Point2D;
  wristL: Point2D;
  handL: Point2D;
  elbowR: Point2D;
  wristR: Point2D;
  handR: Point2D;
  kneeL: Point2D;
  ankleL: Point2D;
  footL: Point2D;
  kneeR: Point2D;
  ankleR: Point2D;
  footR: Point2D;
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Unit direction vector measured clockwise from straight UP (0, -1).
 * 0 deg = up (0, -1), +90 deg = right (+1, 0), -90 deg = left (-1, 0), 180 deg = down (0, +1).
 */
export function dirUp(angleDeg: number): Point2D {
  const rad = angleDeg * DEG_TO_RAD;
  return {
    x: Math.sin(rad),
    y: -Math.cos(rad),
  };
}

function addVec(origin: Point2D, dir: Point2D, len: number): Point2D {
  return {
    x: origin.x + dir.x * len,
    y: origin.y + dir.y * len,
  };
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function applyEasing(t: number, easing: EasingKind): number {
  const x = clamp01(t);
  switch (easing) {
    case 'linear':
      return x;
    case 'easeOut':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOut':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Shortest-path angular interpolation in degrees */
export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + 180) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

export function interpolatePose(a: RigPose, b: RigPose, t: number): RigPose {
  const u = clamp01(t);
  return {
    rootX: lerp(a.rootX, b.rootX, u),
    rootY: lerp(a.rootY, b.rootY, u),
    pelvisTilt: lerpAngle(a.pelvisTilt, b.pelvisTilt, u),
    torsoBend: lerpAngle(a.torsoBend, b.torsoBend, u),
    neckAngle: lerpAngle(a.neckAngle, b.neckAngle, u),
    headTilt: lerpAngle(a.headTilt, b.headTilt, u),
    shoulderL: lerpAngle(a.shoulderL, b.shoulderL, u),
    elbowL: lerpAngle(a.elbowL, b.elbowL, u),
    shoulderR: lerpAngle(a.shoulderR, b.shoulderR, u),
    elbowR: lerpAngle(a.elbowR, b.elbowR, u),
    hipL: lerpAngle(a.hipL, b.hipL, u),
    kneeL: lerpAngle(a.kneeL, b.kneeL, u),
    ankleL: lerpAngle(a.ankleL, b.ankleL, u),
    hipR: lerpAngle(a.hipR, b.hipR, u),
    kneeR: lerpAngle(a.kneeR, b.kneeR, u),
    ankleR: lerpAngle(a.ankleR, b.ankleR, u),
    spineTwist: lerp(a.spineTwist ?? 0, b.spineTwist ?? 0, u),
  };
}

export function getCycleDurationMs(spec: ExerciseAnimationSpec): number {
  const frames = spec.keyframes;
  if (frames.length === 0) return 1000;
  let total = 0;
  for (let i = 0; i < frames.length; i++) {
    const kf = frames[i];
    if (!kf) continue;
    if (i > 0) {
      total += Math.max(0, kf.durationMs);
    }
    total += Math.max(0, kf.holdMs ?? 0);
  }
  return Math.max(1000, total);
}

export function samplePoseAtTime(spec: ExerciseAnimationSpec, timeMs: number): RigPose {
  const frames = spec.keyframes;
  const first = frames[0];
  if (!first) {
    return createDefaultPose();
  }
  if (frames.length === 1) {
    return first.pose;
  }

  const total = getCycleDurationMs(spec);
  let cursor = ((timeMs % total) + total) % total;

  // Handle optional hold on frame 0
  const firstHold = Math.max(0, first.holdMs ?? 0);
  if (cursor < firstHold) {
    return first.pose;
  }
  cursor -= firstHold;

  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1];
    const curr = frames[i];
    if (!prev || !curr) continue;

    const moveMs = Math.max(0, curr.durationMs);
    if (moveMs > 0 && cursor < moveMs) {
      const eased = applyEasing(cursor / moveMs, curr.easing);
      return interpolatePose(prev.pose, curr.pose, eased);
    }
    cursor -= moveMs;

    const holdMs = Math.max(0, curr.holdMs ?? 0);
    if (holdMs > 0 && cursor < holdMs) {
      return curr.pose;
    }
    cursor -= holdMs;
  }

  return frames[frames.length - 1]?.pose ?? first.pose;
}

function interpolateSegmentList(frames: KeyframeSpec[], progress: number): RigPose {
  const first = frames[0];
  if (!first) return createDefaultPose();
  if (frames.length === 1) return first.pose;

  const u = clamp01(progress);
  const weights: number[] = [];
  let sum = 0;
  for (let i = 1; i < frames.length; i++) {
    const w = Math.max(1, frames[i]?.durationMs ?? 1);
    weights.push(w);
    sum += w;
  }

  let target = u * sum;
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1];
    const curr = frames[i];
    const w = weights[i - 1] ?? 1;
    if (!prev || !curr) continue;
    if (target <= w || i === frames.length - 1) {
      const localT = w > 0 ? target / w : 1;
      const eased = applyEasing(localT, curr.easing);
      return interpolatePose(prev.pose, curr.pose, eased);
    }
    target -= w;
  }

  return frames[frames.length - 1]?.pose ?? first.pose;
}

export function samplePoseForPhase(
  spec: ExerciseAnimationSpec,
  phase: MotionPlaybackPhase,
  phaseProgress: number,
): RigPose {
  const frames = spec.keyframes;
  const startFrame = frames[0];
  if (!startFrame) return createDefaultPose();
  if (frames.length === 1 || phase === 'idle' || phase === 'get_ready') {
    return startFrame.pose;
  }

  const peakIndices: number[] = [];
  for (let i = 0; i < frames.length; i++) {
    if (frames[i]?.name === 'peak') {
      peakIndices.push(i);
    }
  }
  const firstPeakIdx = peakIndices[0] ?? Math.max(1, Math.floor((frames.length - 1) / 2));
  const lastPeakIdx = peakIndices[peakIndices.length - 1] ?? firstPeakIdx;

  if (phase === 'paused') {
    return frames[firstPeakIdx]?.pose ?? startFrame.pose;
  }

  if (phase === 'concentric') {
    const slice = frames.slice(0, firstPeakIdx + 1);
    return interpolateSegmentList(slice, phaseProgress);
  }

  if (phase === 'hold') {
    if (peakIndices.length >= 2 && lastPeakIdx > firstPeakIdx) {
      // Bilateral continuous hold (e.g. M1 Lumbar Rotation: hold right -> sweep -> hold left)
      const u = clamp01(phaseProgress);
      if (u < 0.3) {
        return frames[firstPeakIdx]?.pose ?? startFrame.pose;
      }
      if (u > 0.7) {
        return frames[lastPeakIdx]?.pose ?? startFrame.pose;
      }
      const sweepSlice = frames.slice(firstPeakIdx, lastPeakIdx + 1);
      return interpolateSegmentList(sweepSlice, (u - 0.3) / 0.4);
    }
    const holdFrame = frames.find((kf, idx) => idx > firstPeakIdx && kf.name === 'hold');
    const peakFrame = frames[firstPeakIdx];
    if (holdFrame && peakFrame) {
      return interpolatePose(
        peakFrame.pose,
        holdFrame.pose,
        applyEasing(phaseProgress, holdFrame.easing),
      );
    }
    return peakFrame?.pose ?? startFrame.pose;
  }

  // eccentric
  const returnSlice = frames.slice(lastPeakIdx);
  if (returnSlice.length <= 1) {
    const peakPose = frames[lastPeakIdx]?.pose ?? startFrame.pose;
    return interpolatePose(peakPose, startFrame.pose, applyEasing(phaseProgress, 'easeInOut'));
  }
  return interpolateSegmentList(returnSlice, phaseProgress);
}

function solveRawFk(pose: RigPose, camera: CameraView): SolvedJoints {
  const spineTwist = clamp(pose.spineTwist ?? 0, -1, 1);
  const hipCenter: Point2D = { x: pose.rootX, y: pose.rootY };

  if (camera === 'front') {
    return solveFrontFk(pose, hipCenter, spineTwist);
  }

  return solveSideFk(pose, hipCenter, spineTwist);
}

function solveSideFk(pose: RigPose, hipCenter: Point2D, spineTwist: number): SolvedJoints {
  const lumbarDir = dirUp(pose.pelvisTilt);
  const midSpine = addVec(hipCenter, lumbarDir, SEGMENT_LENGTHS.lumbar);

  const upperTorsoAngle = pose.pelvisTilt + pose.torsoBend;
  const torsoDir = dirUp(upperTorsoAngle);
  const shoulderCenter = addVec(midSpine, torsoDir, SEGMENT_LENGTHS.upperTorso);

  const neckAngle = upperTorsoAngle + pose.neckAngle;
  const neckDir = dirUp(neckAngle);
  const neckTop = addVec(shoulderCenter, neckDir, SEGMENT_LENGTHS.neck);

  const headDir = dirUp(neckAngle + pose.headTilt);
  const headCenter = addVec(neckTop, headDir, SEGMENT_LENGTHS.headRadius * 0.85);

  // Side view shoulders & hips have a tiny depth offset so back limbs peek slightly cleanly
  const isSupine = Math.abs(pose.pelvisTilt + 90) < 40;
  const twistMag = Math.abs(spineTwist);

  const shoulderL: Point2D = {
    x: shoulderCenter.x + (isSupine ? 1.5 : 2),
    y: shoulderCenter.y,
  };
  const shoulderR: Point2D = {
    x: shoulderCenter.x - (isSupine ? 1.5 : 2),
    y: shoulderCenter.y,
  };

  const hipL: Point2D = {
    x: hipCenter.x + 1.5,
    y: hipCenter.y,
  };
  const hipR: Point2D = {
    x: hipCenter.x - 1.5,
    y: hipCenter.y,
  };

  // Arms
  const upperArmLAngle = upperTorsoAngle + 180 + pose.shoulderL;
  const forearmLAngle = upperArmLAngle + pose.elbowL;
  const elbowL = addVec(shoulderL, dirUp(upperArmLAngle), SEGMENT_LENGTHS.upperArm);
  const wristL = addVec(elbowL, dirUp(forearmLAngle), SEGMENT_LENGTHS.forearm);
  const handL = addVec(wristL, dirUp(forearmLAngle), SEGMENT_LENGTHS.hand);

  const upperArmRAngle = upperTorsoAngle + 180 + pose.shoulderR;
  const forearmRAngle = upperArmRAngle + pose.elbowR;
  const elbowR = addVec(shoulderR, dirUp(upperArmRAngle), SEGMENT_LENGTHS.upperArm);
  const wristR = addVec(elbowR, dirUp(forearmRAngle), SEGMENT_LENGTHS.forearm);
  const handR = addVec(wristR, dirUp(forearmRAngle), SEGMENT_LENGTHS.hand);

  // Legs (with spineTwist rotational projection for supine lumbar rotation M1)
  const thighLAngle = pose.pelvisTilt + 180 + pose.hipL;
  const shinLAngle = thighLAngle + pose.kneeL;
  const footLAngle = shinLAngle - 90 + pose.ankleL;

  const thighRAngle = pose.pelvisTilt + 180 + pose.hipR;
  const shinRAngle = thighRAngle + pose.kneeR;
  const footRAngle = shinRAngle - 90 + pose.ankleR;

  let kneeL = addVec(hipL, dirUp(thighLAngle), SEGMENT_LENGTHS.thigh);
  let ankleL = addVec(kneeL, dirUp(shinLAngle), SEGMENT_LENGTHS.shin);
  let footL = addVec(ankleL, dirUp(footLAngle), SEGMENT_LENGTHS.foot);

  let kneeR = addVec(hipR, dirUp(thighRAngle), SEGMENT_LENGTHS.thigh);
  let ankleR = addVec(kneeR, dirUp(shinRAngle), SEGMENT_LENGTHS.shin);
  let footR = addVec(ankleR, dirUp(footRAngle), SEGMENT_LENGTHS.foot);

  if (isSupine && twistMag > 0.001) {
    // Rotate both knees together smoothly around the hip-ankle axis while shoulders & feet stay on bed
    const rollAngle = twistMag * 62 * DEG_TO_RAD;
    const verticalCompress = Math.cos(rollAngle); // 1 at center -> ~0.47 at full twist
    const lateralShift = spineTwist * 12; // -12 (near/right) .. +12 (far/left)
    const verticalDrop = Math.sin(rollAngle) * 20;

    const applyTwistToLeg = (
      hip: Point2D,
      knee: Point2D,
      ankle: Point2D,
      foot: Point2D,
      pairDelta: number,
    ) => {
      const kneeAboveHip = hip.y - knee.y;
      const twistedKneeY =
        hip.y - kneeAboveHip * verticalCompress + verticalDrop + pairDelta * twistMag;
      const twistedKneeX = knee.x + lateralShift * 0.55 + pairDelta * 0.5 * spineTwist;
      const nextKnee: Point2D = { x: twistedKneeX, y: twistedKneeY };
      // Keep feet pivoted cleanly on the bed surface at their starting X/Y
      const nextAnkle: Point2D = {
        x: ankle.x,
        y: ankle.y,
      };
      const nextFoot: Point2D = {
        x: foot.x,
        y: foot.y,
      };
      return { nextKnee, nextAnkle, nextFoot };
    };

    const leftTwisted = applyTwistToLeg(hipL, kneeL, ankleL, footL, -2.5);
    const rightTwisted = applyTwistToLeg(hipR, kneeR, ankleR, footR, 2.5);
    kneeL = leftTwisted.nextKnee;
    ankleL = leftTwisted.nextAnkle;
    footL = leftTwisted.nextFoot;
    kneeR = rightTwisted.nextKnee;
    ankleR = rightTwisted.nextAnkle;
    footR = rightTwisted.nextFoot;
  }

  return {
    camera: 'side',
    spineTwist,
    hipCenter,
    hipL,
    hipR,
    midSpine,
    shoulderCenter,
    shoulderL,
    shoulderR,
    neckTop,
    headCenter,
    elbowL,
    wristL,
    handL,
    elbowR,
    wristR,
    handR,
    kneeL,
    ankleL,
    footL,
    kneeR,
    ankleR,
    footR,
  };
}

function solveFrontFk(pose: RigPose, hipCenter: Point2D, spineTwist: number): SolvedJoints {
  const twistScale = Math.cos(spineTwist * 55 * DEG_TO_RAD);
  const twistShift = spineTwist * 6;

  // In front view, pelvisTilt can lean the body laterally or represent side-lying when near -90
  const isSideLying = Math.abs(pose.pelvisTilt + 90) < 35;
  if (isSideLying) {
    // Delegate side-lying (e.g. B4 Clamshell) to side geometry with front camera marker
    const sideJoints = solveSideFk(pose, hipCenter, spineTwist);
    return { ...sideJoints, camera: 'front' };
  }

  const lumbarDir = dirUp(pose.pelvisTilt);
  const midSpine = addVec(hipCenter, lumbarDir, SEGMENT_LENGTHS.lumbar);

  const upperTorsoAngle = pose.pelvisTilt + pose.torsoBend;
  const torsoDir = dirUp(upperTorsoAngle);
  const shoulderCenter = addVec(midSpine, torsoDir, SEGMENT_LENGTHS.upperTorso);

  const neckAngle = upperTorsoAngle + pose.neckAngle;
  const neckDir = dirUp(neckAngle);
  const neckTop = addVec(shoulderCenter, neckDir, SEGMENT_LENGTHS.neck);

  const headDir = dirUp(neckAngle + pose.headTilt);
  const headCenter = addVec(neckTop, headDir, SEGMENT_LENGTHS.headRadius * 0.85);

  const shoulderHalfWidth = 17 * twistScale;
  const shoulderL: Point2D = {
    x: shoulderCenter.x - shoulderHalfWidth + twistShift * 0.4,
    y: shoulderCenter.y + spineTwist * 2,
  };
  const shoulderR: Point2D = {
    x: shoulderCenter.x + shoulderHalfWidth + twistShift * 0.4,
    y: shoulderCenter.y - spineTwist * 2,
  };

  const hipHalfWidth = 10;
  const hipL: Point2D = { x: hipCenter.x - hipHalfWidth, y: hipCenter.y };
  const hipR: Point2D = { x: hipCenter.x + hipHalfWidth, y: hipCenter.y };

  // Frontal plane arms: shoulderL abducts left (-), shoulderR abducts right (+)
  const upperArmLAngle = upperTorsoAngle + 180 + pose.shoulderL;
  const forearmLAngle = upperArmLAngle + pose.elbowL;
  const elbowL = addVec(shoulderL, dirUp(upperArmLAngle), SEGMENT_LENGTHS.upperArm);
  const wristL = addVec(elbowL, dirUp(forearmLAngle), SEGMENT_LENGTHS.forearm);
  const handL = addVec(wristL, dirUp(forearmLAngle), SEGMENT_LENGTHS.hand);

  const upperArmRAngle = upperTorsoAngle + 180 - pose.shoulderR;
  const forearmRAngle = upperArmRAngle - pose.elbowR;
  const elbowR = addVec(shoulderR, dirUp(upperArmRAngle), SEGMENT_LENGTHS.upperArm);
  const wristR = addVec(elbowR, dirUp(forearmRAngle), SEGMENT_LENGTHS.forearm);
  const handR = addVec(wristR, dirUp(forearmRAngle), SEGMENT_LENGTHS.hand);

  const thighLAngle = pose.pelvisTilt + 180 + pose.hipL;
  const shinLAngle = thighLAngle + pose.kneeL;
  const kneeL = addVec(hipL, dirUp(thighLAngle), SEGMENT_LENGTHS.thigh);
  const ankleL = addVec(kneeL, dirUp(shinLAngle), SEGMENT_LENGTHS.shin);
  const footL = addVec(ankleL, dirUp(shinLAngle - 70 + pose.ankleL), SEGMENT_LENGTHS.foot * 0.7);

  const thighRAngle = pose.pelvisTilt + 180 - pose.hipR;
  const shinRAngle = thighRAngle - pose.kneeR;
  const kneeR = addVec(hipR, dirUp(thighRAngle), SEGMENT_LENGTHS.thigh);
  const ankleR = addVec(kneeR, dirUp(shinRAngle), SEGMENT_LENGTHS.shin);
  const footR = addVec(ankleR, dirUp(shinRAngle + 70 - pose.ankleR), SEGMENT_LENGTHS.foot * 0.7);

  return {
    camera: 'front',
    spineTwist,
    hipCenter,
    hipL,
    hipR,
    midSpine,
    shoulderCenter,
    shoulderL,
    shoulderR,
    neckTop,
    headCenter,
    elbowL,
    wristL,
    handL,
    elbowR,
    wristR,
    handR,
    kneeL,
    ankleL,
    footL,
    kneeR,
    ankleR,
    footR,
  };
}

function translateJoints(joints: SolvedJoints, dx: number, dy: number): SolvedJoints {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return joints;
  const shift = (p: Point2D): Point2D => ({ x: p.x + dx, y: p.y + dy });
  return {
    ...joints,
    hipCenter: shift(joints.hipCenter),
    hipL: shift(joints.hipL),
    hipR: shift(joints.hipR),
    midSpine: shift(joints.midSpine),
    shoulderCenter: shift(joints.shoulderCenter),
    shoulderL: shift(joints.shoulderL),
    shoulderR: shift(joints.shoulderR),
    neckTop: shift(joints.neckTop),
    headCenter: shift(joints.headCenter),
    elbowL: shift(joints.elbowL),
    wristL: shift(joints.wristL),
    handL: shift(joints.handL),
    elbowR: shift(joints.elbowR),
    wristR: shift(joints.wristR),
    handR: shift(joints.handR),
    kneeL: shift(joints.kneeL),
    ankleL: shift(joints.ankleL),
    footL: shift(joints.footL),
    kneeR: shift(joints.kneeR),
    ankleR: shift(joints.ankleR),
    footR: shift(joints.footR),
  };
}

function getFootContactPoint(joints: SolvedJoints): Point2D {
  // Use the lower (more grounded) foot when one leg is raised, or midpoint if level
  if (Math.abs(joints.ankleL.y - joints.ankleR.y) < 3) {
    return {
      x: (joints.ankleL.x + joints.ankleR.x) / 2,
      y: Math.max(joints.ankleL.y, joints.ankleR.y) + BODY_RADII.ankle,
    };
  }
  const lowerAnkle = joints.ankleL.y >= joints.ankleR.y ? joints.ankleL : joints.ankleR;
  return {
    x: lowerAnkle.x,
    y: lowerAnkle.y + BODY_RADII.ankle,
  };
}

function getHandsAndKneesContact(joints: SolvedJoints): {
  supportX: number;
  maxSupportY: number;
} {
  const lowestWrist = joints.wristL.y >= joints.wristR.y ? joints.wristL : joints.wristR;
  const lowestKnee = joints.kneeL.y >= joints.kneeR.y ? joints.kneeL : joints.kneeR;
  const wristBottom = lowestWrist.y + BODY_RADII.wrist;
  const kneeBottom = lowestKnee.y + BODY_RADII.knee;
  return {
    supportX: lowestKnee.x,
    maxSupportY: Math.max(wristBottom, kneeBottom),
  };
}

function snapVerticallyToGround(
  joints: SolvedJoints,
  anchor: RigAnchor,
  pelvisTilt: number,
): SolvedJoints {
  switch (anchor) {
    case 'feet': {
      const foot = getFootContactPoint(joints);
      return translateJoints(joints, 0, GROUND_Y - foot.y);
    }
    case 'hands_and_knees': {
      const contact = getHandsAndKneesContact(joints);
      return translateJoints(joints, 0, GROUND_Y - contact.maxSupportY);
    }
    case 'hips': {
      const isSupine = Math.abs(pelvisTilt + 90) < 40;
      if (isSupine) {
        const lowestTorsoY =
          Math.max(joints.hipCenter.y, joints.shoulderCenter.y) + BODY_RADII.torso;
        return translateJoints(joints, 0, GROUND_Y - lowestTorsoY);
      }
      // Seated on chair (chair seat height = GROUND_Y - 38)
      const seatY = GROUND_Y - 38;
      return translateJoints(joints, 0, seatY - (joints.hipCenter.y + BODY_RADII.torso * 0.6));
    }
    case 'pelvis_side': {
      const hipBottom = joints.hipCenter.y + BODY_RADII.torso;
      return translateJoints(joints, 0, GROUND_Y - hipBottom);
    }
  }
}

/**
 * Solves forward kinematics and locks grounded anchors to GROUND_Y (186)
 * without floating or horizontal sliding relative to the reference start pose.
 */
export function solveRig(
  pose: RigPose,
  spec: Pick<ExerciseAnimationSpec, 'camera' | 'anchor'>,
  referencePose?: RigPose,
): SolvedJoints {
  const raw = solveRawFk(pose, spec.camera);
  const verticallyGrounded = snapVerticallyToGround(raw, spec.anchor, pose.pelvisTilt);

  if (!referencePose) {
    return verticallyGrounded;
  }

  const refRaw = solveRawFk(referencePose, spec.camera);
  const refGrounded = snapVerticallyToGround(refRaw, spec.anchor, referencePose.pelvisTilt);

  switch (spec.anchor) {
    case 'feet': {
      const curFoot = getFootContactPoint(verticallyGrounded);
      const refFoot = getFootContactPoint(refGrounded);
      return translateJoints(verticallyGrounded, refFoot.x - curFoot.x, refFoot.y - curFoot.y);
    }
    case 'hands_and_knees': {
      const curContact = getHandsAndKneesContact(verticallyGrounded);
      const refContact = getHandsAndKneesContact(refGrounded);
      return translateJoints(
        verticallyGrounded,
        refContact.supportX - curContact.supportX,
        refContact.maxSupportY - curContact.maxSupportY,
      );
    }
    case 'hips':
    case 'pelvis_side': {
      return translateJoints(
        verticallyGrounded,
        refGrounded.hipCenter.x - verticallyGrounded.hipCenter.x,
        refGrounded.hipCenter.y - verticallyGrounded.hipCenter.y,
      );
    }
  }
}

export function resolveBandEndpoint(
  joints: SolvedJoints,
  endpoint: BandAttachment['from'],
): Point2D {
  switch (endpoint) {
    case 'handL':
      return joints.wristL;
    case 'handR':
      return joints.wristR;
    case 'thighL':
      return {
        x: (joints.hipL.x + joints.kneeL.x) / 2,
        y: (joints.hipL.y + joints.kneeL.y) / 2,
      };
    case 'thighR':
      return {
        x: (joints.hipR.x + joints.kneeR.x) / 2,
        y: (joints.hipR.y + joints.kneeR.y) / 2,
      };
    case 'anchorWall':
      return { x: 286, y: joints.shoulderCenter.y + 12 };
  }
}

export function computeBandSegment(
  joints: SolvedJoints,
  band: BandAttachment,
): {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  stretchRatio: number;
  strokeWidth: number;
  isTense: boolean;
} {
  const p1 = resolveBandEndpoint(joints, band.from);
  const p2 = resolveBandEndpoint(joints, band.to);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const length = Math.hypot(dx, dy);
  const stretchRatio = length / Math.max(1, band.restLength);
  const isTense = stretchRatio > 1.08;
  const strokeWidth = clamp(2.8 + Math.max(0, stretchRatio - 1) * 4.5, 2.5, 6);

  return {
    x1: p1.x,
    y1: p1.y,
    x2: p2.x,
    y2: p2.y,
    length,
    stretchRatio,
    strokeWidth,
    isTense,
  };
}

export function createDefaultPose(): RigPose {
  return {
    rootX: 160,
    rootY: 140,
    pelvisTilt: 0,
    torsoBend: 0,
    neckAngle: 0,
    headTilt: 0,
    shoulderL: 10,
    elbowL: -12,
    shoulderR: 10,
    elbowR: -12,
    hipL: 0,
    kneeL: 0,
    ankleL: 0,
    hipR: 0,
    kneeR: 0,
    ankleR: 0,
    spineTwist: 0,
  };
}

export function getAnimationSpecByteSize(spec: ExerciseAnimationSpec): number {
  const json = JSON.stringify(spec);
  return new TextEncoder().encode(json).length;
}

export function validateAnimationSpecSize(spec: ExerciseAnimationSpec): {
  valid: boolean;
  bytes: number;
  maxBytes: number;
} {
  const bytes = getAnimationSpecByteSize(spec);
  return {
    valid: bytes < MAX_ANIMATION_JSON_BYTES,
    bytes,
    maxBytes: MAX_ANIMATION_JSON_BYTES,
  };
}
