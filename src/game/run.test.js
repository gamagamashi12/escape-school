import { describe, it, expect } from 'vitest';
import { rankFor, isBetterRank, formatTime, normalizeProgress, medalsFor } from './run.js';

describe('run ranking', () => {
  it('awards S only for a clean fast run', () => {
    expect(rankFor({ time: 300, caught: 0, restarts: 0 })).toBe('S');
    expect(rankFor({ time: 300, caught: 1, restarts: 0 })).toBe('A');
  });

  it('counts restarts and catches against the rank', () => {
    expect(rankFor({ time: 410, caught: 0, restarts: 0 })).toBe('S');
    expect(rankFor({ time: 410, caught: 0, restarts: 2 })).toBe('A');
    expect(rankFor({ time: 700, caught: 1, restarts: 3 })).toBe('C');
  });

  it('practice runs earn no rank', () => {
    expect(rankFor({ time: 60, caught: 0, restarts: 0, practice: true })).toBeNull();
  });

  it('compares ranks correctly', () => {
    expect(isBetterRank('S', 'A')).toBe(true);
    expect(isBetterRank('B', 'A')).toBe(false);
    expect(isBetterRank('A', null)).toBe(true);
  });
});

describe('medals', () => {
  it('awards style medals from run stats', () => {
    const medals = medalsFor({
      maxSuspicion: 0.4,
      rewards: {},
      gameTime: 300,
      usedHallPass: false,
      caught: 0,
    });
    expect(medals).toContain('Ghost');
    expect(medals).toContain('Purist');
    expect(medals).toContain('Speedrunner');
    expect(medals).toContain('Untouchable');
  });

  it('withholds medals for a messy run', () => {
    const medals = medalsFor({
      maxSuspicion: 1,
      rewards: { swift: 2 },
      gameTime: 900,
      usedHallPass: true,
      caught: 2,
    });
    expect(medals).toEqual([]);
  });
});

describe('progress and formatting', () => {
  it('normalizes v1-style progress without best fields', () => {
    expect(normalizeProgress({ unlocked: 4 })).toEqual({
      unlocked: 4,
      bestRank: null,
      bestTime: null,
    });
  });

  it('keeps valid best rank and time', () => {
    expect(normalizeProgress({ unlocked: 9, bestRank: 'S', bestTime: 321.4 })).toEqual({
      unlocked: 6,
      bestRank: 'S',
      bestTime: 321.4,
    });
  });

  it('formats times', () => {
    expect(formatTime(45)).toBe('45s');
    expect(formatTime(125)).toBe('2:05');
  });
});
