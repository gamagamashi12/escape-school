import { describe, it, expect } from 'vitest';
import { LEVELS, EXTRA_ROOMS } from './levels.js';
import { SCHOOLS, resolveSchoolRoom } from './schools.js';
import { computeLayout } from './layout.js';
import { gridFromColliders, cellBlocked, cellToWorld } from './navgrid.js';
import { NpcBrain } from './npcBrain.js';
import { sensePlayer } from './detection.js';

const DT = 0.1;
const HORIZON = 720; // 72 seconds of sneaking, collecting, waiting for cones
const MOVE_EVERY = 2; // two 0.1s ticks per 0.5m cell (~2.5 m/s)

function popcount(mask) {
  let n = 0;
  while (mask) {
    n += mask & 1;
    mask >>= 1;
  }
  return n;
}

function simulateFrames(def, grid, colliders) {
  const npcs = (def.npcs || []).map((n) => new NpcBrain(n, grid));
  const dummy = {
    x: 1e6,
    z: 1e6,
    y: 0,
    sneaking: true,
    prone: false,
    seated: true,
    inLocker: false,
  };
  const ctx = {
    player: dummy,
    tallCover: [],
    lowCover: [],
    colliders,
    grace: false,
    detectionMult: 1,
    disguise: false,
  };
  const frames = [];
  for (let t = 0; t <= HORIZON; t++) {
    frames.push(
      npcs.map((n) => ({
        x: n.x,
        z: n.z,
        yaw: n.yaw,
        range: n.range,
        halfFov: n.halfFov,
      }))
    );
    for (const n of npcs) n.update(DT, ctx);
  }
  return frames;
}

function dangerAtTick(grid, layout, frame, out) {
  out.fill(0);
  for (const npc of frame) {
    const r = npc.range;
    const minIx = Math.max(0, Math.floor((npc.x - r - grid.minX) / grid.cell));
    const maxIx = Math.min(grid.cols - 1, Math.ceil((npc.x + r - grid.minX) / grid.cell));
    const minIz = Math.max(0, Math.floor((npc.z - r - grid.minZ) / grid.cell));
    const maxIz = Math.min(grid.rows - 1, Math.ceil((npc.z + r - grid.minZ) / grid.cell));
    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const idx = ix + iz * grid.cols;
        if (cellBlocked(grid, ix, iz) || out[idx]) continue;
        const p = cellToWorld(grid, ix, iz);
        const res = sensePlayer({
          observer: { x: npc.x, z: npc.z, yaw: npc.yaw },
          target: { x: p.x, z: p.z, y: 0 },
          tallCover: layout.tallCover,
          lowCover: layout.lowCover,
          sneaking: true,
          range: npc.range,
          halfFov: npc.halfFov,
        });
        if (res.visible) out[idx] = 1;
      }
    }
  }
  return out;
}

