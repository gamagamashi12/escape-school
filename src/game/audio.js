let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let duckGain = null;

const volumes = { master: 0.8, sfx: 0.8, music: 0.6, muted: false };

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

function ensureGraph() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  duckGain = ctx.createGain();
  duckGain.connect(master);
  musicBus = ctx.createGain();
  musicBus.connect(duckGain);
  sfxBus = ctx.createGain();
  sfxBus.connect(master);
  applyVolumes(0.02);
  return ctx;
}

function applyVolumes(ramp = 0.03) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const set = (node, value) => {
    node.gain.cancelScheduledValues(t);
    node.gain.setTargetAtTime(value, t, ramp);
  };
  set(master, volumes.muted ? 0 : volumes.master);
  set(sfxBus, volumes.sfx);
  set(musicBus, volumes.music);
}

export function initAudio() {
  const c = ensureGraph();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  return c;
}

export function getAudioContext() {
  return ctx;
}

export function getBuses() {
  return { ctx, master, sfxBus, musicBus, duckGain };
}

export function setVolumes(next = {}) {
  if ('master' in next) volumes.master = clamp01(next.master);
  if ('sfx' in next) volumes.sfx = clamp01(next.sfx);
  if ('music' in next) volumes.music = clamp01(next.music);
  if ('muted' in next) volumes.muted = !!next.muted;
  applyVolumes(0.04);
}

export function setSfxVolume(v) {
  volumes.sfx = clamp01(v);
  applyVolumes(0.03);
}

function tone(freq, dur, type = 'square', gain = 0.05, delay = 0, slideTo = 0, volume = 1) {
  const c = ensureGraph();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  const level = Math.max(0.0001, gain * volume);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(level, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(sfxBus || c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name, volume = 1) {
  try {
    switch (name) {
      case 'ui':
        tone(520, 0.06, 'square', 0.035, 0, 0, volume);
        break;
      case 'pickup':
        tone(660, 0.08, 'square', 0.05, 0, 0, volume);
        tone(990, 0.12, 'square', 0.05, 0.08, 0, volume);
        break;
      case 'land':
        tone(170, 0.07, 'triangle', 0.06, 0, 0, volume);
        tone(85, 0.11, 'sine', 0.045, 0.01, 0, volume);
        break;
      case 'alert':
        tone(880, 0.07, 'square', 0.05, 0, 1250, volume);
        break;
      case 'step':
        tone(150, 0.035, 'triangle', 0.035, 0, 0, volume);
        break;
      case 'ring':
        tone(1200, 0.05, 'sine', 0.05, 0, 0, volume);
        tone(1500, 0.05, 'sine', 0.045, 0.09, 0, volume);
        break;
      case 'heartbeat':
        tone(62, 0.09, 'sine', 0.08, 0, 48, volume);
        tone(54, 0.11, 'sine', 0.06, 0.13, 42, volume);
        break;
      case 'caught':
        tone(420, 0.16, 'sawtooth', 0.06, 0, 0, volume);
        tone(310, 0.16, 'sawtooth', 0.06, 0.15, 0, volume);
        tone(200, 0.3, 'sawtooth', 0.06, 0.3, 0, volume);
        break;
      case 'complete':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.13, 'square', 0.045, i * 0.1, 0, volume));
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'square', 0.05, i * 0.12, 0, volume));
        break;
      default:
        break;
    }
  } catch {
    // Audio is optional; ignore playback failures.
  }
}

export function bark(pitch = 320) {
  try {
    const base = 220 + pitch * 28;
    tone(base, 0.055, 'square', 0.045);
    tone(base * 1.22, 0.06, 'square', 0.04, 0.06);
  } catch {
    // Ignore playback failures.
  }
}
