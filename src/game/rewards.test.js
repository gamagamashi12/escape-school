import { describe, it, expect } from 'vitest';
import {
  REWARDS,
  createRun,
  chooseRewards,
  addReward,
  rewardSpeedMult,
  rewardDetectMult,
  rewardRangeMult,
  rewardGrace,
  hasPaper,
  paperCooldown,
} from './rewards.js';

describe('rewards', () => {
  it('offers three unique valid choices', () => {
    const choices = chooseRewards({}, 3, () => 0.42);
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    for (const id of choices) expect(REWARDS[id]).toBeTruthy();
  });

  it('prefers unowned rewards when filling the choices', () => {
    const choices = chooseRewards({ swift: 1, ghost: 1 }, 3, () => 0.1);
    const unowned = choices.filter((id) => id !== 'swift' && id !== 'ghost');
    expect(unowned.length).toBeGreaterThanOrEqual(2);
  });

  it('stacks movement, detection, range and grace modifiers', () => {
    const run = createRun();
    addReward(run, 'swift');
    addReward(run, 'swift');
    addReward(run, 'ghost');
    addReward(run, 'scout');
    addReward(run, 'headstart');
    addReward(run, 'headstart');
    expect(rewardSpeedMult(run)).toBeCloseTo(1.24);
    expect(rewardDetectMult(run)).toBeCloseTo(0.82);
    expect(rewardRangeMult(run)).toBeCloseTo(0.9);
    expect(rewardGrace(run)).toBeCloseTo(4.5);
  });

  it('unlocks the paper ball and shortens its cooldown with stacks', () => {
    const run = createRun();
    expect(hasPaper(run)).toBe(false);
    addReward(run, 'paper');
    expect(hasPaper(run)).toBe(true);
    const first = paperCooldown(run);
    addReward(run, 'paper');
    expect(paperCooldown(run)).toBeLessThan(first);
  });
});
