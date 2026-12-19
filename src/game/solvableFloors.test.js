import { describe, it, expect } from 'vitest';
import { ATRIUM } from './levels.js';
import { computeBuildingLayout } from './layout.js';
import { gridFromColliders, cellBlocked, cellToWorld, nearestFreeCell, worldToCell } from './navgrid.js';
import { NpcBrain } from './npcBrain.js';
import { sensePlayer } from './detection.js';
import { normalizeFloors, normalizeStairs, floorRefToIndex, pointInRect } from './vertical.js';

const DT = 0.1;
const HORIZON = 720;
const MOVE_EVERY = 2;
const MASK_STATES = 2;
const STAIR_COST = 14;
const ELEVATOR_COST = 22;

function simulateFloorFrames(floorDef, grid, colliders) {
  const npcs = (floorDef.npcs || []).map((n) => new NpcBrain(n, grid));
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

function dangerForFloor(frame, floorLayout, grid, out) {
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
        if (out[idx] || cellBlocked(grid, ix, iz)) continue;
        const p = cellToWorld(grid, ix, iz);
        const res = sensePlayer({
          observer: { x: npc.x, z: npc.z, yaw: npc.yaw },
          target: { x: p.x, z: p.z, y: 0 },
          tallCover: floorLayout.tallCover,
          lowCover: floorLayout.lowCover,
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

function edgePoint(stair, low, perpendicular, sign = 1) {
  const axis = stair.axis === 'x' ? 'x' : 'z';
  const halfAlong = (axis === 'x' ? stair.w : stair.d) / 2;
  const halfPerp = (axis === 'x' ? stair.d : stair.w) / 2;
  const lowAtMax = (stair.dir ?? 1) < 0;
  let along;
  if (low) along = lowAtMax ? stair.x + (axis === 'x' ? halfAlong : 0) : 0;
  if (low) {
    if (axis === 'x') along = lowAtMax ? stair.x + halfAlong : stair.x - halfAlong;
    else along = lowAtMax ? stair.z + halfAlong : stair.z - halfAlong;
  } else if (axis === 'x') {
    along = lowAtMax ? stair.x - halfAlong : stair.x + halfAlong;
  } else {
    along = lowAtMax ? stair.z - halfAlong : stair.z + halfAlong;
  }
  const inset = 0.55;
  if (axis === 'x') {
    const rawX = along + (low === lowAtMax ? -1 : 1) * 0; // kept explicit below
    void rawX;
    const edgeX = low
      ? (lowAtMax ? stair.x + halfAlong - inset : stair.x - halfAlong + inset)
      : (lowAtMax ? stair.x - halfAlong + inset : stair.x + halfAlong - inset);
    return { x: edgeX, z: perpendicular };
  }
  const edgeZ = low
    ? (lowAtMax ? stair.z + halfAlong - inset : stair.z - halfAlong + inset)
    : (lowAtMax ? stair.z - halfAlong + inset : stair.z + halfAlong - inset);
  return { x: perpendicular, z: edgeZ };
}

function buildPortals(def, floors, building, grids) {
  const portals = new Map();
  const addPortal = (fromFloor, fromIdx, toFloor, toIdx, cost) => {
    const key = `${fromFloor}:${fromIdx}`;
    if (!portals.has(key)) portals.set(key, []);
    portals.get(key).push({ toFloor, toIdx, cost });
  };
  const linkStrip = (floorA, aPoint, floorB, bPoint, cost) => {
    const ga = grids[floorA];
    const gb = grids[floorB];
    const ca = worldToCell(ga, aPoint.x, aPoint.z);
    const cb = worldToCell(gb, bPoint.x, bPoint.z);
    if (cellBlocked(ga, ca.ix, ca.iz) || cellBlocked(gb, cb.ix, cb.iz)) return;
    addPortal(floorA, ca.ix + ca.iz * ga.cols, floorB, cb.ix + cb.iz * gb.cols, cost);
  };
  const stairs = normalizeStairs(def, floors);
  for (const stair of stairs) {
    const midPerp = stair.axis === 'x' ? stair.z : stair.x;
    const lowPoint = edgePoint(stair, true, midPerp);
    const highPoint = edgePoint(stair, false, midPerp);
    const fromFloor = floorRefToIndex(def, stair.from);
    const toFloor = floorRefToIndex(def, stair.to);
    linkStrip(fromFloor, lowPoint, toFloor, highPoint, STAIR_COST);
    // link a small spread of perpendicular cells so props/edges don't matter.
    const perpHalf = (stair.axis === 'x' ? stair.d : stair.w) / 2 - 0.4;
    for (const offset of [-perpHalf * 0.5, 0, perpHalf * 0.5]) {
      const lp = stair.axis === 'x' ? { ...lowPoint, z: lowPoint.z + offset } : { ...lowPoint, x: lowPoint.x + offset };
      const hp = stair.axis === 'x' ? { ...highPoint, z: highPoint.z + offset } : { ...highPoint, x: highPoint.x + offset };
      linkStrip(fromFloor, lp, toFloor, hp, STAIR_COST);
      linkStrip(toFloor, hp, fromFloor, lp, STAIR_COST);
    }
  }
  if (def.elevator) {
    const e = def.elevator;
    const stops = (e.stops || floors.map((f) => f.index)).map((r) => floorRefToIndex(def, r));
    const interiors = stops.map((fi) => {
      const g = grids[fi];
      const cells = [];
      for (let iz = 0; iz < g.rows; iz++) {
        for (let ix = 0; ix < g.cols; ix++) {
          if (cellBlocked(g, ix, iz)) continue;
          const p = cellToWorld(g, ix, iz);
          if (Math.abs(p.x - e.x) <= e.w / 2 - 0.45 && Math.abs(p.z - e.z) <= e.d / 2 - 0.45) {
            cells.push(ix + iz * g.cols);
          }
        }
      }
      return cells;
    });
    for (let a = 0; a < stops.length; a++) {
      for (let b = 0; b < stops.length; b++) {
        if (a === b) continue;
        for (const cellA of interiors[a]) {
          addPortal(stops[a], cellA, stops[b], cellA, ELEVATOR_COST);
        }
      }
    }
  }
  return portals;
}

export function solvableAtrium(def = ATRIUM) {
  const floors = normalizeFloors(def);
  const building = computeBuildingLayout(def);
  const grids = floors.map((f, i) => gridFromColliders(f, building.floors[i].colliders));
  const frames = floors.map((f, i) =>
    simulateFloorFrames(f, grids[i], building.floors[i].colliders)
  );
  const danger = grids.map((g) => new Uint8Array(g.cols * g.rows));
  const portals = buildPortals(def, floors, building, grids);

  const spawnFloor = floorRefToIndex(def, def.spawn?.floor ?? 0);
  const startCell = nearestFreeCell(grids[spawnFloor], def.spawn.x, def.spawn.z);
  if (!startCell) return false;
  const spawnGrid = grids[spawnFloor];
  const startIdx = startCell.ix + startCell.iz * spawnGrid.cols;
  const cells = spawnGrid.cols * spawnGrid.rows;
  const encode = (floor, idx, mask) => (floor * cells + idx) * MASK_STATES + mask;
  const decode = (state) => {
    const mask = state % MASK_STATES;
    const rest = (state - mask) / MASK_STATES;
    const idx = rest % cells;
    const floor = (rest - idx) / cells;
    return { floor, idx, mask };
  };

  dangerForFloor(frames[spawnFloor][0], building.floors[spawnFloor], spawnGrid, danger[spawnFloor]);
  if (danger[spawnFloor][startIdx]) return false;
  const item = (def.pickups || []).find((p) => floorRefToIndex(def, p.floor ?? 0) === 1) || null;
  const itemFloor = item ? floorRefToIndex(def, item.floor ?? 0) : -1;
  const exitFloor = floorRefToIndex(def, def.exit?.floor ?? 0);
  const exit = def.exit;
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

  let frontier = new Set([encode(spawnFloor, startIdx, 0)]);
  const arrivals = new Map();
  const schedule = (tick, state) => {
    if (tick > HORIZON) return;
    if (!arrivals.has(tick)) arrivals.set(tick, new Set());
    arrivals.get(tick).add(state);
  };

  for (let t = 1; t <= HORIZON; t++) {
    for (let fi = 0; fi < floors.length; fi++) {
      dangerForFloor(frames[fi][t], building.floors[fi], grids[fi], danger[fi]);
    }
    if (arrivals.has(t)) {
      for (const s of arrivals.get(t)) frontier.add(s);
      arrivals.delete(t);
    }
    const next = new Set();
    const canMove = t % MOVE_EVERY === 0;
    for (const state of frontier) {
      const { floor, idx, mask } = decode(state);
      const grid = grids[floor];
      const ix = idx % grid.cols;
      const iz = (idx - ix) / grid.cols;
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
        if (danger[floor][nIdx]) continue;
        let nMask = mask;
        const here = cellToWorld(grid, nx, nz);
        if (item && floor === itemFloor) {
          if (Math.hypot(here.x - item.x, here.z - item.z) < 1.6) nMask = 1;
        }
        if (floor === exitFloor && nMask === 1 && exit) {
          if (Math.hypot(here.x - exit.x, here.z - exit.z) < exit.radius - 0.1) return t;
        }
        const nextState = encode(floor, nIdx, nMask);
        if (next.has(nextState)) continue;
        next.add(nextState);
        const trans = portals.get(`${floor}:${nIdx}`);
        if (trans) {
          for (const tr of trans) {
            const ga = grids[tr.toFloor];
            if (cellBlocked(ga, tr.toIdx % ga.cols, Math.floor(tr.toIdx / ga.cols))) continue;
            schedule(t + tr.cost, encode(tr.toFloor, tr.toIdx, nMask));
          }
        }
      }
    }
    frontier = next;
    if (!frontier.size && !arrivals.size) return false;
  }
  return false;
}

describe('solvability: Three-Floor Atrium (stairs + elevator)', () => {
  it('can be finished with no rewards using sneak speed, cover, stairs or elevator', () => {
    const ticks = solvableAtrium(ATRIUM);
    expect(ticks).toBeGreaterThan(0);
  }, 60000);
});
