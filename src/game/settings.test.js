import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings, loadSettings, saveSettings } from './settings.js';

describe('settings', () => {
  it('fills missing values with defaults and clamps ranges', () => {
    const s = normalizeSettings({ master: 5, sfx: -2, sensitivity: 99, shadows: 'ultra' });
    expect(s.master).toBe(1);
    expect(s.sfx).toBe(0);
    expect(s.sensitivity).toBe(2.5);
    expect(s.shadows).toBe(DEFAULT_SETTINGS.shadows);
    expect(s.invertY).toBe(false);
  });

  it('persists and reloads settings', () => {
    const store = new Map();
    const storage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    };
    const saved = { ...DEFAULT_SETTINGS, music: 0.2, colorblindCones: true, shadows: 'off' };
    saveSettings(storage, saved);
    const loaded = loadSettings(storage);
    expect(loaded.music).toBe(0.2);
    expect(loaded.colorblindCones).toBe(true);
    expect(loaded.shadows).toBe('off');
  });

  it('survives corrupt storage', () => {
    const storage = { getItem: () => '{bad json' };
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });
});
