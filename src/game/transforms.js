function normRot(rot = 0) {
  const r = ((rot % 360) + 360) % 360;
  return ((-r % 360) + 360) % 360;
}

function neg(v) {
  return v === 0 ? 0 : -v;
}

function mirrorPoint(p, cx) {
  if (!p) return p;
  const out = { ...p };
  if (typeof out.x === 'number') out.x = 2 * cx - out.x;
  if (typeof out.rot === 'number') out.rot = normRot(out.rot);
  if (typeof out.rotY === 'number') out.rotY = neg(out.rotY);
  if (typeof out.yaw === 'number') out.yaw = neg(out.yaw);
  return out;
}

function mirrorNpcs(npcs, cx) {
  return npcs.map((npc) => {
    const next = { ...npc };
    if (typeof next.x === 'number') next.x = 2 * cx - next.x;
    if (typeof next.yaw === 'number') next.yaw = neg(next.yaw);
    if (next.waypoints) next.waypoints = next.waypoints.map((wp) => mirrorPoint(wp, cx));
    if (next.sequence) next.sequence = next.sequence.map((s) => mirrorPoint(s, cx));
    return next;
  });
}

function mirrorStudents(students, cx) {
  return students.map((st) => {
    const next = { ...st };
    if (typeof next.x === 'number') next.x = 2 * cx - next.x;
    if (typeof next.yaw === 'number') next.yaw = neg(next.yaw);
    if (next.start) next.start = mirrorPoint(next.start, cx);
    if (next.waypoints) next.waypoints = next.waypoints.map((wp) => mirrorPoint(wp, cx));
    return next;
  });
}

function mirrorFloor(floor, cx) {
  const out = { ...floor };
  if (floor.floor) out.floor = mirrorPoint(floor.floor, cx);
  if (floor.walls) out.walls = floor.walls.map((w) => mirrorPoint(w, cx));
  if (floor.blocks) out.blocks = floor.blocks.map((b) => mirrorPoint(b, cx));
  if (floor.props) out.props = floor.props.map((p) => mirrorPoint(p, cx));
  if (floor.signs) out.signs = floor.signs.map((s) => mirrorPoint(s, cx));
  if (floor.court) out.court = mirrorPoint(floor.court, cx);
  if (floor.holes) out.holes = floor.holes.map((h) => mirrorPoint(h, cx));
  if (floor.npcs) out.npcs = mirrorNpcs(floor.npcs, cx);
  if (floor.students) out.students = mirrorStudents(floor.students, cx);
  return out;
}

export function mirrorLevelX(def) {
  const cx = def?.floor?.x ?? 0;
  const out = { ...def };

  if (def.walls) out.walls = def.walls.map((w) => mirrorPoint(w, cx));
  if (def.blocks) out.blocks = def.blocks.map((b) => mirrorPoint(b, cx));
  if (def.props) out.props = def.props.map((p) => mirrorPoint(p, cx));
  if (def.signs) out.signs = def.signs.map((s) => mirrorPoint(s, cx));
  if (def.court) out.court = mirrorPoint(def.court, cx);
  if (def.exit) out.exit = mirrorPoint(def.exit, cx);
  if (def.keycard) out.keycard = mirrorPoint(def.keycard, cx);
  if (def.pickups) out.pickups = def.pickups.map((p) => mirrorPoint(p, cx));
  if (def.spawn) out.spawn = mirrorPoint(def.spawn, cx);
  if (def.door) {
    out.door = { ...def.door, x: 2 * cx - def.door.x };
    if (typeof def.door.rot === 'number') out.door.rot = normRot(def.door.rot);
  }

  if (def.npcs) out.npcs = mirrorNpcs(def.npcs, cx);
  if (def.students) out.students = mirrorStudents(def.students, cx);

  if (def.floors) out.floors = def.floors.map((f) => mirrorFloor(f, cx));
  if (def.stairs) {
    out.stairs = def.stairs.map((s) => {
      const next = { ...s, x: 2 * cx - s.x };
      if (s.axis === 'x') next.dir = -(s.dir ?? 1);
      return next;
    });
  }
  if (def.elevator) {
    out.elevator = { ...def.elevator, x: 2 * cx - def.elevator.x };
  }

  return out;
}
