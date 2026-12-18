import { describe, it, expect } from 'vitest';
import {
  moveCircle,
  resolveCircle,
  segmentIntersectsRect,
  rayRectDistance,
  raycastRects,
} from './collision.js';

const wall = { x: 0, z: 0, w: 2, d: 2 };

describe('circle collision', () => {
  it('pushes a circle out of a rect', () => {
    const res = resolveCircle(1.1, 0, 0.35, [wall]);
    expect(res.x).toBeCloseTo(1.35, 5);
    expect(res.z).toBeCloseTo(0, 5);
  });

  it('does not move a circle that is clear of rects', () => {
    const res = moveCircle(5, 5, 0.1, 0.1, 0.35, [wall]);
    expect(res.x).toBeCloseTo(5.1, 5);
    expect(res.z).toBeCloseTo(5.1, 5);
  });

  it('stops at a wall and keeps tangential motion (slide)', () => {
    // Move diagonally into the right side of the wall.
    const res = moveCircle(1.5, 0, -0.4, 0.4, 0.35, [wall]);
    expect(res.x).toBeCloseTo(1.35, 5);
    expect(res.z).toBeCloseTo(0.4, 5);
  });

  it('never penetrates a wall while pushing straight into it', () => {
    let x = 3;
    let z = 0;
    for (let i = 0; i < 40; i++) {
      const res = moveCircle(x, z, -0.1, 0, 0.35, [wall]);
      x = res.x;
      z = res.z;
    }
    expect(x).toBeCloseTo(1.35, 5);
    expect(z).toBeCloseTo(0, 5);
  });

  it('slides around a corner instead of passing through', () => {
    let x = 3;
    let z = 0;
    for (let i = 0; i < 80; i++) {
      const res = moveCircle(x, z, -0.1, 0.04, 0.35, [wall]);
      // At every step, the circle must stay outside the rect.
      const nx = Math.max(-1, Math.min(x, 1));
      const nz = Math.max(-1, Math.min(z, 1));
      expect(Math.hypot(x - nx, z - nz)).toBeGreaterThanOrEqual(0.35 - 1e-6);
      x = res.x;
      z = res.z;
    }
    expect(z).toBeGreaterThan(1);
    expect(x).toBeLessThan(1);
  });
});

describe('line of sight', () => {
  it('detects a segment crossing a rect', () => {
    expect(segmentIntersectsRect(-3, 0, 3, 0, wall)).toBe(true);
  });

  it('ignores a segment that misses the rect', () => {
    expect(segmentIntersectsRect(-3, 3, 3, 3, wall)).toBe(false);
  });

  it('ignores a segment that stops short of the rect', () => {
    expect(segmentIntersectsRect(-3, 0, -2, 0, wall)).toBe(false);
  });
});

describe('ray casting', () => {
  it('returns distance to a rect along the ray', () => {
    const d = rayRectDistance(0, 0, 1, 0, { x: 5, z: 0, w: 1, d: 1 }, 20);
    expect(d).toBeCloseTo(4.5, 5);
  });

  it('returns Infinity when the ray misses', () => {
    const d = rayRectDistance(0, 0, 1, 0, { x: 5, z: 5, w: 1, d: 1 }, 20);
    expect(d).toBe(Infinity);
  });

  it('ignores rects that contain the ray origin', () => {
    const d = rayRectDistance(0, 0, 1, 0, { x: 0, z: 0, w: 2, d: 2 }, 20);
    expect(d).toBe(Infinity);
  });

  it('raycastRects picks the nearest hit', () => {
    const rects = [
      { x: 8, z: 0, w: 1, d: 2 },
      { x: 4, z: 0, w: 1, d: 2 },
    ];
    expect(raycastRects(0, 0, 1, 0, 20, rects)).toBeCloseTo(3.5, 5);
  });
});
