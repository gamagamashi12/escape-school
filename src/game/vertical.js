export const FLOOR_HEIGHT = 3.6;
export const STEP_UP = 0.35;
export const ELEVATOR_DOOR_TIME = 0.35;
export const ELEVATOR_TRAVEL_TIME = 1.15;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function isMultiFloor(def) {
  return Array.isArray(def?.floors) && def.floors.length > 0;
}

export function normalizeFloors(def) {
  if (isMultiFloor(def)) {
    return def.floors.map((f, i) => ({
      index: i,
      id: f.id || `floor${i + 1}`,
      label: f.label || f.name || `Floor ${i + 1}`,
      y: Number.isFinite(f.y) ? f.y : i * FLOOR_HEIGHT,
      floor: f.floor,
      walls: f.walls || [],
      blocks: f.blocks || [],
      props: f.props || [],
      signs: f.signs || [],
      npcs: f.npcs || [],
      students: f.students || [],
      court: f.court || null,
      holes: f.holes || [],
    }));
  }
  return [
    {
      index: 0,
      id: 'ground',
      label: 'Floor 1',
      y: 0,
      floor: def.floor,
      walls: def.walls || [],
      blocks: def.blocks || [],
      props: def.props || [],
      signs: def.signs || [],
      npcs: def.npcs || [],
      students: def.students || [],
      court: def.court || null,
      holes: [],
    },
  ];
}

export function floorRefToIndex(def, ref, fallback = 0) {
  if (typeof ref === 'number' && Number.isFinite(ref)) return clamp(Math.trunc(ref), 0, 100);
  if (typeof ref === 'string') {
    const floors = normalizeFloors(def);
    const found = floors.findIndex((f) => f.id === ref);
    if (found >= 0) return found;
    const num = Number(ref);
    if (Number.isFinite(num)) return Math.max(0, Math.trunc(num));
  }
  return fallback;
}

export function floorYOf(def, index = 0) {
  const floors = normalizeFloors(def);
  const f = floors[clamp(Math.trunc(index), 0, floors.length - 1)];
  return f ? f.y : 0;
}

export function floorAtY(def, y) {
  const floors = normalizeFloors(def);
  let active = 0;
  for (const f of floors) {
    if (f.y <= y + 0.9) active = f.index;
  }
  return active;
}

export function pointInRect(x, z, rect) {
  if (!rect) return false;
  return (
    x >= rect.x - rect.w / 2 &&
    x <= rect.x + rect.w / 2 &&
    z >= rect.z - rect.d / 2 &&
    z <= rect.z + rect.d / 2
  );
}

export function pointInHole(x, z, holes) {
  if (!holes || !holes.length) return false;
  for (const h of holes) {
    if (pointInRect(x, z, h)) return true;
  }
  return false;
}

export function normalizeStairs(def, floors = normalizeFloors(def)) {
  return (def?.stairs || []).map((s, i) => {
    const from = floorRefToIndex(def, s.from ?? 0);
    const to = floorRefToIndex(def, s.to ?? 1);
    const fromFloor = floors[clamp(from, 0, floors.length - 1)];
    const toFloor = floors[clamp(to, 0, floors.length - 1)];
    const fromY = Number.isFinite(s.fromY) ? s.fromY : fromFloor?.y ?? 0;
    const toY = Number.isFinite(s.toY) ? s.toY : toFloor?.y ?? FLOOR_HEIGHT;
    return {
      ...s,
      id: s.id || `stair${i + 1}`,
      from,
      to,
      fromY,
      toY,
      axis: s.axis === 'x' ? 'x' : 'z',
      dir: s.dir === -1 ? -1 : 1,
    };
  });
}

export function stairHeightAt(stair, x, z) {
  if (!stair) return null;
  const rect = { x: stair.x, z: stair.z, w: stair.w, d: stair.d };
  if (!pointInRect(x, z, rect)) return null;
  const axis = stair.axis === 'x' ? 'x' : 'z';
  const half = (axis === 'x' ? stair.w : stair.d) / 2;
  const center = axis === 'x' ? stair.x : stair.z;
  const coord = axis === 'x' ? x : z;
  let t = half > 0 ? (coord - (center - half)) / (2 * half) : 0;
  if (t < 0 || t > 1) return null;
  if ((stair.dir ?? 1) < 0) t = 1 - t;
  t = clamp(t, 0, 1);
  return lerp(stair.fromY, stair.toY, t);
}

export function buildingSupportAt(world, x, z, y) {
  let best = 0;
  const slabs = world?.slabs || [];
  for (const slab of slabs) {
    if (slab.y > y + STEP_UP) continue;
    if (!pointInRect(x, z, slab)) continue;
    if (pointInHole(x, z, slab.holes)) continue;
    if (slab.y > best) best = slab.y;
  }
  for (const stair of world?.stairs || []) {
    const h = stairHeightAt(stair, x, z);
    if (h === null) continue;
    if (h <= y + STEP_UP && h > best) best = h;
  }
  return best;
}

