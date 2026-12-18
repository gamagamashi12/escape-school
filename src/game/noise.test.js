import { describe, it, expect } from 'vitest';
import { NOISE, movementNoiseRadius, makeNoise, hearsNoise } from './noise.js';

describe('noise', () => {
  it('running is louder than walking and sneaking is silent', () => {
    expect(movementNoiseRadius({ speed: 4.3 })).toBe(NOISE.run);
    expect(movementNoiseRadius({ speed: 2.0 })).toBe(NOISE.walk);
    expect(movementNoiseRadius({ speed: 4.3, sneaking: true })).toBe(0);
    expect(movementNoiseRadius({ speed: 1.2, prone: true })).toBe(0);
  });

  it('only hears noises within path distance', () => {
    const noise = makeNoise(0, 0, NOISE.land);
    expect(hearsNoise(noise, 3.9)).toBe(true);
    expect(hearsNoise(noise, 4.1)).toBe(false);
  });
});
