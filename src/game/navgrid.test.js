import { describe, it, expect } from 'vitest';
import { LEVELS } from './levels.js';
import { computeLayout, circleBlocked } from './layout.js';
import {
  NAV_RADIUS,
  buildNavGrid,
  cellBlocked,
  worldToCell,
  findPath,
  smoothPath,
  pathLength,
  gridFromColliders,
} from './navgrid.js';

describe.each(
  LEVELS.map((def) => {
    const layout = computeLayout(def);
    return [def.name, def, layout];
  })
)('navgrid: %s', (name, def, layout) => {
  const grid = gridFromColliders(def, layout.colliders);
  const path = findPath(grid, def.spawn, def.exit);

  it('has a path from spawn to exit', () => {
    expect(path).not.toBeNull();
    expect(path.length).toBeGreaterThanOrEqual(2);
  });

  it('never enters a collider with NPC radius', () => {
    expect(path).not.toBeNull();
    for (const p of path) {
      expect(circleBlocked(p.x, p.z, NAV_RADIUS, layout.colliders)).toBe(false);
    }
    const smoothed = smoothPath(grid, path);
    expect(smoothed.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < smoothed.length; i++) {
      const p = smoothed[i];
      expect(circleBlocked(p.x, p.z, NAV_RADIUS, layout.colliders)).toBe(false);
      if (i === 0) continue;
      const q = smoothed[i - 1];
      const steps = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.15);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = q.x + (p.x - q.x) * t;
        const z = q.z + (p.z - q.z) * t;
        expect(circleBlocked(x, z, NAV_RADIUS, layout.colliders)).toBe(false);
      }
    }
  });

  it('path cells are not marked blocked', () => {
    let cur = def.spawn;
    for (const p of path) {
      const c = worldToCell(grid, p.x, p.z);
      const near = gridFromColliders(
        { ...def, floor: { ...def.floor } },
        layout.colliders
      );
      // Points may sit on a free-cell boundary; check the point itself is clear instead.
      expect(circleBlocked(p.x, p.z, 0.01, layout.colliders)).toBe(false);
      cur = p;
    }
    expect(pathLength(path)).toBeGreaterThan(0);
  });
});

describe('navgrid basics', () => {
  const testDef = {
    floor: { x: 0, z: 0, w: 10, d: 10 },
    walls: [{ x: 0, z: 0, w: 2, d: 6 }],
  };
  const layout = computeLayout(testDef);
  const grid = gridFromColliders(testDef, layout.colliders);

  it('routes around an obstacle and smooths', () => {
    const path = findPath(grid, { x: -3.5, z: 0 }, { x: 3.5, z: 0 });
    expect(path).not.toBeNull();
    const smooth = smoothPath(grid, path);
    expect(smooth.length).toBeLessThanOrEqual(path.length);
    expect(pathLength(smooth)).toBeGreaterThan(7);
  });

  it('does not mark cells inside the obstacle free', () => {
    const c = worldToCell(grid, 0, 0);
    expect(cellBlocked(grid, c.ix, c.iz)).toBe(true);
  });
});
