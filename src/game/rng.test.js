import { describe, it, expect } from 'vitest';
import { hashString, mulberry32, dailySeed } from './rng.js';

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = mulberry32(1234);
    const b = mulberry32(1234);
    const seqA = Array.from({ length: 5 }, () => a());
    const seqB = Array.from({ length: 5 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('changes with the seed', () => {
    expect(hashString('classroom')).not.toBe(hashString('hallway'));
    expect(dailySeed(new Date('2026-12-18T10:00:00'))).toBe(
      dailySeed(new Date('2026-12-18T22:00:00'))
    );
    expect(dailySeed(new Date('2026-12-18T10:00:00'))).not.toBe(
      dailySeed(new Date('2026-12-19T10:00:00'))
    );
  });
});
