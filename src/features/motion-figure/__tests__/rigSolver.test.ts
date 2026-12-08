import { describe, expect, it } from 'vitest';
import { EXERCISES_SEED } from '@/data/catalog/exercises.seed';
import {
  ALL_EXERCISE_POSES,
  G4_BIRD_DOG_SPEC,
  G5_GLUTE_BRIDGE_SPEC,
  HERO_POSES,
  M1_LUMBAR_ROTATION_SPEC,
  resolveExerciseAnimationSpec,
} from '../poses';
import {
  BODY_RADII,
  GROUND_Y,
  VIEWBOX_HEIGHT,
  VIEWBOX_WIDTH,
  applyEasing,
  computeBandSegment,
  getCycleDurationMs,
  samplePoseAtTime,
  samplePoseForPhase,
  solveRig,
  validateAnimationSpecSize,
  type SolvedJoints,
} from '../rigSolver';
import { MAX_ANIMATION_JSON_BYTES } from '../types';

const ALL_16_CODES = [
  'M1',
  'M2',
  'G1',
  'G2',
  'G3',
  'G4',
  'G5',
  'G6',
  'B1',
  'B2',
  'B3',
  'B4',
  'S1',
  'S2',
  'S3',
  'S4',
] as const;

function assertNoNaNJoints(joints: SolvedJoints) {
  const points = [
    joints.hipCenter,
    joints.hipL,
    joints.hipR,
    joints.midSpine,
    joints.shoulderCenter,
    joints.shoulderL,
    joints.shoulderR,
    joints.neckTop,
    joints.headCenter,
    joints.elbowL,
    joints.wristL,
    joints.handL,
    joints.elbowR,
    joints.wristR,
    joints.handR,
    joints.kneeL,
    joints.ankleL,
    joints.footL,
    joints.kneeR,
    joints.ankleR,
    joints.footR,
  ];
  for (const pt of points) {
    expect(Number.isFinite(pt.x)).toBe(true);
    expect(Number.isFinite(pt.y)).toBe(true);
  }
}

