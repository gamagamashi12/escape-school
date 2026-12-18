import { getBuses } from './audio.js';

const NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

function noteToFreq(note) {
  if (!note || note === '.') return 0;
  const m = /^([A-G]#?)(-?\d)$/.exec(note);
  if (!m) return 0;
  const midi = 12 * (Number(m[2]) + 1) + NOTE_INDEX[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const p = (s) => s.trim().split(/\s+/);
const BASS = p('D2 . F2 . G#2 . A2 . D2 . F2 . C3 . A2 G#2');
const VIBES = p(
  '. . D4 F4 . A4 . . G#4 . A4 . . . F4 . . . D4 F4 . A4 C5 . A#4 . A4 . G#4 . A4 .'
);
const BRUSH8 = p('. x X x . x X x');
const KICK8 = p('X . . . X . . .');
const STAB8 = p('. . . . . . . D4');
const CLOCK8 = p('x . . . x . . .');
const SNARE8 = p('X . x x X . x x');
const TYPE8 = p('x . x x . x x .');
const BELL32 = p('. . . . . . . . . . . . . . . . D5 . . . . . . . . . . . . . .');
const DRONE8 = p('D2 . . . . . . .');
const CHASE_PERC = p('X x x x X x x x X x x x X x x x');
const UP = (pat) =>
  pat.map((n) => (n === '.' ? '.' : n.replace(/(\d)$/, (d) => String(Number(d) + 1))));
const CHASE_BASS = UP(BASS);
const MAJOR_MAP = { F: 'F#', 'G#': 'G', 'A#': 'B', C: 'C#' };
const majorize = (pat) =>
  pat.map((n) => {
    if (n === '.') return '.';
    const m = /^([A-G]#?)(-?\d)$/.exec(n);
    return m ? (MAJOR_MAP[m[1]] || m[1]) + m[2] : n;
  });
const VIBES_MAJOR = majorize(VIBES);

const CORE = [
  { voice: 'bass', pattern: BASS, layer: 0 },
  { voice: 'brush', pattern: BRUSH8, layer: 0 },
  { voice: 'vibes', pattern: VIBES, layer: 1 },
  { voice: 'kick', pattern: KICK8, layer: 1 },
  { voice: 'stab', pattern: STAB8, layer: 2 },
  { voice: 'organ', pattern: VIBES, layer: 2, gain: 0.28, transpose: 12 },
  { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
  { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
  { voice: 'kick', pattern: CHASE_PERC, layer: 3, gain: 0.55 },
];

const THEMES = {
  menu: {
    bpm: 96,
    swing: 0.55,
    voices: [
      { voice: 'vibes', pattern: VIBES, layer: 0, gain: 0.8 },
      { voice: 'clock', pattern: CLOCK8, layer: 0, gain: 0.7 },
      { voice: 'bell', pattern: BELL32, layer: 0, gain: 0.55 },
    ],
    gains: [0.85, 0, 0, 0],
  },
  classroom: {
    bpm: 90,
    swing: 0.58,
    voices: [
      { voice: 'clock', pattern: CLOCK8, layer: 0, gain: 0.9 },
      { voice: 'bass', pattern: BASS, layer: 0, gain: 0.4 },
      { voice: 'vibes', pattern: VIBES, layer: 1, gain: 0.7 },
      { voice: 'kick', pattern: KICK8, layer: 1, gain: 0.8 },
      { voice: 'stab', pattern: STAB8, layer: 2 },
      { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
      { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
    ],
  },
  hallway: { bpm: 108, swing: 0.6, voices: CORE },
  office: {
    bpm: 112,
    swing: 0.6,
    voices: [
      { voice: 'bass', pattern: BASS, layer: 0 },
      { voice: 'type', pattern: TYPE8, layer: 0, gain: 0.9 },
      { voice: 'brush', pattern: BRUSH8, layer: 0, gain: 0.5 },
      { voice: 'vibes', pattern: VIBES, layer: 1 },
      { voice: 'kick', pattern: KICK8, layer: 1 },
      { voice: 'stab', pattern: STAB8, layer: 2 },
      { voice: 'bell', pattern: BELL32, layer: 2, gain: 0.4, transpose: 12 },
      { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
      { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
      { voice: 'kick', pattern: CHASE_PERC, layer: 3, gain: 0.55 },
    ],
  },
  library: {
    bpm: 100,
    swing: 0.58,
    gain: 0.55,
    voices: [
      { voice: 'bass', pattern: BASS, layer: 0, gain: 0.5 },
      { voice: 'brush', pattern: BRUSH8, layer: 0, gain: 0.8 },
      { voice: 'vibes', pattern: VIBES, layer: 1, gain: 0.65 },
      { voice: 'kick', pattern: KICK8, layer: 1, gain: 0.5 },
      { voice: 'stab', pattern: STAB8, layer: 2, gain: 0.5 },
      { voice: 'snare', pattern: SNARE8, layer: 2, gain: 0.55 },
      { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
      { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
    ],
  },
  gym: {
    bpm: 116,
    swing: 0.6,
    voices: [
      { voice: 'bass', pattern: BASS, layer: 0 },
      { voice: 'snare', pattern: SNARE8, layer: 0, gain: 0.9 },
      { voice: 'vibes', pattern: VIBES, layer: 1 },
      { voice: 'kick', pattern: KICK8, layer: 1 },
      { voice: 'stab', pattern: STAB8, layer: 2, gain: 1.15 },
      { voice: 'organ', pattern: VIBES, layer: 2, gain: 0.22, transpose: 12 },
      { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
      { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
      { voice: 'kick', pattern: CHASE_PERC, layer: 3, gain: 0.55 },
    ],
  },
  principal: {
    bpm: 92,
    swing: 0.55,
    voices: [
      { voice: 'organ', pattern: VIBES, layer: 0, gain: 0.85 },
      { voice: 'organ', pattern: DRONE8, layer: 0, gain: 0.55 },
      { voice: 'clock', pattern: CLOCK8, layer: 0, gain: 0.4 },
      { voice: 'vibes', pattern: VIBES, layer: 1, gain: 0.4 },
      { voice: 'stab', pattern: STAB8, layer: 2, gain: 0.9 },
      { voice: 'organ', pattern: STAB8, layer: 2, gain: 0.6, transpose: 12 },
      { voice: 'bass', pattern: CHASE_BASS, layer: 3 },
      { voice: 'snare', pattern: CHASE_PERC, layer: 3 },
      { voice: 'kick', pattern: CHASE_PERC, layer: 3, gain: 0.6 },
      { voice: 'stab', pattern: STAB8, layer: 3, gain: 0.8, transpose: 12 },
    ],
  },
  results: {
    bpm: 108,
    swing: 0.58,
    voices: [
      { voice: 'vibes', pattern: VIBES_MAJOR, layer: 0, gain: 0.8 },
      { voice: 'marimba', pattern: VIBES_MAJOR, layer: 0, gain: 0.35 },
      { voice: 'bell', pattern: BELL32, layer: 0, gain: 0.55 },
      { voice: 'clock', pattern: CLOCK8, layer: 0, gain: 0.35 },
    ],
    gains: [0.85, 0, 0, 0],
  },
};

let noiseBuffer = null;

function getNoise(c) {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(c.sampleRate * 1.5);
  const buf = c.createBuffer(1, length, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

function noiseSource(c, t, dur) {
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  src.loop = true;
  src.start(t);
  src.stop(t + dur + 0.05);
  return src;
}

function addOsc(c, type, freq, t, dur, dest, detune = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  o.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

function makeEnv(c, t, attack, decay, peak, dest) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dest);
  return g;
}

function vPizzBass(c, dest, f, t, vel) {
  const out = makeEnv(c, t, 0.005, 0.18, 0.5 * vel, dest);
  const filt = c.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 900;
  filt.connect(out);
  addOsc(c, 'triangle', f, t, 0.22, filt);
  const g = c.createGain();
  g.gain.value = 0.25;
  g.connect(filt);
  addOsc(c, 'sine', f * 2, t, 0.2, g);
}

function vVibes(c, dest, f, t, vel, short = false) {
  const decay = short ? 0.35 : 1.2;
  const out = makeEnv(c, t, 0.008, decay, 0.3 * vel, dest);
  addOsc(c, 'sine', f, t, decay + 0.02, out);
  const h = c.createGain();
  h.gain.value = 0.125;
  h.connect(out);
  addOsc(c, 'sine', f * 4, t, Math.min(1, decay), h);
  if (!short) {
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.5;
    const lg = c.createGain();
    lg.gain.value = 0.05;
    lfo.connect(lg).connect(out.gain);
    lfo.start(t);
    lfo.stop(t + decay + 0.05);
  }
}

function vBrush(c, dest, t, vel) {
  const src = noiseSource(c, t, 0.1);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 4500;
  bp.Q.value = 0.8;
  const out = makeEnv(c, t, 0.003, 0.06, 0.1 * vel, dest);
  src.connect(bp).connect(out);
}

function vKick(c, dest, t, vel) {
  const out = makeEnv(c, t, 0.002, 0.17, 0.55 * vel, dest);
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  o.connect(out);
  o.start(t);
  o.stop(t + 0.22);
}

function vSnare(c, dest, t, vel) {
  const out = makeEnv(c, t, 0.002, 0.12, 0.16 * vel, dest);
  const src = noiseSource(c, t, 0.16);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1800;
  src.connect(hp).connect(out);
  const g = makeEnv(c, t, 0.002, 0.11, 0.13 * vel, dest);
  addOsc(c, 'triangle', 190, t, 0.14, g);
}

function vStab(c, dest, f, t, vel, major = false) {
  const out = makeEnv(c, t, 0.01, 0.25, 0.075 * vel, dest);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t);
  lp.frequency.linearRampToValueAtTime(2500, t + 0.04);
  lp.frequency.exponentialRampToValueAtTime(600, t + 0.25);
  lp.connect(out);
  const third = Math.pow(2, (major ? 4 : 3) / 12);
  [1, third, Math.pow(2, 7 / 12)].forEach((ratio) => addOsc(c, 'sawtooth', f * ratio, t, 0.25, lp));
}

function vOrgan(c, dest, f, t, vel) {
  const out = makeEnv(c, t, 0.03, 0.8, 0.14 * vel, dest);
  const lfo = c.createOscillator();
  lfo.frequency.value = 6;
  const lg = c.createGain();
  lg.gain.value = 0.012;
  lfo.connect(lg).connect(out.gain);
  lfo.start(t);
  lfo.stop(t + 0.9);
  [1, 2, 3, 4].forEach((m, i) => {
    const g = c.createGain();
    g.gain.value = [1, 0.5, 0.25, 0.12][i];
    g.connect(out);
    addOsc(c, 'sine', f * m, t, 0.85, g);
  });
}

function vClock(c, dest, t, vel) {
  const out = makeEnv(c, t, 0.002, 0.025, 0.07 * vel, dest);
  addOsc(c, 'sine', 1500, t, 0.035, out);
}

function vBell(c, dest, f, t, vel) {
  const out = makeEnv(c, t, 0.005, 1.5, 0.13 * vel, dest);
  [1, 2.76, 5.4].forEach((m, i) => {
    const g = c.createGain();
    g.gain.value = i === 0 ? 1 : 0.4;
    g.connect(out);
    addOsc(c, 'sine', f * m, t, 1.55, g);
  });
}

function vType(c, dest, t, vel) {
  const out = makeEnv(c, t, 0.002, 0.035, 0.07 * vel, dest);
  const src = noiseSource(c, t, 0.06);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2200;
  bp.Q.value = 1.2;
  src.connect(bp).connect(out);
}

function playVoice(voice, value, time, dest, gain, vel, entry) {
  const c = this.ctx;
  const isPitched = ['bass', 'vibes', 'stab', 'organ', 'bell', 'marimba'].includes(voice);
  if (isPitched) {
    const f0 = noteToFreq(value);
    if (!f0) return;
    const f = f0 * Math.pow(2, (entry.transpose || 0) / 12) * gain;
    if (voice === 'bass') vPizzBass(c, dest, f, time, vel);
    else if (voice === 'vibes') vVibes(c, dest, f, time, vel);
    else if (voice === 'marimba') vVibes(c, dest, f, time, vel, true);
    else if (voice === 'stab') vStab(c, dest, f, time, vel, !!this.theme.major);
    else if (voice === 'organ') vOrgan(c, dest, f, time, vel);
    else if (voice === 'bell') vBell(c, dest, f, time, vel);
  } else if (voice === 'brush') vBrush(c, dest, time, vel);
  else if (voice === 'kick') vKick(c, dest, time, vel);
  else if (voice === 'snare') vSnare(c, dest, time, vel);
  else if (voice === 'clock') vClock(c, dest, time, vel);
  else if (voice === 'type') vType(c, dest, time, vel);
}

class MusicEngine {
  constructor() {
    this.ctx = null;
    this.themeId = null;
    this.theme = null;
    this.layerGains = [];
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
    this.intensity = 0;
    this.desiredIntensity = 0;
    this.desiredSince = 0;
    this.pendingTheme = null;
  }

  init(ctx) {
    if (!ctx || this.ctx === ctx) return;
    this.ctx = ctx;
    const { musicBus } = getBuses();
    if (!musicBus) return;
    this.layerGains = [];
    for (let i = 0; i < 4; i++) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(musicBus);
      this.layerGains.push(g);
    }
    if (this.pendingTheme) {
      const id = this.pendingTheme;
      this.pendingTheme = null;
      this.play(id);
    }
  }

  play(themeId) {
    const theme = THEMES[themeId];
    if (!theme) return;
    if (!this.ctx) {
      this.pendingTheme = themeId;
      return;
    }
    this.themeId = themeId;
    this.theme = theme;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.intensity = 0;
    this.desiredIntensity = 0;
    this.desiredSince = this.ctx.currentTime;
    this.applyLayerGains(0.15);
    if (!this.timer) {
      this.timer = setInterval(() => this.tick(), 25);
    }
  }

  setIntensity(level) {
    const next = Math.max(0, Math.min(3, Math.round(level)));
    if (next === this.desiredIntensity) return;
    this.desiredIntensity = next;
    this.desiredSince = this.ctx ? this.ctx.currentTime : 0;
    if (!this.timer && this.ctx) {
      this.intensity = next;
      this.applyLayerGains();
    }
  }

  applyLayerGains(ramp = 0.4) {
    if (!this.ctx || !this.theme) return;
    const base = this.theme.gains || [0.8, 0.78, 0.72, 0.95];
    const scale = this.theme.gain ?? 1;
    const now = this.ctx.currentTime;
    const tc = Math.max(0.02, ramp / 3);
    for (let i = 0; i < 4; i++) {
      let v = i <= this.intensity ? base[i] * scale : 0;
      if (this.intensity >= 3 && i === 0) v *= 0.38;
      this.layerGains[i].gain.cancelScheduledValues(now);
      this.layerGains[i].gain.setTargetAtTime(v, now, tc);
    }
  }

  scheduleStep(step, gridTime) {
    if (!this.theme || !this.ctx) return;
    const eighth = 60 / this.theme.bpm / 2;
    const swingDelay = step % 2 === 1 ? ((this.theme.swing ?? 0.6) - 0.5) * eighth * 2 : 0;
    const t = gridTime + swingDelay;
    for (const entry of this.theme.voices) {
      const pat = entry.pattern;
      const val = pat[step % pat.length];
      if (!val || val === '.') continue;
      const vel = val === 'X' ? 1 : val === 'x' ? 0.65 : 1;
      playVoice.call(this, entry.voice, val, t, this.layerGains[entry.layer], entry.gain ?? 1, vel, entry);
    }
  }

  tick() {
    if (!this.ctx || !this.theme) return;
    const now = this.ctx.currentTime;
    if (this.step % 2 === 0 && this.desiredIntensity > this.intensity) {
      this.intensity = this.desiredIntensity;
      this.applyLayerGains();
    } else if (
      this.step % 8 === 0 &&
      this.desiredIntensity < this.intensity &&
      now - this.desiredSince > 2
    ) {
      this.intensity = this.desiredIntensity;
      this.applyLayerGains();
    }
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.05;
    const eighth = 60 / this.theme.bpm / 2;
    while (this.nextTime < now + 0.1) {
      this.scheduleStep(this.step, this.nextTime);
      this.nextTime += eighth;
      this.step = (this.step + 1) % 32;
    }
  }

  stop(fade = 0.4) {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.theme = null;
    this.themeId = null;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const g of this.layerGains) {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0, now, Math.max(0.02, fade / 3));
      }
    }
  }

  stinger(name) {
    if (!this.ctx) return;
    const c = this.ctx;
    const buses = getBuses();
    const t = c.currentTime + 0.01;
    const dest = buses.sfxBus;
    if (!dest) return;
    const durations = { spotted: 0.55, caught: 1.1, clear: 1.5, reward: 0.6, key: 0.5, hallpass: 0.5 };
    const dur = durations[name] || 0.5;
    if (buses.duckGain) {
      const g = buses.duckGain.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0.4, t, 0.02);
      g.setTargetAtTime(1, t + dur, 0.12);
    }
    if (name === 'spotted') {
      vVibes(c, dest, noteToFreq('D5'), t, 1);
      vVibes(c, dest, noteToFreq('A5'), t + 0.12, 1);
      vStab(c, dest, noteToFreq('D4'), t + 0.12, 1);
    } else if (name === 'caught') {
      [0, 0.18, 0.36].forEach((delay, i) => {
        const f = noteToFreq(['D4', 'C#4', 'C4'][i]);
        const out = makeEnv(c, t + delay, 0.02, 0.22, 0.11, dest);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1100, t + delay);
        bp.frequency.linearRampToValueAtTime(500, t + delay + 0.22);
        out.disconnect();
        out.connect(bp).connect(dest);
        addOsc(c, 'sawtooth', f, t + delay, 0.25, out);
      });
    } else if (name === 'clear') {
      vBell(c, dest, noteToFreq('D5'), t, 1);
      ['D4', 'F#4', 'A4', 'D5'].forEach((n, i) => vVibes(c, dest, noteToFreq(n), t + 0.2 + i * 0.09, 0.9));
    } else if (name === 'reward') {
      ['D4', 'F4', 'A4', 'D5'].forEach((n, i) => vVibes(c, dest, noteToFreq(n), t + i * 0.07, 0.9, true));
    } else if (name === 'key') {
      ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => vVibes(c, dest, noteToFreq(n), t + i * 0.055, 0.85, true));
    } else if (name === 'hallpass') {
      const out = makeEnv(c, t, 0.02, 0.4, 0.12, dest);
      const src = noiseSource(c, t, 0.5);
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2;
      bp.frequency.setValueAtTime(400, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.18);
      bp.frequency.exponentialRampToValueAtTime(220, t + 0.42);
      src.connect(bp).connect(out);
    }
  }
}

export const Music = new MusicEngine();
