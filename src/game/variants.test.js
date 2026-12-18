import { describe, it, expect } from 'vitest';
import { LEVELS } from './levels.js';
import { variantFor } from './variants.js';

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
});
