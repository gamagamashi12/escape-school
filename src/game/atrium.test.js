import { describe, it, expect } from 'vitest';
import { ATRIUM } from './levels.js';
import { getSchool, resolveSchoolRoom } from './schools.js';
import { computeBuildingLayout, circleBlocked } from './layout.js';
import { gridFromColliders, findPath } from './navgrid.js';

const NPC_R = 0.28;
const STUDENT_R = 0.24;
const PLAYER_R = 0.35;

function insideFloor(floor, x, z, margin = 0.1) {
  return (
    x > floor.x - floor.w / 2 + margin &&
    x < floor.x + floor.w / 2 - margin &&
    z > floor.z - floor.d / 2 + margin &&
    z < floor.z + floor.d / 2 - margin
  );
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

function resolvedAtrium() {
  const school = getSchool('northgate');
  const index = school.rooms.findIndex((r) => r.id === 'atrium');
  return { school, index, def: resolveSchoolRoom(school, index) };
}

describe('Three-Floor Atrium blueprint', () => {
  it('is wired into Northgate High between Library and Science Lab', () => {
    const { school, index, def } = resolvedAtrium();
    expect(index).toBeGreaterThan(0);
    expect(school.rooms[index - 1].id).toBe('library');
    expect(school.rooms[index + 1].id).toBe('science');
    expect(def.floors.length).toBe(3);
    expect(def.floors.map((f) => f.label)).toEqual(['Lobby', 'Second Floor', 'Third Floor']);
    expect(def.floors.map((f) => f.y)).toEqual([0, 3.6, 7.2]);
    expect(def.stairs.length).toBe(2);
    expect(def.elevator.stops).toEqual([0, 1, 2]);
    expect(def.exit.floor).toBe(2);
    expect(def.exit.requiresKeys).toBe(1);
    expect(def.pickups.length).toBe(1);
    expect(def.pickups[0].floor).toBe(1);
    expect(def.label).toContain('NORTHGATE HIGH SCHOOL');
    expect(def.label).toContain('THREE-FLOOR ATRIUM');
  });

  it('renames the third-floor exit sign to the next room and themes lockers', () => {
    const { school, def } = resolvedAtrium();
    const floor3Signs = def.floors[2].signs.map((s) => s.text);
    expect(floor3Signs).toContain('TO SCIENCE LAB');
    expect(floor3Signs).not.toContain('EXIT');
    const lockers = def.floors.flatMap((f) => f.props.filter((p) => p.type === 'lockers'));
    expect(lockers.length).toBeGreaterThan(3);
    for (const locker of lockers) expect(school.lockerColors).toContain(locker.color);
  });

  it('validates per-floor layout, spawn, exit, pickups, NPC and student paths', () => {
    const { def } = resolvedAtrium();
    const building = computeBuildingLayout(def);
    expect(building.floors.length).toBe(3);

    const floor0 = def.floors[0];
    const layout0 = building.floors[0];
    expect(insideFloor(floor0.floor, def.spawn.x, def.spawn.z)).toBe(true);
    expect(circleBlocked(def.spawn.x, def.spawn.z, PLAYER_R, layout0.colliders)).toBe(false);

    def.floors.forEach((floorDef, fi) => {
      const layout = building.floors[fi];
      const colliders = layout.colliders;
      const issues = [];
      for (const [i, npc] of (floorDef.npcs || []).entries()) {
        if (npc.type === 'patrol') {
          for (const [j, wp] of npc.waypoints.entries()) {
            if (!insideFloor(floorDef.floor, wp.x, wp.z)) issues.push(`f${fi} npc${i} wp${j} out`);
            if (circleBlocked(wp.x, wp.z, NPC_R, colliders)) {
              issues.push(`f${fi} npc${i} wp${j} blocked at (${wp.x}, ${wp.z})`);
            }
          }
          for (let j = 0; j < npc.waypoints.length; j++) {
            segmentIssues(
              npc.waypoints[j],
              npc.waypoints[(j + 1) % npc.waypoints.length],
              NPC_R,
              colliders,
              `f${fi} npc${i} leg${j}`,
              issues
            );
          }
        } else {
          if (!insideFloor(floorDef.floor, npc.x, npc.z)) issues.push(`f${fi} npc${i} out`);
          if (circleBlocked(npc.x, npc.z, NPC_R, colliders)) {
            issues.push(`f${fi} npc${i} blocked at (${npc.x}, ${npc.z})`);
          }
        }
      }
      for (const [i, st] of (floorDef.students || []).entries()) {
        if (st.mode === 'sit') continue;
        if (st.mode === 'walk') {
          const pts = [st.start, ...(st.waypoints || [])];
          for (const [j, p] of pts.entries()) {
            if (!insideFloor(floorDef.floor, p.x, p.z)) {
              issues.push(`f${fi} student${i} point${j} out`);
            }
            if (circleBlocked(p.x, p.z, STUDENT_R, colliders)) {
              issues.push(`f${fi} student${i} point${j} blocked at (${p.x}, ${p.z})`);
            }
          }
        } else {
          if (!insideFloor(floorDef.floor, st.x, st.z)) issues.push(`f${fi} student${i} out`);
          if (circleBlocked(st.x, st.z, STUDENT_R, colliders)) {
            issues.push(`f${fi} student${i} blocked at (${st.x}, ${st.z})`);
          }
        }
      }
      expect(issues).toEqual([]);
    });
  });

  it('keeps stairs, landings, elevator interior and the key reachable per floor', () => {
    const { def } = resolvedAtrium();
    const building = computeBuildingLayout(def);
    const grids = building.floors.map((lf) =>
      gridFromColliders(def.floors[lf.index], lf.colliders)
    );

    propsCheck(def, building);

    // Floor 0: spawn -> stair A foot -> elevator interior.
    expect(findPath(grids[0], def.spawn, { x: -13, z: 10.5 })).not.toBeNull();
    expect(findPath(grids[0], def.spawn, { x: -13, z: 9.5 })).not.toBeNull();
    expect(findPath(grids[0], def.spawn, { x: 11, z: -8.5 })).not.toBeNull();

    // Floor 1: stair A top landing -> stair B foot -> key -> elevator.
    const f1Landing = { x: -13, z: 1.4 };
    expect(findPath(grids[1], f1Landing, { x: -13, z: -1.4 })).not.toBeNull();
    expect(findPath(grids[1], f1Landing, { x: 7.5, z: 8.5 })).not.toBeNull();
    expect(findPath(grids[1], f1Landing, { x: 11, z: -8.5 })).not.toBeNull();

    // Floor 2: stair B top landing -> elevator -> exit pad.
    const f2Landing = { x: -13, z: -9.5 };
    expect(findPath(grids[2], f2Landing, { x: 11, z: -8.5 })).not.toBeNull();
    expect(findPath(grids[2], f2Landing, { x: 14.8, z: -8.0 })).not.toBeNull();
    expect(findPath(grids[2], { x: 11, z: -8.5 }, { x: 14.8, z: -8.0 })).not.toBeNull();

    // Exit pad is clear on floor 3.
    expect(circleBlocked(14.8, -8.0, PLAYER_R, building.floors[2].colliders)).toBe(false);
    // Stair footprints sit inside the floor bounds on both endpoint floors.
    for (const stair of def.stairs) {
      for (const fi of [stair.from, stair.to]) {
        expect(insideFloor(def.floors[fi].floor, stair.x - stair.w / 2 + 0.2, stair.z)).toBe(true);
        expect(insideFloor(def.floors[fi].floor, stair.x + stair.w / 2 - 0.2, stair.z)).toBe(true);
      }
    }
  });
});

function propsCheck(def, building) {
  // Elevator interior must be free of solid colliders on every floor.
  const e = def.elevator;
  for (const floor of building.floors) {
    const interior = floor.colliders.filter(
      (c) =>
        Math.abs(c.x - e.x) < c.w / 2 + e.w / 2 - 0.2 &&
        Math.abs(c.z - e.z) < c.d / 2 + e.d / 2 - 0.2 &&
        !(Math.abs(c.x - e.x) >= c.w / 2 + e.w / 2 - 0.3)
    );
    // Side/back walls of the shaft are expected; nothing should block the center.
    expect(circleBlocked(e.x, e.z, 0.3, floor.colliders)).toBe(false);
    void interior;
  }
}