describe('rigSolver & All 16 Reviewed Exercise Poses', () => {
  it('validates all Hero Trio specs are reviewed and strictly under 5 KB JSON', () => {
    const specs = [G5_GLUTE_BRIDGE_SPEC, M1_LUMBAR_ROTATION_SPEC, G4_BIRD_DOG_SPEC];
    expect(Object.keys(HERO_POSES)).toEqual(['G5', 'M1', 'G4']);

    for (const spec of specs) {
      expect(spec.status).toBe('reviewed');
      const report = validateAnimationSpecSize(spec);
      expect(report.valid).toBe(true);
      expect(report.bytes).toBeLessThan(MAX_ANIMATION_JSON_BYTES);
    }
  });

  it('contains all 16 reviewed exercises in ALL_EXERCISE_POSES and EXERCISES_SEED (< 5120 bytes each)', () => {
    expect(Object.keys(ALL_EXERCISE_POSES).sort()).toEqual([...ALL_16_CODES].sort());
    expect(EXERCISES_SEED).toHaveLength(16);

    for (const code of ALL_16_CODES) {
      const spec = ALL_EXERCISE_POSES[code];
      expect(spec).toBeDefined();
      expect(spec!.status).toBe('reviewed');

      const report = validateAnimationSpecSize(spec!);
      expect(report.valid).toBe(true);
      expect(report.bytes).toBeLessThan(MAX_ANIMATION_JSON_BYTES);

      const seedEx = EXERCISES_SEED.find((ex) => ex.code === code);
      expect(seedEx).toBeDefined();
      expect(seedEx!.status).toBe('reviewed');
      expect(new TextEncoder().encode(seedEx!.animation_json).length).toBeLessThan(
        MAX_ANIMATION_JSON_BYTES,
      );
      expect(resolveExerciseAnimationSpec(seedEx!).id).toBe(code);
    }
  });

  it('enforces band exercises B1-B4 have bandAttachment and tense stretch at peak', () => {
    for (const code of ['B1', 'B2', 'B3', 'B4'] as const) {
      const spec = ALL_EXERCISE_POSES[code]!;
      expect(spec.bandAttachment).toBeDefined();
      const startPose = spec.keyframes[0]!.pose;
      const peakPose = samplePoseForPhase(spec, 'hold', 0.5);

      const startJoints = solveRig(startPose, spec, startPose);
      const peakJoints = solveRig(peakPose, spec, startPose);

      const startBand = computeBandSegment(startJoints, spec.bandAttachment!);
      const peakBand = computeBandSegment(peakJoints, spec.bandAttachment!);

      expect(peakBand.isTense).toBe(true);
      expect(peakBand.stretchRatio).toBeGreaterThan(1.08);
      expect(peakBand.length).toBeGreaterThan(startBand.length);
    }
  });

  it('interpolates all 16 poses cleanly with finite coordinates and stable anchor grounding', () => {
    for (const code of ALL_16_CODES) {
      const spec = ALL_EXERCISE_POSES[code]!;
      const startPose = spec.keyframes[0]!.pose;
      const refJoints = solveRig(startPose, spec, startPose);
      const totalMs = getCycleDurationMs(spec);

      for (const frac of [0, 0.125, 0.25, 0.5, 0.75, 1]) {
        const pose = samplePoseAtTime(spec, frac * totalMs);
        const joints = solveRig(pose, spec, startPose);
        assertNoNaNJoints(joints);

        if (spec.anchor === 'hips' || spec.anchor === 'pelvis_side') {
          expect(Math.abs(joints.hipCenter.x - refJoints.hipCenter.x)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(joints.hipCenter.y - refJoints.hipCenter.y)).toBeLessThanOrEqual(0.5);
        } else if (spec.anchor === 'hands_and_knees') {
          const curMinKneeY = Math.max(joints.kneeL.y, joints.kneeR.y);
          const refMinKneeY = Math.max(refJoints.kneeL.y, refJoints.kneeR.y);
          expect(Math.abs(curMinKneeY - refMinKneeY)).toBeLessThanOrEqual(0.5);
        } else if (spec.anchor === 'feet') {
          const curFootY = Math.max(joints.ankleL.y, joints.ankleR.y);
          const refFootY = Math.max(refJoints.ankleL.y, refJoints.ankleR.y);
          expect(Math.abs(curFootY - refFootY)).toBeLessThanOrEqual(0.5);
        }
      }

      for (const phase of ['idle', 'get_ready', 'concentric', 'hold', 'eccentric'] as const) {
        const pose = samplePoseForPhase(spec, phase, 0.5);
        const joints = solveRig(pose, spec, startPose);
        assertNoNaNJoints(joints);
      }
    }
  });

  it('enforces G5 Glute Bridge foot grounding (< 0.5px) and straight shoulder-hip-knee alignment at peak', () => {
    const startPose = G5_GLUTE_BRIDGE_SPEC.keyframes[0]!.pose;
    const refJoints = solveRig(startPose, G5_GLUTE_BRIDGE_SPEC, startPose);
    const totalMs = getCycleDurationMs(G5_GLUTE_BRIDGE_SPEC);

    for (const frac of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
      const pose = samplePoseAtTime(G5_GLUTE_BRIDGE_SPEC, frac * totalMs);
      const joints = solveRig(pose, G5_GLUTE_BRIDGE_SPEC, startPose);

      expect(Math.abs(joints.ankleL.x - refJoints.ankleL.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(joints.ankleL.y - refJoints.ankleL.y)).toBeLessThanOrEqual(0.5);
      expect(joints.ankleL.y + BODY_RADII.ankle).toBeCloseTo(GROUND_Y, 1);
    }

    const peakPose = samplePoseForPhase(G5_GLUTE_BRIDGE_SPEC, 'hold', 0.5);
    const peakJoints = solveRig(peakPose, G5_GLUTE_BRIDGE_SPEC, startPose);

    const v1x = peakJoints.hipCenter.x - peakJoints.shoulderCenter.x;
    const v1y = peakJoints.hipCenter.y - peakJoints.shoulderCenter.y;
    const v2x = peakJoints.kneeL.x - peakJoints.hipCenter.x;
    const v2y = peakJoints.kneeL.y - peakJoints.hipCenter.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const crossNorm = Math.abs((v1x * v2y - v1y * v2x) / (len1 * len2));
    const angleDiffDeg = (Math.asin(Math.min(1, crossNorm)) * 180) / Math.PI;

    expect(angleDiffDeg).toBeLessThan(1.0);
    expect(peakJoints.hipCenter.y).toBeLessThan(refJoints.hipCenter.y - 12);
    expect(Math.abs(peakJoints.shoulderCenter.y - refJoints.shoulderCenter.y)).toBeLessThan(1.0);
  });

  it('enforces M1 Lumbar Rotation symmetric spineTwist while keeping hips, shoulders, and feet anchored', () => {
    const startPose = M1_LUMBAR_ROTATION_SPEC.keyframes[0]!.pose;
    const refJoints = solveRig(startPose, M1_LUMBAR_ROTATION_SPEC, startPose);
    const totalMs = getCycleDurationMs(M1_LUMBAR_ROTATION_SPEC);

    let minTwist = 0;
    let maxTwist = 0;

    for (let i = 0; i <= 20; i++) {
      const pose = samplePoseAtTime(M1_LUMBAR_ROTATION_SPEC, (i / 20) * totalMs);
      const twist = pose.spineTwist ?? 0;
      minTwist = Math.min(minTwist, twist);
      maxTwist = Math.max(maxTwist, twist);

      const joints = solveRig(pose, M1_LUMBAR_ROTATION_SPEC, startPose);

      expect(Math.abs(joints.shoulderCenter.x - refJoints.shoulderCenter.x)).toBeLessThanOrEqual(
        0.5,
      );
      expect(Math.abs(joints.shoulderCenter.y - refJoints.shoulderCenter.y)).toBeLessThanOrEqual(
        0.5,
      );
      expect(Math.abs(joints.hipCenter.x - refJoints.hipCenter.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(joints.hipCenter.y - refJoints.hipCenter.y)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(joints.ankleL.x - refJoints.ankleL.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(joints.ankleL.y - refJoints.ankleL.y)).toBeLessThanOrEqual(0.5);
    }

    expect(minTwist).toBeLessThanOrEqual(-0.99);
    expect(maxTwist).toBeGreaterThanOrEqual(0.99);

    const earlyHold = samplePoseForPhase(M1_LUMBAR_ROTATION_SPEC, 'hold', 0.1);
    const lateHold = samplePoseForPhase(M1_LUMBAR_ROTATION_SPEC, 'hold', 0.9);
    expect(earlyHold.spineTwist).toBeCloseTo(-1, 2);
    expect(lateHold.spineTwist).toBeCloseTo(1, 2);
  });

  it('enforces G4 Bird Dog support grounding (< 0.5px) and level horizontal opposite arm/leg extension', () => {
    const startPose = G4_BIRD_DOG_SPEC.keyframes[0]!.pose;
    const refJoints = solveRig(startPose, G4_BIRD_DOG_SPEC, startPose);
    const totalMs = getCycleDurationMs(G4_BIRD_DOG_SPEC);

    for (const frac of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
      const pose = samplePoseAtTime(G4_BIRD_DOG_SPEC, frac * totalMs);
      const joints = solveRig(pose, G4_BIRD_DOG_SPEC, startPose);

      expect(Math.abs(joints.kneeL.x - refJoints.kneeL.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(joints.kneeL.y - refJoints.kneeL.y)).toBeLessThanOrEqual(0.5);
      expect(joints.kneeL.y + BODY_RADII.knee).toBeCloseTo(GROUND_Y, 1);
      expect(joints.wristR.y + BODY_RADII.wrist).toBeCloseTo(GROUND_Y, 1);
    }

    const peakPose = samplePoseForPhase(G4_BIRD_DOG_SPEC, 'hold', 0.5);
    const peakJoints = solveRig(peakPose, G4_BIRD_DOG_SPEC, startPose);

    expect(Math.abs(peakJoints.wristL.y - peakJoints.shoulderL.y)).toBeLessThan(1.5);
    expect(peakJoints.wristL.x).toBeGreaterThan(peakJoints.shoulderL.x + 35);

    expect(Math.abs(peakJoints.ankleR.y - peakJoints.hipR.y)).toBeLessThan(1.5);
    expect(peakJoints.ankleR.x).toBeLessThan(peakJoints.hipR.x - 65);
  });

  it('keeps easing curves bounded [0, 1] and computes band stretch tension accurately', () => {
    for (const kind of ['linear', 'easeInOut', 'easeOut'] as const) {
      expect(applyEasing(-0.5, kind)).toBe(0);
      expect(applyEasing(0, kind)).toBe(0);
      expect(applyEasing(1, kind)).toBe(1);
      expect(applyEasing(1.5, kind)).toBe(1);

      let prev = 0;
      for (let i = 1; i <= 10; i++) {
        const val = applyEasing(i / 10, kind);
        expect(val).toBeGreaterThanOrEqual(prev);
        expect(val).toBeLessThanOrEqual(1);
        prev = val;
      }
    }

    const startPose = G5_GLUTE_BRIDGE_SPEC.keyframes[0]!.pose;
    const joints = solveRig(startPose, G5_GLUTE_BRIDGE_SPEC, startPose);
    const relaxed = computeBandSegment(joints, {
      from: 'handL',
      to: 'handR',
      restLength: 50,
    });
    expect(relaxed.isTense).toBe(false);

    const tense = computeBandSegment(joints, {
      from: 'handL',
      to: 'anchorWall',
      restLength: 20,
    });
    expect(tense.isTense).toBe(true);
    expect(tense.stretchRatio).toBeGreaterThan(1.08);
    expect(tense.strokeWidth).toBeGreaterThan(2.8);
  });

  it('solves every exercise in ALL_EXERCISE_POSES within SVG viewBox bounds across start/mid/peak/return keyframes', () => {
    for (const code of ALL_16_CODES) {
      const spec = ALL_EXERCISE_POSES[code]!;
      const startPose = spec.keyframes[0]!.pose;

      const checkJointsInViewBox = (joints: SolvedJoints) => {
        const points = [
          joints.hipCenter,
          joints.hipL,
          joints.hipR,
          joints.midSpine,
          joints.shoulderCenter,
          joints.shoulderL,
          joints.shoulderR,
          joints.neckTop,
          joints.headCenter,
          joints.elbowL,
          joints.wristL,
          joints.handL,
          joints.elbowR,
          joints.wristR,
          joints.handR,
          joints.kneeL,
          joints.ankleL,
          joints.footL,
          joints.kneeR,
          joints.ankleR,
          joints.footR,
        ];
        for (const pt of points) {
          expect(pt.x).toBeGreaterThanOrEqual(0);
          expect(pt.x).toBeLessThanOrEqual(VIEWBOX_WIDTH);
          expect(pt.y).toBeGreaterThanOrEqual(0);
          expect(pt.y).toBeLessThanOrEqual(VIEWBOX_HEIGHT);
        }
      };

      for (const kf of spec.keyframes) {
        checkJointsInViewBox(solveRig(kf.pose, spec, startPose));
      }

      for (const phase of ['idle', 'get_ready', 'concentric', 'hold', 'eccentric'] as const) {
        for (const prog of [0, 0.5, 1]) {
          checkJointsInViewBox(solveRig(samplePoseForPhase(spec, phase, prog), spec, startPose));
        }
      }
    }
  });
});
