import { describe, it, expect } from 'vitest';
import { LEVELS } from './levels.js';
import { variantFor } from './variants.js';
import { computeLayout } from './layout.js';
import { gridFromColliders, findPath } from './navgrid.js';

function reachable(def, point) {
  const layout = computeLayout(def);
  const grid = gridFromColliders(def, layout.colliders);
  return !!findPath(grid, def.spawn, point);
}

function variantSeed(levelIndex, predicate) {
  for (let seed = 1; seed < 40; seed++) {
    const v = variantFor(LEVELS[levelIndex], seed);
    if (predicate(v)) return { seed, variant: v };
  }
  return null;
}

describe('level variants', () => {
  it('is deterministic per seed and level', () => {
    const a = variantFor(LEVELS[1], 123);
    const b = variantFor(LEVELS[1], 123);
    expect(a.npcs.map((n) => n.startWait)).toEqual(b.npcs.map((n) => n.startWait));
    expect(a.npcs.map((n) => n.startIndex)).toEqual(b.npcs.map((n) => n.startIndex));
  });

  it('keeps level geometry, spawn and exit unchanged', () => {
    const v = variantFor(LEVELS[0], 999);
    expect(v.floor).toEqual(LEVELS[0].floor);
    expect(v.walls).toEqual(LEVELS[0].walls);
    expect(v.props).toEqual(LEVELS[0].props);
    expect(v.spawn).toEqual(LEVELS[0].spawn);
    expect(v.exit).toEqual(LEVELS[0].exit);
  });

  it('changes patrol timing between seeds', () => {
    const a = variantFor(LEVELS[1], 1);
    const b = variantFor(LEVELS[1], 2);
    expect(a.npcs.map((n) => n.startWait)).not.toEqual(b.npcs.map((n) => n.startWait));
  });

  it('has a reachable alternate hallway exit', () => {
    const found = variantSeed(1, (v) => v.exit.x < 0);
    expect(found).not.toBeNull();
    expect(reachable(found.variant, found.variant.exit)).toBe(true);
    expect(found.variant.door.x).toBe(-30);
  });

  it('has a reachable alternate office keycard spot', () => {
    const found = variantSeed(2, (v) => v.keycard && v.keycard.x < 0);
    expect(found).not.toBeNull();
    expect(reachable(found.variant, found.variant.keycard)).toBe(true);
  });

  it('has reachable alternate principal key spots', () => {
    const found = variantSeed(5, (v) => v.pickups && v.pickups[0].x === -3.8);
    expect(found).not.toBeNull();
    for (const pickup of found.variant.pickups) {
      expect(reachable(found.variant, pickup)).toBe(true);
    }
  });
});
