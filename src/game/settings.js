export const DEFAULT_SETTINGS = {
  master: 0.8,
  music: 0.6,
  sfx: 0.8,
  sensitivity: 1,
  invertY: false,
  colorblindCones: false,
  shadows: 'high',
  reduceMotion: false,
  muted: false,
};

export const SETTINGS_KEY = 'voxel-school-escape-settings-v1';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function normalizeSettings(data) {
  const d = data || {};
  const num = (v, fallback, min = 0, max = 1) => {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : fallback;
  };
  return {
    master: num(d.master, DEFAULT_SETTINGS.master),
    music: num(d.music, DEFAULT_SETTINGS.music),
    sfx: num(d.sfx, DEFAULT_SETTINGS.sfx),
    sensitivity: num(d.sensitivity, DEFAULT_SETTINGS.sensitivity, 0.3, 2.5),
    invertY: !!d.invertY,
    colorblindCones: !!d.colorblindCones,
    shadows: ['off', 'low', 'high'].includes(d.shadows) ? d.shadows : DEFAULT_SETTINGS.shadows,
    reduceMotion: !!d.reduceMotion,
    muted: !!d.muted,
  };
}

export function loadSettings(storage) {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(storage, settings) {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
  } catch {
    // Storage may be unavailable.
  }
}
