import { describe, it, expect } from 'vitest';
import { stepPaperBall } from './paperball.js';

const ball = (overrides = {}) => ({
  x: 0,
  y: 1.05,
  z: 0,
  vx: 8.5,
  vy: 2.4,
  vz: 0,
  life: 1.2,
  ...overrides,
});

describe('paper ball', () => {
  it('lands on the ground and reports the landing point', () => {
    let b = ball();
    let result;
    for (let i = 0; i < 120 && !result?.landed; i++) {
      result = stepPaperBall(b, 1 / 60, []);
      b = result.ball;
    }
    expect(result.landed).toBe(true);
    expect(result.hit).toBe('ground');
    expect(result.x).toBeGreaterThan(1);
  });

  it('stops when a tall cover rectangle is in the way', () => {
    const wall = { x: 1.5, z: 0, w: 0.5, d: 2, top: 3.2 };
    const r = stepPaperBall(ball(), 0.25, [wall]);
    expect(r.landed).toBe(true);
    expect(r.hit).toBe('wall');
    expect(r.x).toBeLessThanOrEqual(1.3);
  });

  it('lands immediately when it reaches the ground', () => {
    const r = stepPaperBall(ball({ y: 0.05, vy: -1, vx: 0 }), 0.05, []);
    expect(r.landed).toBe(true);
    expect(r.hit).toBe('ground');
  });
});
