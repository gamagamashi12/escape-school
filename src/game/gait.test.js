import { describe, it, expect } from 'vitest';
import {
  THIGH_LENGTH,
  SHIN_LENGTH,
  LEG_LENGTH,
  solveTwoBoneLeg,
  computeGaitPose,
} from './gait.js';

const finitePose = (p) => {
  for (const v of Object.values(p)) {
    if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
  }
};

describe('two-bone leg IK', () => {
  it('keeps a straight leg when the target is fully extended', () => {
    const leg = solveTwoBoneLeg({ footTarget: { z: 0, y: -(THIGH_LENGTH + SHIN_LENGTH) } });
    expect(leg.hipX).toBeCloseTo(0, 5);
    expect(leg.kneeX).toBeCloseTo(0, 5);
    expect(leg.footX).toBeCloseTo(0, 5);
    expect(leg.kneeForward).toBeCloseTo(0, 5);
    expect(leg.clamped).toBe(false);
  });

  it('bends the knee forward when the leg compresses', () => {
    const leg = solveTwoBoneLeg({ footTarget: { z: 0, y: -0.45 } });
    expect(leg.kneeX).toBeGreaterThan(0.5);
    expect(leg.hipX).toBeLessThan(0);
    expect(leg.kneeForward).toBeGreaterThan(0);
    expect(leg.distance).toBeCloseTo(0.45, 5);
    expect(leg.clamped).toBe(false);
    expect(leg.footX).toBeCloseTo(-(leg.hipX + leg.kneeX), 6);
  });

  it('reaches forward targets without NaN and keeps the knee forward', () => {
    const leg = solveTwoBoneLeg({ footTarget: { z: 0.28, y: -0.5 } });
    expect(leg.kneeForward).toBeGreaterThan(0);
    expect(leg.kneeX).toBeGreaterThanOrEqual(0);
    expect(leg.kneeX).toBeLessThanOrEqual(Math.PI);
    expect(Number.isFinite(leg.hipX)).toBe(true);
    expect(Number.isFinite(leg.footX)).toBe(true);
  });

  it('clamps unreachable and degenerate targets', () => {
    const far = solveTwoBoneLeg({ footTarget: { z: 10, y: -1 } });
    expect(far.clamped).toBe(true);
    expect(far.distance).toBeCloseTo(LEG_LENGTH, 4);
    expect(Number.isFinite(far.hipX)).toBe(true);
    const zero = solveTwoBoneLeg({ footTarget: { z: 0, y: 0 } });
    expect(zero.clamped).toBe(true);
    expect(Number.isFinite(zero.kneeX)).toBe(true);
    const tooShort = solveTwoBoneLeg({
      footTarget: { z: 0, y: -0.0001 },
      thighLength: 0.4,
      shinLength: 0.2,
    });
    expect(tooShort.clamped).toBe(true);
    expect(Number.isFinite(tooShort.footX)).toBe(true);
  });

  it('keeps the sole flat in stance and respects foot pitch', () => {
    const leg = solveTwoBoneLeg({ footTarget: { z: 0.05, y: -0.55 }, footPitch: 0 });
    expect(leg.hipX + leg.kneeX + leg.footX).toBeCloseTo(0, 6);
    const pitched = solveTwoBoneLeg({ footTarget: { z: 0.05, y: -0.55 }, footPitch: 0.2 });
    expect(pitched.footX - leg.footX).toBeCloseTo(0.2, 6);
  });
});

describe('gait pose', () => {
  it('swings legs in opposition and flexes the swing knee', () => {
    const pose = computeGaitPose({ phase: 0, speedNorm: 1 });
    expect(pose.hipL).toBeLessThan(0);
    expect(pose.hipR).toBeGreaterThan(0);
    expect(pose.kneeL).toBeGreaterThanOrEqual(0);
    expect(pose.kneeR).toBeGreaterThanOrEqual(0);
    const moving = computeGaitPose({ phase: 0.6, speedNorm: 1 });
    // Right leg is in its swing phase here (phase + PI), so it should flex more.
    expect(moving.kneeR).toBeGreaterThan(moving.kneeL);
    expect(moving.kneeR).toBeGreaterThan(0.2);
    finitePose(moving);
  });

  it('bends both knees and drops the hips when crouching', () => {
    const crouch = computeGaitPose({ phase: 0.8, speedNorm: 0.3, crouch: 1 });
    expect(crouch.bodyDrop).toBeGreaterThan(0.16);
    expect(crouch.kneeL).toBeGreaterThan(0.8);
    expect(crouch.kneeR).toBeGreaterThan(0.8);
    expect(crouch.hipL).toBeLessThan(-0.4);
    expect(crouch.hipR).toBeLessThan(-0.4);
    finitePose(crouch);
  });

  it('sits with bent knees and flat feet', () => {
    const seated = computeGaitPose({ seated: 1 });
    expect(seated.hipL).toBeCloseTo(-Math.PI / 2, 4);
    expect(seated.kneeL).toBeCloseTo(0.95, 4);
    expect(seated.footL).toBeCloseTo(0.62, 4);
    expect(seated.bodyDrop).toBeCloseTo(0, 4);
    finitePose(seated);
  });

  it('tucks knees in the air and bends knees when prone', () => {
    const air = computeGaitPose({ air: 1 });
    expect(air.kneeL).toBeGreaterThan(0.8);
    expect(air.kneeR).toBeGreaterThan(0.4);
    const prone = computeGaitPose({ prone: 1, phase: 1, speedNorm: 1 });
    expect(prone.kneeL).toBeGreaterThan(0.5);
    expect(prone.kneeR).toBeGreaterThan(0.5);
    finitePose(air);
    finitePose(prone);
  });

  it('disables bob with reduceMotion', () => {
    const normal = computeGaitPose({ phase: Math.PI / 2, speedNorm: 1 });
    const reduced = computeGaitPose({ phase: Math.PI / 2, speedNorm: 1, reduceMotion: true });
    expect(normal.bob).toBeGreaterThan(0);
    expect(reduced.bob).toBe(0);
  });

  it('stays finite across blended states', () => {
    for (let i = 0; i < 50; i++) {
      const pose = computeGaitPose({
        phase: i * 0.37,
        speedNorm: (i % 7) / 5,
        crouch: (i % 5) / 4,
        prone: (i % 3) / 2,
        seated: (i % 4) / 3,
        air: (i % 6) / 5,
        landSquash: (i % 2) * 0.8,
        reduceMotion: i % 2 === 0,
        idleClock: i * 0.2,
      });
      finitePose(pose);
      expect(Math.abs(pose.hipL)).toBeLessThan(4);
      expect(Math.abs(pose.kneeL)).toBeLessThan(4);
      expect(Math.abs(pose.armL)).toBeLessThan(4);
    }
  });
});