export function floorMapDef(def, index = 0) {
  const floors = normalizeFloors(def);
  const f = floors[clamp(index, 0, floors.length - 1)];
  if (!f) return def;
  const exitFloor = floorRefToIndex(def, def.exit?.floor ?? 0);
  const doorFloor = floorRefToIndex(def, def.door?.floor ?? 0);
  const keycardFloor = def.keycard ? floorRefToIndex(def, def.keycard.floor ?? 0) : -1;
  const pickups = (def.pickups || []).filter(
    (p) => floorRefToIndex(def, p.floor ?? 0) === f.index
  );
  const exit = def.exit && exitFloor === f.index ? def.exit : null;
  const door = def.door && doorFloor === f.index ? def.door : null;
  const keycard = def.keycard && keycardFloor === f.index ? def.keycard : null;
  const stairs = normalizeStairs(def, floors)
    .filter((s) => s.from === f.index || s.to === f.index)
    .map((s) => ({ ...s }));
  const elevator = def.elevator
    ? {
        ...def.elevator,
        stops: (def.elevator.stops || floors.map((x) => x.index)).map((r) =>
          floorRefToIndex(def, r)
        ),
      }
    : null;
  return {
    id: def.id,
    floor: f.floor,
    walls: f.walls,
    blocks: f.blocks,
    props: f.props,
    signs: f.signs,
    exit: exit || undefined,
    door: door || undefined,
    keycard: keycard || undefined,
    pickups,
    mood: def.mood,
    stairs,
    elevator,
    floorIndex: f.index,
    floorLabel: f.label,
    floorY: f.y,
  };
}

export function createElevatorState(def, floors = normalizeFloors(def)) {
  const e = def?.elevator;
  if (!e) return null;
  const rawStops = (e.stops || floors.map((f) => f.index)).map((r) => floorRefToIndex(def, r));
  const stops = [...new Set(rawStops)]
    .filter((idx) => floors[idx])
    .sort((a, b) => floors[a].y - floors[b].y);
  if (!stops.length) return null;
  let startStop = 0;
  if (e.startFloor !== undefined) {
    const idx = stops.indexOf(floorRefToIndex(def, e.startFloor));
    if (idx >= 0) startStop = idx;
  }
  const floorIndex = stops[startStop];
  const y = floors[floorIndex]?.y ?? 0;
  return {
    stops,
    stopIndex: startStop,
    floorIndex,
    y,
    phase: 'idle',
    doorOpen: 0,
    fromY: y,
    toY: y,
    targetStopIndex: null,
    progress: 0,
    doorTime: Number.isFinite(e.doorTime) ? e.doorTime : ELEVATOR_DOOR_TIME,
    travelTime: Number.isFinite(e.travelTime) ? e.travelTime : ELEVATOR_TRAVEL_TIME,
  };
}

export function elevatorNextStop(state, floors) {
  if (!state || state.stops.length < 2) return null;
  const nextIdx = (state.stopIndex + 1) % state.stops.length;
  const floorIndex = state.stops[nextIdx];
  const floor = floors[floorIndex];
  return {
    stopIndex: nextIdx,
    floorIndex,
    label: floor?.label || `Floor ${floorIndex + 1}`,
    y: floor?.y ?? 0,
  };
}

export function requestElevator(state, def, floors, { atFloorIndex = 0, inside = false } = {}) {
  if (!state) return state;
  if (!['idle', 'open'].includes(state.phase)) return state;
  const atIdx = floorRefToIndex(def, atFloorIndex);
  if (state.phase === 'open') {
    if (inside && state.floorIndex === atIdx) {
      const next = elevatorNextStop(state, floors);
      if (!next || next.stopIndex === state.stopIndex) return state;
      return {
        ...state,
        phase: 'closing',
        targetStopIndex: next.stopIndex,
        fromY: state.y,
        toY: next.y,
        progress: 0,
      };
    }
    if (state.floorIndex === atIdx) return state;
    const callStop = state.stops.indexOf(atIdx);
    if (callStop < 0 || callStop === state.stopIndex) return state;
    return {
      ...state,
      phase: 'closing',
      targetStopIndex: callStop,
      fromY: state.y,
      toY: floors[state.stops[callStop]]?.y ?? state.y,
      progress: 0,
    };
  }
  if (state.floorIndex === atIdx) {
    return { ...state, phase: 'opening' };
  }
  const targetStopIndex = state.stops.indexOf(atIdx);
  if (targetStopIndex < 0) return state;
  return {
    ...state,
    phase: 'closing',
    targetStopIndex,
    fromY: state.y,
    toY: floors[state.stops[targetStopIndex]]?.y ?? state.y,
    progress: 0,
  };
}

export function stepElevator(state, dt, def, floors) {
  if (!state) return state;
  const s = { ...state };
  const doorTime = Math.max(0.02, s.doorTime ?? ELEVATOR_DOOR_TIME);
  const travelTime = Math.max(0.05, s.travelTime ?? ELEVATOR_TRAVEL_TIME);
  switch (s.phase) {
    case 'opening':
      s.doorOpen = Math.min(1, s.doorOpen + dt / doorTime);
      if (s.doorOpen >= 1) {
        s.doorOpen = 1;
        s.phase = 'open';
      }
      break;
    case 'closing':
      s.doorOpen = Math.max(0, s.doorOpen - dt / doorTime);
      if (s.doorOpen <= 0) {
        s.doorOpen = 0;
        if (s.targetStopIndex != null && s.targetStopIndex !== s.stopIndex) {
          s.fromY = s.y;
          s.toY = floors[s.stops[s.targetStopIndex]]?.y ?? s.y;
          s.progress = 0;
          s.phase = 'moving';
        } else {
          s.targetStopIndex = null;
          s.phase = 'idle';
        }
      }
      break;
    case 'moving': {
      s.progress = Math.min(1, s.progress + dt / travelTime);
      const t = s.progress * s.progress * (3 - 2 * s.progress);
      s.y = lerp(s.fromY, s.toY, t);
      if (s.progress >= 1) {
        s.y = s.toY;
        if (s.targetStopIndex != null) {
          s.stopIndex = s.targetStopIndex;
          s.floorIndex = s.stops[s.stopIndex];
          s.targetStopIndex = null;
        }
        s.progress = 0;
        s.doorOpen = 0;
        s.phase = 'opening';
      }
      break;
    }
    case 'idle':
      s.doorOpen = 0;
      break;
    default:
      break;
  }
  return s;
}
