import { hashString, mulberry32 } from './rng.js';

export function variantFor(def, seed = 1) {
  if (!def || !Array.isArray(def.npcs)) return def;
  const rng = mulberry32((Number(seed) || 1) ^ hashString(def.id || 'level'));
  const npcs = def.npcs.map((npc) => {
    const next = {
      ...npc,
      startWait: Math.max(0, (npc.startWait ?? 0) + rng() * 0.9),
    };
    if (npc.type === 'scan' && Array.isArray(npc.sequence) && npc.sequence.length > 1) {
      next.startIndex = Math.floor(rng() * npc.sequence.length);
    }
    return next;
  });
  const variant = { ...def, npcs };

  if (def.id === 'hallway' && rng() < 0.5) {
    variant.walls = def.walls.flatMap((w) => {
      if (w.x !== -30 || w.z !== 0) return [w];
      return [
        { x: -30, z: -9.75, w: 0.4, d: 17.3 },
        { x: -30, z: 9.75, w: 0.4, d: 17.3 },
      ];
    });
    variant.exit = { x: -28.8, z: 0, radius: 1.4 };
    variant.door = { x: -30, z: 0, rot: 90, width: 2.2 };
    variant.completeText = 'You slipped out through the classroom-side stairwell.';
  }

  if (def.id === 'office' && rng() < 0.6) {
    variant.keycard = { x: -11, z: 8.6 };
  }

  if (def.id === 'principal' && rng() < 0.6) {
    variant.pickups = [
      { x: -3.8, z: 9.8, y: 2.45 },
      { x: 3.8, z: 9.8, y: 2.45 },
      { x: 8.0, z: 6.0, y: 1.15 },
    ];
  }

  return variant;
}
