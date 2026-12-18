import { circleBlocked } from './layout.js';
import { segmentIntersectsRect } from '../engine/collision.js';

export const NAV_CELL = 0.5;
export const NAV_RADIUS = 0.36;

export function buildNavGrid(def, { cell = NAV_CELL, radius = NAV_RADIUS } = {}) {
  const f = def.floor;
  const minX = f.x - f.w / 2;
  const minZ = f.z - f.d / 2;
  const cols = Math.max(1, Math.ceil(f.w / cell));
  const rows = Math.max(1, Math.ceil(f.d / cell));
  const colliders = def._colliders || null;
  const blocked = new Uint8Array(cols * rows);
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const cx = minX + (ix + 0.5) * cell;
      const cz = minZ + (iz + 0.5) * cell;
      const edge =
        cx < minX + radius ||
        cx > minX + f.w - radius ||
        cz < minZ + radius ||
        cz > minZ + f.d - radius;
      blocked[ix + iz * cols] =
        edge || (colliders && circleBlocked(cx, cz, radius, colliders)) ? 1 : 0;
    }
  }
  return { cell, radius, minX, minZ, cols, rows, width: f.w, depth: f.d, blocked, colliders };
}

export function gridFromColliders(def, colliders, opts) {
  return buildNavGrid({ ...def, _colliders: colliders }, opts);
}

export function cellBlocked(grid, ix, iz) {
  if (ix < 0 || iz < 0 || ix >= grid.cols || iz >= grid.rows) return true;
  return grid.blocked[ix + iz * grid.cols] === 1;
}

export function worldToCell(grid, x, z) {
  return {
    ix: Math.floor((x - grid.minX) / grid.cell),
    iz: Math.floor((z - grid.minZ) / grid.cell),
  };
}

export function cellToWorld(grid, ix, iz) {
  return {
    x: grid.minX + (ix + 0.5) * grid.cell,
    z: grid.minZ + (iz + 0.5) * grid.cell,
  };
}

export function blockedAt(grid, x, z) {
  if (
    x < grid.minX ||
    z < grid.minZ ||
    x > grid.minX + grid.cols * grid.cell ||
    z > grid.minZ + grid.rows * grid.cell
  ) {
    return true;
  }
  const { ix, iz } = worldToCell(grid, x, z);
  return cellBlocked(grid, ix, iz);
}

export function nearestFreeCell(grid, x, z, maxRing = 12) {
  const w = worldToCell(grid, x, z);
  const cx = Math.max(0, Math.min(grid.cols - 1, w.ix));
  const cz = Math.max(0, Math.min(grid.rows - 1, w.iz));
  if (!cellBlocked(grid, cx, cz)) return { ix: cx, iz: cz };
  for (let r = 1; r <= maxRing; r++) {
    let best = null;
    let bestD = Infinity;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const ix = cx + dx;
        const iz = cz + dz;
        if (cellBlocked(grid, ix, iz)) continue;
        const p = cellToWorld(grid, ix, iz);
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bestD) {
          bestD = d;
          best = { ix, iz };
        }
      }
    }
    if (best) return best;
  }
  return null;
}

class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

const SQRT2 = Math.SQRT2;
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

export function findPath(grid, from, to) {
  const start = nearestFreeCell(grid, from.x, from.z);
  const goal = nearestFreeCell(grid, to.x, to.z);
  if (!start || !goal) return null;
  const total = grid.cols * grid.rows;
  const startIdx = start.ix + start.iz * grid.cols;
  const goalIdx = goal.ix + goal.iz * grid.cols;
  if (startIdx === goalIdx) {
    const p = cellToWorld(grid, goal.ix, goal.iz);
    return [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
  }

  const gScore = new Float32Array(total).fill(Infinity);
  const came = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const heap = new MinHeap();
  const h = (ix, iz) => {
    const dx = Math.abs(ix - goal.ix);
    const dz = Math.abs(iz - goal.iz);
    return Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz);
  };
  gScore[startIdx] = 0;
  heap.push({ ix: start.ix, iz: start.iz, idx: startIdx, f: h(start.ix, start.iz) });

  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur.idx]) continue;
    closed[cur.idx] = 1;
    if (cur.idx === goalIdx) {
      const cells = [];
      let at = goalIdx;
      while (at !== -1) {
        const ix = at % grid.cols;
        const iz = (at - ix) / grid.cols;
        cells.push({ ix, iz });
        at = came[at];
      }
      cells.reverse();
      const points = cells.map((c) => cellToWorld(grid, c.ix, c.iz));
      if (!blockedAt(grid, from.x, from.z) || !circleBlocked(from.x, from.z, grid.radius, grid.colliders || [])) {
        points[0] = { x: from.x, z: from.z };
      }
      if (grid.colliders && !circleBlocked(to.x, to.z, grid.radius, grid.colliders)) {
        points[points.length - 1] = { x: to.x, z: to.z };
      }
      return points;
    }
    for (const [dx, dz, cost] of DIRS) {
      const nx = cur.ix + dx;
      const nz = cur.iz + dz;
      if (cellBlocked(grid, nx, nz)) continue;
      if (dx !== 0 && dz !== 0) {
        if (cellBlocked(grid, cur.ix + dx, cur.iz) || cellBlocked(grid, cur.ix, cur.iz + dz)) {
          continue;
        }
      }
      const nIdx = nx + nz * grid.cols;
      if (closed[nIdx]) continue;
      const tentative = gScore[cur.idx] + cost;
      if (tentative < gScore[nIdx]) {
        gScore[nIdx] = tentative;
        came[nIdx] = cur.idx;
        heap.push({ ix: nx, iz: nz, idx: nIdx, f: tentative + h(nx, nz) });
      }
    }
  }
  return null;
}

export function gridLineClear(grid, ax, az, bx, bz) {
  if (grid.colliders) {
    const r = grid.radius;
    for (const c of grid.colliders) {
      const inflated = { x: c.x, z: c.z, w: c.w + r * 2, d: c.d + r * 2 };
      if (segmentIntersectsRect(ax, az, bx, bz, inflated)) return false;
    }
    return true;
  }
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(1, Math.ceil(dist / (grid.cell * 0.2)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (blockedAt(grid, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

export function smoothPath(grid, path) {
  if (!path || path.length <= 2) return path ? path.slice() : path;
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = path.length - 1;
    while (j > i + 1) {
      if (gridLineClear(grid, path[i].x, path[i].z, path[j].x, path[j].z)) break;
      j--;
    }
    out.push(path[j]);
    i = j;
  }
  return out;
}

export function pathLength(path) {
  if (!path || path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  }
  return total;
}

export function nearestNavPoint(grid, x, z) {
  const c = nearestFreeCell(grid, x, z);
  return c ? cellToWorld(grid, c.ix, c.iz) : null;
}
