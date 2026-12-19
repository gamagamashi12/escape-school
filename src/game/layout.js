import { normalizeFloors, normalizeStairs } from './vertical.js';

export const WALL_TOP = 3.2;

export const PROP_DIMS = {
  desk: { w: 1.6, d: 0.8, top: 0.9, cover: 'low', climbable: true, crawlUnder: true },
  lockers: { w: null, d: 0.8, top: 2.3, cover: 'tall', climbable: true },
  bench: { w: null, d: 0.8, top: 0.49, cover: 'low', climbable: true, crawlUnder: true },
  bookshelf: { w: 2.2, d: 0.6, top: 2.4, cover: 'tall', climbable: true },
  cabinet: { w: 1.4, d: 0.7, top: 2.1, cover: 'tall', climbable: true },
  counter: { w: null, d: 1.5, top: 1.27, cover: 'tall', climbable: true },
  podium: { w: null, d: 1.2, top: 1.1, cover: 'tall', climbable: true },
  planter: { w: 1.1, d: 1.1, top: 1.2, cover: 'low', climbable: true },
  plant: { w: 1.1, d: 1.1, top: 1.2, cover: 'low', climbable: false },
  trophyCase: { w: 1.8, d: 0.8, top: 2.0, cover: 'tall', climbable: true },
  bleachers: { w: null, d: null, top: 1.5, cover: 'tall', climbable: true },
  stage: { w: null, d: null, top: 0.6, cover: 'low', climbable: true },
  flagpole: { w: 0.5, d: 0.5, top: 6.4, cover: 'tall', climbable: false },
  hoop: { w: 0.6, d: 0.6, top: 3.4, cover: 'tall', climbable: false },
  blackboard: null,
};

function propSize(prop) {
  const dims = PROP_DIMS[prop.type];
  if (!dims) return null;
  let w = dims.w;
  let d = dims.d;
  if (w == null) {
    if (prop.type === 'lockers') w = 0.9 * (prop.count ?? 2);
    else if (prop.type === 'bench') w = prop.w ?? 2.4;
    else if (prop.type === 'counter') w = prop.w ?? 7.5;
    else if (prop.type === 'podium') w = prop.w ?? 2.4;
    else w = prop.w ?? 8;
  }
  if (d == null) d = prop.d ?? 3;
  const rot = prop.rot ?? 0;
  const swapped = ((rot % 180) + 180) % 180 !== 0;
  return {
    rect: {
      x: prop.x,
      z: prop.z,
      w: swapped ? d : w,
      d: swapped ? w : d,
      top: dims.top,
      climbable: !!dims.climbable,
      crawlUnder: !!dims.crawlUnder,
    },
    cover: dims.cover,
  };
}

export function getPropShape(prop) {
  return propSize(prop);
}

export function computeLayout(def) {
  const colliders = [];
  const tallCover = [];
  const lowCover = [];

  const add = (rect, cover) => {
    colliders.push(rect);
    if (cover === 'tall') tallCover.push(rect);
    else if (cover === 'low') lowCover.push(rect);
  };

  for (const w of def.walls || []) {
    add(
      {
        x: w.x,
        z: w.z,
        w: w.w,
        d: w.d,
        top: WALL_TOP,
        climbable: false,
        crawlUnder: false,
      },
      'tall'
    );
  }
  for (const b of def.blocks || []) {
    add(
      {
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        top: WALL_TOP,
        climbable: false,
        crawlUnder: false,
      },
      'tall'
    );
  }
  for (const prop of def.props || []) {
    const size = propSize(prop);
    if (size) add(size.rect, size.cover);
  }

  return { colliders, tallCover, lowCover };
}

export function circleHitsRect(x, z, radius, r) {
  const minX = r.x - r.w / 2;
  const maxX = r.x + r.w / 2;
  const minZ = r.z - r.d / 2;
  const maxZ = r.z + r.d / 2;
  const cx = Math.max(minX, Math.min(x, maxX));
  const cz = Math.max(minZ, Math.min(z, maxZ));
  const dx = x - cx;
  const dz = z - cz;
  return dx * dx + dz * dz < radius * radius - 1e-9;
}

export function circleBlocked(x, z, radius, rects) {
  for (const r of rects) {
    if (r.disabled) continue;
    if (circleHitsRect(x, z, radius, r)) return true;
  }
  return false;
}

function withFloor(rect, base, floorIndex) {
  return { ...rect, base, top: base + rect.top, floor: floorIndex };
}

export function computeFloorLayout(floorDef, floorY = 0, floorIndex = 0) {
  const colliders = [];
  const tallCover = [];
  const lowCover = [];
  const add = (rect, cover) => {
    const world = withFloor(rect, floorY, floorIndex);
    colliders.push(world);
    if (cover === 'tall') tallCover.push(world);
    else if (cover === 'low') lowCover.push(world);
  };
  for (const w of floorDef.walls || []) {
    add(
      {
        x: w.x,
        z: w.z,
        w: w.w,
        d: w.d,
        top: WALL_TOP,
        climbable: false,
        crawlUnder: false,
      },
      'tall'
    );
  }
  for (const b of floorDef.blocks || []) {
    add(
      {
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        top: WALL_TOP,
        climbable: false,
        crawlUnder: false,
      },
      'tall'
    );
  }
  for (const prop of floorDef.props || []) {
    const size = propSize(prop);
    if (size) add(size.rect, size.cover);
  }
  return { colliders, tallCover, lowCover };
}

export function computeBuildingLayout(def) {
  const floors = normalizeFloors(def);
  const stairs = normalizeStairs(def, floors);
  const floorLayouts = floors.map((f) => {
    const layout = computeFloorLayout(f, f.y, f.index);
    return {
      ...layout,
      index: f.index,
      y: f.y,
      floor: f.floor,
      floorDef: f,
    };
  });
  const slabs = floors.map((f) => {
    const holes = [...(f.holes || [])];
    for (const stair of stairs) {
      const fromY = floors[stair.from]?.y ?? 0;
      const toY = floors[stair.to]?.y ?? 0;
      if (fromY !== toY && f.y === Math.max(fromY, toY)) {
        holes.push({ x: stair.x, z: stair.z, w: stair.w, d: stair.d });
      }
    }
    return {
      index: f.index,
      y: f.y,
      x: f.floor.x,
      z: f.floor.z,
      w: f.floor.w,
      d: f.floor.d,
      holes,
    };
  });
  return { floors: floorLayouts, slabs, stairs, floorDefs: floors };
}
