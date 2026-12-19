import { describe, it, expect } from 'vitest';
import { PLAYERS, playerById, playerMods, statChips, DEFAULT_MODS } from './characters.js';
import { createRun, addReward, rewardSpeedMult, rewardDetectMult, rewardRangeMult } from './rewards.js';

describe('playable characters', () => {
  it('ships the five starting students with unique names', () => {
    expect(PLAYERS.map((p) => p.id)).toEqual(['boy', 'girl', 'nerd', 'sports', 'emo']);
    expect(PLAYERS.length).toBeGreaterThanOrEqual(5);
    const names = new Set(PLAYERS.map((p) => p.name));
    expect(names.size).toBe(PLAYERS.length);
    const types = PLAYERS.map((p) => p.type);
    expect(types).toEqual(['Boy', 'Girl', 'Nerd', 'Sports', 'Emo']);
  });

  it('gives every student a year level, strength and palette', () => {
    for (const p of PLAYERS) {
      expect(p.year).toMatch(/^Year \d+$/);
      expect(p.goodAt.length).toBeGreaterThan(2);
      expect(p.goodAtDesc.length).toBeGreaterThan(5);
      for (const key of ['skin', 'hair', 'top', 'bottom', 'shoes']) {
        expect(p.palette[key]).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('keeps the current boy as the baseline palette', () => {
    const boy = playerById('boy');
    expect(boy.palette).toMatchObject({
      skin: '#f0c08a',
      hair: '#3a2a20',
      top: '#2f7de1',
      bottom: '#2b3550',
      shoes: '#f0f0f0',
      backpack: '#ff7a3d',
    });
    expect(playerMods(boy).speed).toBe(1);
    expect(playerMods(boy).sneak).toBe(1);
  });

  it('normalizes modifiers with safe defaults', () => {
    expect(playerMods(null)).toEqual(DEFAULT_MODS);
    expect(playerMods({ stats: { speed: 0, sneak: -2, jump: 1.2 } })).toMatchObject({
      speed: 1,
      sneak: 1,
      jump: 1.2,
      noise: 1,
      detect: 1,
      range: 1,
    });
    expect(playerById('missing').id).toBe('boy');
  });

  it('gives each student a distinct mechanical edge', () => {
    const signatures = PLAYERS.map((p) => JSON.stringify(playerMods(p)));
    expect(new Set(signatures).size).toBe(PLAYERS.length);
    for (const p of PLAYERS) {
      const mods = playerMods(p);
      for (const value of Object.values(mods)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
      }
    }
  });

  it('describes stat modifiers as readable chips', () => {
    expect(statChips(playerById('girl'))).toContain('SNEAK +18%');
    expect(statChips(playerById('girl'))).toContain('QUIET 25%');
    expect(statChips(playerById('nerd'))).toContain('SUSPICION -18%');
    expect(statChips(playerById('sports'))).toContain('SPEED +12%');
    expect(statChips(playerById('sports'))).toContain('LOUD 20%');
    expect(statChips(playerById('emo'))).toContain('TEACHER SIGHT -14%');
    expect(statChips(playerById('boy'))).toContain('JUMP +10%');
  });

  it('stacks cleanly with reward multipliers without making anyone slower than baseline at sneaking', () => {
    const run = createRun({ seed: 1 });
    addReward(run, 'swift');
    addReward(run, 'ghost');
    addReward(run, 'scout');
    for (const p of PLAYERS) {
      const mods = playerMods(p);
      const speed = rewardSpeedMult(run) * mods.speed;
      const detect = rewardDetectMult(run) * mods.detect;
      const range = rewardRangeMult(run) * mods.range;
      expect(speed).toBeGreaterThan(0);
      expect(detect).toBeGreaterThan(0);
      expect(detect).toBeLessThan(1);
      expect(range).toBeGreaterThan(0);
      expect(range).toBeLessThan(1);
      expect(mods.sneak).toBeGreaterThanOrEqual(1);
      expect(mods.jump).toBeGreaterThanOrEqual(1);
    }
  });
});
