let ctx = null;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'square', gain = 0.05, delay = 0, slideTo = 0) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  try {
    switch (name) {
      case 'ui':
        tone(520, 0.06, 'square', 0.035);
        break;
      case 'pickup':
        tone(660, 0.08, 'square', 0.05);
        tone(990, 0.12, 'square', 0.05, 0.08);
        break;
      case 'alert':
        tone(880, 0.07, 'square', 0.05, 0, 1250);
        break;
      case 'caught':
        tone(420, 0.16, 'sawtooth', 0.06);
        tone(310, 0.16, 'sawtooth', 0.06, 0.15);
        tone(200, 0.3, 'sawtooth', 0.06, 0.3);
        break;
      case 'complete':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.13, 'square', 0.045, i * 0.1));
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'square', 0.05, i * 0.12));
        break;
      default:
        break;
    }
  } catch {
    // Audio is optional; ignore playback failures.
  }
}
