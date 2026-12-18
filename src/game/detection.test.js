import { describe, it, expect } from 'vitest';
import { inVisionCone, hasLineOfSight, sensePlayer, stepSuspicion } from './detection.js';

const observer = { x: 0, z: 0, yaw: 0 }; // facing +Z
const target = (x, z) => ({ x, z });

describe('vision cone', () => {
  it('sees straight ahead within range', () => {
    expect(inVisionCone(0, 0, 0, 0, 5, 8, 0.7)).toBe(true);
  });

  it('does not see behind', () => {
    expect(inVisionCone(0, 0, 0, 0, -5, 8, 0.7)).toBe(false);
  });

  it('does not see out of range', () => {
    expect(inVisionCone(0, 0, 0, 0, 9, 8, 0.7)).toBe(false);
  });

  it('does not see outside the FOV angle', () => {
    // 45 degrees off axis, halfFov = 30 degrees
    expect(inVisionCone(0, 0, 0, 5, 5, 12, Math.PI / 6)).toBe(false);
  });

  it('notices someone touching the observer regardless of angle', () => {
    expect(inVisionCone(0, 0, 0, 0, -0.5, 8, 0.3)).toBe(true);
  });
});

describe('line of sight and cover', () => {
  const tall = [{ x: 0, z: 2, w: 1, d: 1 }];
  const low = [{ x: 0, z: 2, w: 1, d: 1 }];

  it('tall cover blocks sight', () => {
    expect(hasLineOfSight(0, 0, 0, 4, tall, [], false)).toBe(false);
  });

  it('low cover does not block a standing player', () => {
    expect(hasLineOfSight(0, 0, 0, 4, [], low, false)).toBe(true);
  });

  it('low cover blocks a sneaking player', () => {
    expect(hasLineOfSight(0, 0, 0, 4, [], low, true)).toBe(false);
  });

  it('clear line of sight passes', () => {
    expect(hasLineOfSight(0, 0, 5, 4, tall, low, true)).toBe(true);
  });

  it('sensePlayer reports hidden behind low cover while sneaking', () => {
    const res = sensePlayer({
      observer,
      target: target(0, 4),
      tallCover: [],
      lowCover: low,
      sneaking: true,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(false);
    expect(res.dist).toBeCloseTo(4);
  });

  it('sensePlayer ignores a hidden (still seated) player', () => {
    const res = sensePlayer({
      observer,
      target: target(0, 4),
      tallCover: [],
      lowCover: [],
      sneaking: false,
      hidden: true,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(false);
    expect(res.dist).toBeCloseTo(4);
  });

  it('sensePlayer reports visible when standing behind low cover', () => {
    const res = sensePlayer({
      observer,
      target: target(0, 4),
      tallCover: [],
      lowCover: low,
      sneaking: false,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(true);
  });

  it('standing on a tall cabinet in the open is visible', () => {
    const cabinet = { x: 0, z: 4, w: 1, d: 1, top: 2.0 };
    const res = sensePlayer({
      observer,
      target: { x: 0, z: 4, y: 2.0 },
      tallCover: [cabinet],
      lowCover: [],
      sneaking: false,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(true);
  });

  it('standing on a desk while sneaking is visible', () => {
    const desk = { x: 0, z: 4, w: 1, d: 1, top: 0.9 };
    const res = sensePlayer({
      observer,
      target: { x: 0, z: 4, y: 0.9 },
      tallCover: [],
      lowCover: [desk],
      sneaking: true,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(true);
  });

  it('crawling under a desk is still hidden', () => {
    const desk = { x: 0, z: 4, w: 1, d: 1, top: 0.9 };
    const res = sensePlayer({
      observer,
      target: { x: 0, z: 4, y: 0 },
      tallCover: [],
      lowCover: [desk],
      sneaking: true,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(false);
  });

  it('standing behind a tall cabinet is still hidden', () => {
    const cabinet = { x: 0, z: 2, w: 1, d: 1, top: 2.3 };
    const res = sensePlayer({
      observer,
      target: { x: 0, z: 4, y: 0 },
      tallCover: [cabinet],
      lowCover: [],
      sneaking: false,
      range: 8,
      halfFov: 0.8,
    });
    expect(res.visible).toBe(false);
  });

  it('elevation extends the effective spotting range', () => {
    const ground = sensePlayer({
      observer,
      target: { x: 0, z: 9, y: 0 },
      tallCover: [],
      lowCover: [],
      sneaking: false,
      range: 8,
      halfFov: 0.8,
    });
    const elevated = sensePlayer({
      observer,
      target: { x: 0, z: 9, y: 2 },
      tallCover: [],
      lowCover: [],
      sneaking: false,
      range: 8,
      halfFov: 0.8,
    });
    expect(ground.visible).toBe(false);
    expect(elevated.visible).toBe(true);
  });
});

describe('suspicion meter', () => {
  it('fills while visible', () => {
    const next = stepSuspicion(0, { visible: true, dist: 2, range: 8, sneaking: false }, 0.5);
    expect(next).toBeGreaterThan(0.5);
    expect(next).toBeLessThanOrEqual(1);
  });

  it('fills slower when sneaking', () => {
    const standing = stepSuspicion(0, { visible: true, dist: 2, range: 8, sneaking: false }, 0.5);
    const sneaking = stepSuspicion(0, { visible: true, dist: 2, range: 8, sneaking: true }, 0.5);
    expect(sneaking).toBeLessThan(standing);
    expect(sneaking).toBeGreaterThan(0);
  });

  it('fills faster when closer', () => {
    const near = stepSuspicion(0, { visible: true, dist: 1, range: 8, sneaking: false }, 0.5);
    const far = stepSuspicion(0, { visible: true, dist: 7, range: 8, sneaking: false }, 0.5);
    expect(near).toBeGreaterThan(far);
  });

  it('decays while unseen and never goes below zero', () => {
    const next = stepSuspicion(0.3, { visible: false, dist: 2, range: 8, sneaking: false }, 0.2);
    expect(next).toBeCloseTo(0.19, 5);
    expect(stepSuspicion(0.05, { visible: false, dist: 2, range: 8, sneaking: false }, 1)).toBe(0);
  });

  it('caps at 1', () => {
    const next = stepSuspicion(0.99, { visible: true, dist: 0.5, range: 8, sneaking: false }, 1);
    expect(next).toBe(1);
  });

  it('fills faster with a rate multiplier (boss)', () => {
    const normal = stepSuspicion(0, { visible: true, dist: 3, range: 8, sneaking: false }, 0.3);
    const boss = stepSuspicion(
      0,
      { visible: true, dist: 3, range: 8, sneaking: false, rateMult: 2 },
      0.3
    );
    expect(boss).toBeGreaterThan(normal);
    expect(boss).toBeLessThanOrEqual(1);
  });
});
