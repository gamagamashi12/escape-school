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
  return { ...def, npcs };
}
