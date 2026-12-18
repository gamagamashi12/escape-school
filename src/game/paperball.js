import { segmentIntersectsRect } from '../engine/collision.js';

export const PAPER_GRAVITY = 14;

export function stepPaperBall(ball, dt, tallCover = [], gravity = PAPER_GRAVITY) {
  const vy = ball.vy - gravity * dt;
  const nx = ball.x + ball.vx * dt;
  const nz = ball.z + ball.vz * dt;
  const ny = ball.y + vy * dt;
  const life = ball.life - dt;

  for (const r of tallCover) {
    if (r.top !== undefined && r.top <= Math.min(ball.y, ny)) continue;
    if (segmentIntersectsRect(ball.x, ball.z, nx, nz, r)) {
      return {
        ball: { ...ball, vx: 0, vy: 0, vz: 0, life: 0 },
        landed: true,
        x: ball.x,
        z: ball.z,
        hit: 'wall',
      };
    }
  }

  if (ny <= 0.08 || life <= 0) {
    return {
      ball: { ...ball, x: nx, y: Math.max(ny, 0.08), z: nz, vx: 0, vy: 0, vz: 0, life: 0 },
      landed: true,
      x: nx,
      z: nz,
      hit: ny <= 0.08 ? 'ground' : 'timeout',
    };
  }

  return {
    ball: { ...ball, x: nx, y: ny, z: nz, vy, life },
    landed: false,
    x: nx,
    z: nz,
    hit: null,
  };
}
