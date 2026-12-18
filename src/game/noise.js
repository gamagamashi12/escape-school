export const NOISE = {
  run: 3.0,
  walk: 1.2,
  sneak: 0,
  land: 4.0,
  paper: 6.0,
};

export function movementNoiseRadius({ prone = false, sneaking = false, speed = 0 } = {}) {
  if (prone || sneaking) return NOISE.sneak;
  if (speed >= 3.0) return NOISE.run;
  if (speed > 0.35) return NOISE.walk;
  return 0;
}

export function makeNoise(x, z, radius, source = 'step') {
  return { x, z, radius, source };
}

export function hearsNoise(noise, pathDistance) {
  return !!noise && noise.radius > 0 && pathDistance <= noise.radius;
}
