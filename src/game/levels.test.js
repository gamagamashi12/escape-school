import { describe, it, expect } from 'vitest';
import { LEVELS, EXTRA_ROOMS } from './levels.js';
import { SCHOOLS, resolveSchoolRoom } from './schools.js';
import { computeLayout, circleBlocked } from './layout.js';

const STEP = 0.25;
const PLAYER_R = 0.35;
const NPC_R = 0.28;
const STUDENT_R = 0.24;

function insideFloor(def, x, z, margin = 0.1) {
  const f = def.floor;
  return (
    x > f.x - f.w / 2 + margin &&
    x < f.x + f.w / 2 - margin &&
    z > f.z - f.d / 2 + margin &&
    z < f.z + f.d / 2 - margin
  );
}

function computeReachable(def, colliders, start) {
  const f = def.floor;
  const minX = f.x - f.w / 2 + 0.1;
  const maxX = f.x + f.w / 2 - 0.1;
  const minZ = f.z - f.d / 2 + 0.1;
  const maxZ = f.z + f.d / 2 - 0.1;
  const cols = Math.floor((maxX - minX) / STEP) + 1;
  const rows = Math.floor((maxZ - minZ) / STEP) + 1;
  const visited = new Uint8Array(cols * rows);
  const queue = new Int32Array(cols * rows);
  let head = 0;
  let tail = 0;

  const cellFree = (ix, iz) => {
    if (ix < 0 || iz < 0 || ix >= cols || iz >= rows) return false;
    return !circleBlocked(minX + ix * STEP, minZ + iz * STEP, PLAYER_R, colliders);
  };

  const sIx = Math.round((start.x - minX) / STEP);
  const sIz = Math.round((start.z - minZ) / STEP);
  if (!cellFree(sIx, sIz)) return null;

  visited[sIx + sIz * cols] = 1;
  queue[tail++] = sIx + sIz * cols;
  const cells = [];

  while (head < tail) {
    const idx = queue[head++];
    const ix = idx % cols;
    const iz = (idx - ix) / cols;
    cells.push([minX + ix * STEP, minZ + iz * STEP]);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      const nx = ix + dx;
      const nz = iz + dz;
      if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
      const nIdx = nx + nz * cols;
      if (visited[nIdx]) continue;
      if (!cellFree(nx, nz)) continue;
      visited[nIdx] = 1;
      queue[tail++] = nIdx;
    }
  }
  return cells;
}

function segmentIssues(a, b, radius, colliders, label, issues) {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(dist / 0.15));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (circleBlocked(x, z, radius, colliders)) {
      issues.push(`${label}: blocked at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      return;
    }
  }
}

const LEVEL_CASES = [
  ...LEVELS.map((def) => [def.name, def]),
  ...EXTRA_ROOMS.map((def) => [def.name, def]),
  ...SCHOOLS.flatMap((school) =>
    school.rooms.map((entry, i) => [
      `${school.short} / ${entry.name}`,
      resolveSchoolRoom(school, i),
    ])
  ),
];

describe.each(LEVEL_CASES)('level data: %s', (name, def) => {
  const { colliders } = computeLayout(def);

  it('spawn is clear and inside the floor', () => {
    expect(insideFloor(def, def.spawn.x, def.spawn.z)).toBe(true);
    expect(circleBlocked(def.spawn.x, def.spawn.z, PLAYER_R, colliders)).toBe(false);
  });

  it('exit is reachable on foot', () => {
    const cells = computeReachable(def, colliders, def.spawn);
    expect(cells).not.toBeNull();
    const exit = def.exit;
    expect(circleBlocked(exit.x, exit.z, PLAYER_R, colliders)).toBe(false);
    let best = Infinity;
    for (const [x, z] of cells) {
      const d = Math.hypot(x - exit.x, z - exit.z);
      if (d < best) best = d;
    }
    expect(best).toBeLessThan(exit.radius - 0.02);
  });

  it('keycard is reachable when present', () => {
    if (!def.keycard) return;
    const cells = computeReachable(def, colliders, def.spawn);
    expect(cells).not.toBeNull();
    let best = Infinity;
    for (const [x, z] of cells) {
      const d = Math.hypot(x - def.keycard.x, z - def.keycard.z);
      if (d < best) best = d;
    }
    expect(best).toBeLessThan(1.6);
  });

  it('boss pickups are reachable and match the exit requirement', () => {
    const pickups = def.pickups || [];
    if (def.exit.requiresKeys) {
      expect(pickups.length).toBeGreaterThanOrEqual(def.exit.requiresKeys);
    }
    if (!pickups.length) return;
    const cells = computeReachable(def, colliders, def.spawn);
    expect(cells).not.toBeNull();
    for (const pickup of pickups) {
      let best = Infinity;
      for (const [x, z] of cells) {
        const d = Math.hypot(x - pickup.x, z - pickup.z);
        if (d < best) best = d;
      }
      expect(best).toBeLessThan(1.6);
    }
  });

  it('NPC routes stay clear of walls and props', () => {
    const issues = [];
    for (const [i, npc] of (def.npcs || []).entries()) {
      if (npc.type === 'patrol') {
        for (const [j, wp] of npc.waypoints.entries()) {
          if (!insideFloor(def, wp.x, wp.z)) issues.push(`npc${i} waypoint${j} outside floor`);
          if (circleBlocked(wp.x, wp.z, NPC_R, colliders)) {
            issues.push(`npc${i} waypoint${j} blocked at (${wp.x}, ${wp.z})`);
          }
        }
        for (let j = 0; j < npc.waypoints.length; j++) {
          const a = npc.waypoints[j];
          const b = npc.waypoints[(j + 1) % npc.waypoints.length];
          segmentIssues(a, b, NPC_R, colliders, `npc${i} leg${j}`, issues);
        }
      } else {
        if (!insideFloor(def, npc.x, npc.z)) issues.push(`npc${i} outside floor`);
        if (circleBlocked(npc.x, npc.z, NPC_R, colliders)) {
          issues.push(`npc${i} blocked at (${npc.x}, ${npc.z})`);
        }
      }
    }
    expect(issues).toEqual([]);
  });

  it('ambient students walk and stand clear of walls and props', () => {
    const issues = [];
    for (const [i, st] of (def.students || []).entries()) {
      if (st.mode === 'sit') continue;
      if (st.mode === 'walk') {
        if (st.start) {
          if (!insideFloor(def, st.start.x, st.start.z)) issues.push(`student${i} start outside floor`);
          if (circleBlocked(st.start.x, st.start.z, STUDENT_R, colliders)) {
            issues.push(`student${i} start blocked at (${st.start.x}, ${st.start.z})`);
          }
        }
        for (const [j, wp] of st.waypoints.entries()) {
          if (!insideFloor(def, wp.x, wp.z)) issues.push(`student${i} waypoint${j} outside floor`);
          if (circleBlocked(wp.x, wp.z, STUDENT_R, colliders)) {
            issues.push(`student${i} waypoint${j} blocked at (${wp.x}, ${wp.z})`);
          }
        }
        for (let j = 0; j < st.waypoints.length; j++) {
          const a = st.waypoints[j];
          const b = st.waypoints[(j + 1) % st.waypoints.length];
          segmentIssues(a, b, STUDENT_R, colliders, `student${i} leg${j}`, issues);
        }
      } else {
        if (!insideFloor(def, st.x, st.z)) issues.push(`student${i} outside floor`);
        if (circleBlocked(st.x, st.z, STUDENT_R, colliders)) {
          issues.push(`student${i} idle blocked at (${st.x}, ${st.z})`);
        }
      }
    }
    expect(issues).toEqual([]);
  });
});