function solvable(def) {
  const layout = computeLayout(def);
  const grid = gridFromColliders(def, layout.colliders);
  const frames = simulateFrames(def, grid, layout.colliders);
  const danger = new Uint8Array(grid.cols * grid.rows);
  const freeCells = [];
  for (let iz = 0; iz < grid.rows; iz++) {
    for (let ix = 0; ix < grid.cols; ix++) {
      if (!cellBlocked(grid, ix, iz)) {
        const p = cellToWorld(grid, ix, iz);
        freeCells.push({ ix, iz, x: p.x, z: p.z, idx: ix + iz * grid.cols });
      }
    }
  }
  const worldToIdx = (x, z) => {
    const ix = Math.max(0, Math.min(grid.cols - 1, Math.floor((x - grid.minX) / grid.cell)));
    const iz = Math.max(0, Math.min(grid.rows - 1, Math.floor((z - grid.minZ) / grid.cell)));
    return ix + iz * grid.cols;
  };
  const items = [];
  if (def.keycard) items.push({ x: def.keycard.x, z: def.keycard.z, bit: 1 });
  (def.pickups || []).forEach((p, i) => items.push({ x: p.x, z: p.z, bit: 1 << (i + 1) }));
  const requiredMask = (() => {
    let mask = 0;
    if (def.exit.requiresKey) mask |= 1;
    if (def.exit.requiresKeys) {
      const pickupBits = (def.pickups || []).map((_, i) => 1 << (i + 1));
      const need = Math.min(def.exit.requiresKeys, pickupBits.length);
      // Requiring all three keys matches the boss exit.
      for (let i = 0; i < need; i++) mask |= pickupBits[i];
    }
    return mask;
  })();

  const startIdx = worldToIdx(def.spawn.x, def.spawn.z);
  const startCell = cellToWorld(
    grid,
    startIdx % grid.cols,
    Math.floor(startIdx / grid.cols)
  );
  if (cellBlocked(grid, startIdx % grid.cols, Math.floor(startIdx / grid.cols))) {
    const near = freeCells.reduce(
      (best, c) =>
        Math.hypot(c.x - def.spawn.x, c.z - def.spawn.z) < best.d
          ? { d: Math.hypot(c.x - def.spawn.x, c.z - def.spawn.z), idx: c.idx }
          : best,
      { d: Infinity, idx: -1 }
    );
    if (near.idx < 0) return false;
    startIdx = near.idx;
  }

  dangerAtTick(grid, layout, frames[0], danger);
  if (danger[startIdx]) return false;
  const MASK_STATES = 16;
  let frontier = new Set([startIdx * MASK_STATES]);
  const dirs = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  for (let t = 1; t <= HORIZON; t++) {
    dangerAtTick(grid, layout, frames[t], danger);
    const next = new Set();
    const canMove = t % MOVE_EVERY === 0;
    for (const state of frontier) {
      const idx = Math.floor(state / MASK_STATES);
      let mask = state % MASK_STATES;
      const ix = idx % grid.cols;
      const iz = (idx - ix) / grid.cols;
      const here = cellToWorld(grid, ix, iz);
      for (const item of items) {
        if (Math.hypot(here.x - item.x, here.z - item.z) < 1.6) mask |= item.bit;
      }
      for (let d = 0; d < dirs.length; d++) {
        const [dx, dz] = dirs[d];
        if (d > 0 && !canMove) continue;
        const nx = ix + dx;
        const nz = iz + dz;
        if (cellBlocked(grid, nx, nz)) continue;
        if (dx !== 0 && dz !== 0) {
          if (cellBlocked(grid, ix + dx, iz) || cellBlocked(grid, ix, iz + dz)) continue;
        }
        const nIdx = nx + nz * grid.cols;
        if (danger[nIdx]) continue;
        if ((mask & requiredMask) === requiredMask) {
          const p = cellToWorld(grid, nx, nz);
          if (Math.hypot(p.x - def.exit.x, p.z - def.exit.z) < def.exit.radius - 0.1) {
            return t;
          }
        }
        next.add(nIdx * MASK_STATES + mask);
      }
    }
    frontier = next;
    if (!frontier.size) return false;
  }
  return false;
}

const SOLVABLE_CASES = [
  ...LEVELS.map((def) => [def.name, def]),
  ...EXTRA_ROOMS.map((def) => [def.name, def]),
  ...SCHOOLS.flatMap((school) =>
    (school.mirror || []).map((roomId) => {
      const index = school.rooms.findIndex((r) => r.id === roomId);
      const entry = school.rooms[index];
      return [`${school.short} / ${entry.name} (mirrored)`, resolveSchoolRoom(school, index)];
    })
  ),
];

describe.each(SOLVABLE_CASES)('solvability: %s', (name, def) => {
  it('is solvable with no rewards using sneak speed and cover', () => {
    const ticks = solvable(def);
    expect(ticks).toBeGreaterThan(0);
  }, 30000);
});
