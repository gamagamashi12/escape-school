import { describe, it, expect } from 'vitest';
import { SCHOOLS, BASE_ROOM_IDS, getSchool, schoolRoomCount, schoolParTotal, resolveSchoolRoom, resolveSchoolRooms } from './schools.js';
import { ROOM_BLUEPRINTS, LEVELS } from './levels.js';
import { computeLayout } from './layout.js';
import { gridFromColliders, findPath } from './navgrid.js';

function reachable(def, point) {
  const layout = computeLayout(def);
  const grid = gridFromColliders(def, layout.colliders);
  return !!findPath(grid, def.spawn, point);
}

describe('schools', () => {
  it('offers at least three distinct schools', () => {
    expect(SCHOOLS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(SCHOOLS.map((s) => s.id)).size).toBe(SCHOOLS.length);
    expect(new Set(SCHOOLS.map((s) => s.name)).size).toBe(SCHOOLS.length);
    for (const school of SCHOOLS) {
      expect(school.kind.length).toBeGreaterThan(3);
      expect(school.blurb.length).toBeGreaterThan(10);
      expect(school.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(school.rooms.length).toBeGreaterThanOrEqual(7);
    }
  });

  it('starts every school in classroom -> hallway and interconnects all existing rooms', () => {
    for (const school of SCHOOLS) {
      const ids = school.rooms.map((r) => r.id);
      expect(ids[0]).toBe('classroom');
      expect(ids[1]).toBe('hallway');
      for (const baseId of BASE_ROOM_IDS) expect(ids).toContain(baseId);
      for (const id of ids) expect(ROOM_BLUEPRINTS[id]).toBeTruthy();
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('links each room to the next and names the exit sign', () => {
    for (const school of SCHOOLS) {
      const defs = resolveSchoolRooms(school);
      expect(defs.length).toBe(schoolRoomCount(school));
      defs.forEach((def, i) => {
        const entry = school.rooms[i];
        expect(def.roomIndex).toBe(i);
        expect(def.roomCount).toBe(school.rooms.length);
        expect(def.label).toContain(school.name.toUpperCase());
        expect(def.label).toContain(`ROOM ${i + 1}/${school.rooms.length}`);
        expect(def.label).toContain(entry.name.toUpperCase());
        expect(def.name).toBe(entry.name);
        expect(def.connect.from?.id || null).toBe(i > 0 ? school.rooms[i - 1].id : null);
        expect(def.connect.to?.id || null).toBe(
          i < school.rooms.length - 1 ? school.rooms[i + 1].id : null
        );
        const expectedSign = i < school.rooms.length - 1 ? `TO ${school.rooms[i + 1].short}` : 'ESCAPE';
        const signTexts = def.floors
          ? def.floors.flatMap((floor) => (floor.signs || []).map((s) => s.text))
          : def.signs.map((s) => s.text);
        expect(signTexts.some((text) => text === expectedSign)).toBe(true);
      });
    }
    expect(resolveSchoolRoom(SCHOOLS[0], -1)).toBeNull();
    expect(resolveSchoolRoom(SCHOOLS[0], 99)).toBeNull();
    expect(getSchool('nope')).toBeNull();
  });

  it('themes mood, lockers and school-specific labels', () => {
    for (const school of SCHOOLS) {
      const hallway = resolveSchoolRoom(school, school.rooms.findIndex((r) => r.id === 'hallway'));
      const base = LEVELS.find((l) => l.id === 'hallway');
      expect(hallway.mood.wall).toBe(school.mood.wall);
      expect(hallway.mood.wall).not.toBe(base.mood.wall);
      const lockers = hallway.props.filter((p) => p.type === 'lockers');
      expect(lockers.length).toBeGreaterThan(0);
      for (const locker of lockers) {
        expect(school.lockerColors).toContain(locker.color);
      }
    }
  });

  it('mirrors selected rooms per school and leaves others unchanged', () => {
    const northgate = getSchool('northgate');
    const classroomIndex = northgate.rooms.findIndex((r) => r.id === 'classroom');
    const mirrored = resolveSchoolRoom(northgate, classroomIndex);
    expect(mirrored.exit.x).toBeLessThan(0);
    expect(mirrored.spawn.x).toBeLessThan(0);
    const maple = getSchool('maple-grove');
    const mapleClassroom = resolveSchoolRoom(maple, 0);
    expect(mapleClassroom.exit.x).toBeGreaterThan(0);
    const cedar = getSchool('cedar-ridge');
    const hallIndex = cedar.rooms.findIndex((r) => r.id === 'hallway');
    expect(resolveSchoolRoom(cedar, hallIndex).exit.x).toBeLessThan(0);
  });

  it('computes school par totals from the room blueprints', () => {
    for (const school of SCHOOLS) {
      const expected = school.rooms.reduce((sum, entry) => sum + ROOM_BLUEPRINTS[entry.id].parTime, 0);
      expect(schoolParTotal(school)).toBeCloseTo(expected, 5);
      expect(schoolParTotal(school.id)).toBeGreaterThan(0);
    }
  });

  it('keeps every room reachable across seeded variants', () => {
    for (const school of SCHOOLS) {
      school.rooms.forEach((entry, i) => {
        const seeds = ['hallway', 'office', 'principal'].includes(entry.id)
          ? [null, 1, 2, 3, 5, 8, 13, 21]
          : [null];
        for (const seed of seeds) {
          const def = resolveSchoolRoom(school, i, { seed });
          expect(def, `${school.id}/${entry.id} seed ${seed}`).toBeTruthy();
          expect(reachable(def, def.exit), `${school.id}/${entry.id} exit seed ${seed}`).toBe(true);
          if (def.keycard) {
            expect(reachable(def, def.keycard), `${school.id}/${entry.id} keycard seed ${seed}`).toBe(true);
          }
          for (const pickup of def.pickups || []) {
            expect(reachable(def, pickup), `${school.id}/${entry.id} pickup seed ${seed}`).toBe(true);
          }
        }
      });
    }
  });
});
