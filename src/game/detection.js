import { segmentIntersectsRect } from '../engine/collision.js';

export function inVisionCone(ox, oz, yaw, tx, tz, range, halfFov) {
  const dx = tx - ox;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dz);
  if (dist > range) return false;
  if (dist < 0.95) return true;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const dot = (dx * fx + dz * fz) / dist;
  return dot >= Math.cos(halfFov);
}

export function hasLineOfSight(ox, oz, tx, tz, tallCover, lowCover, sneaking) {
  for (const r of tallCover) {
    if (segmentIntersectsRect(ox, oz, tx, tz, r)) return false;
  }
  if (sneaking) {
    for (const r of lowCover) {
      if (segmentIntersectsRect(ox, oz, tx, tz, r)) return false;
    }
  }
  return true;
}

export function sensePlayer({
  observer,
  target,
  tallCover,
  lowCover,
  sneaking,
  hidden = false,
  range,
  halfFov,
}) {
  const dx = target.x - observer.x;
  const dz = target.z - observer.z;
  const dist = Math.hypot(dx, dz);
  if (hidden) return { visible: false, dist };
  if (!inVisionCone(observer.x, observer.z, observer.yaw, target.x, target.z, range, halfFov)) {
    return { visible: false, dist };
  }
  const visible = hasLineOfSight(observer.x, observer.z, target.x, target.z, tallCover, lowCover, sneaking);
  return { visible, dist };
}

export function stepSuspicion(current, { visible, dist, range, sneaking, rateMult = 1 }, dt) {
  if (visible) {
    const proximity = Math.min(1, Math.max(0, 1 - dist / range));
    const rate = (0.95 + 1.25 * proximity) * (sneaking ? 0.5 : 1) * rateMult;
    return Math.min(1, current + rate * dt);
  }
  return Math.max(0, current - 0.55 * dt);
}
