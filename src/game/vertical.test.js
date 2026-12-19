import { describe, it, expect } from 'vitest';
import {
  FLOOR_HEIGHT,
  normalizeFloors,
  normalizeStairs,
  stairHeightAt,
  buildingSupportAt,
  floorAtY,
  floorRefToIndex,
  floorMapDef,
  createElevatorState,
  requestElevator,
  stepElevator,
  elevatorNextStop,
} from './vertical.js';

const building = {
  id: 'test-building',
  mood: { floorA: '#aaa' },
  floor: { x: 0, z: 0, w: 20, d: 20 },
  floors: [
    {
      id: 'lobby',
      label: 'Lobby',
      y: 0,
      floor: { x: 0, z: 0, w: 20, d: 20 },
      walls: [{ x: 0, z: -10, w: 20, d: 0.4 }],
      props: [],
      npcs: [],
      students: [],
      holes: [],
    },
    {
      id: 'second',
      label: 'Second Floor',
      y: FLOOR_HEIGHT,
      floor: { x: 0, z: 0, w: 20, d: 20 },
      walls: [],
      props: [],
      npcs: [],
      students: [],
    },
    {
      id: 'third',
      label: 'Third Floor',
      y: FLOOR_HEIGHT * 2,
      floor: { x: 0, z: 0, w: 20, d: 20 },
      walls: [],
      props: [],
      npcs: [],
      students: [],
    },
  ],
  stairs: [
    {
      id: 'main-stairs',
      x: 0,
      z: 4,
      w: 2,
      d: 4,
      from: 0,
      to: 1,
      axis: 'z',
      dir: 1,
    },
  ],
  elevator: { x: 6, z: -6, w: 2.2, d: 2.2, stops: ['lobby', 'second', 'third'] },
  spawn: { x: 0, z: 0, yaw: 0, floor: 0 },
  keycard: { x: 3, z: 3, floor: 1 },
  exit: { x: 8, z: 8, radius: 1, floor: 2 },
  door: { x: 10, z: 8, rot: 0, width: 2, floor: 2 },
  pickups: [{ x: 1, z: 1, floor: 2 }],
};

describe('floors and stairs', () => {
  it('normalizes legacy single-floor rooms and multi-floor rooms', () => {
    const legacy = normalizeFloors({ floor: { x: 0, z: 0, w: 10, d: 10 }, walls: [], props: [] });
    expect(legacy.length).toBe(1);
    expect(legacy[0].y).toBe(0);
    const floors = normalizeFloors(building);
    expect(floors.map((f) => f.id)).toEqual(['lobby', 'second', 'third']);
    expect(floors.map((f) => f.y)).toEqual([0, FLOOR_HEIGHT, FLOOR_HEIGHT * 2]);
    expect(floorRefToIndex(building, 'third')).toBe(2);
    expect(floorRefToIndex(building, 1)).toBe(1);
    expect(floorRefToIndex(building, 'missing', 0)).toBe(0);
  });

  it('resolves stairs into ramp heights in both directions and axes', () => {
    const stairs = normalizeStairs(building, normalizeFloors(building));
    const stair = stairs[0];
    expect(stair.fromY).toBe(0);
    expect(stair.toY).toBe(FLOOR_HEIGHT);
    expect(stairHeightAt(stair, 0, 2)).toBeCloseTo(0, 5);
    expect(stairHeightAt(stair, 0, 4)).toBeCloseTo(FLOOR_HEIGHT / 2, 5);
    expect(stairHeightAt(stair, 0, 6)).toBeCloseTo(FLOOR_HEIGHT, 5);
    expect(stairHeightAt(stair, 5, 4)).toBeNull();
    const reversed = { ...stair, dir: -1 };
    expect(stairHeightAt(reversed, 0, 2)).toBeCloseTo(FLOOR_HEIGHT, 5);
    expect(stairHeightAt(reversed, 0, 6)).toBeCloseTo(0, 5);
    const xStair = { x: 0, z: 0, w: 4, d: 2, axis: 'x', dir: 1, fromY: 0, toY: 2 };
    expect(stairHeightAt(xStair, 0, 0)).toBeCloseTo(1, 5);
    expect(stairHeightAt(xStair, 2, 0)).toBeCloseTo(2, 5);
    expect(stairHeightAt(xStair, -2, 0)).toBeCloseTo(0, 5);
  });

  it('computes support across slabs, stair holes and ramps', () => {
    const world = {
      slabs: [
        { index: 0, y: 0, x: 0, z: 0, w: 20, d: 20, holes: [] },
        {
          index: 1,
          y: FLOOR_HEIGHT,
          x: 0,
          z: 0,
          w: 20,
          d: 20,
          holes: [{ x: 0, z: 4, w: 2, d: 4 }],
        },
      ],
      stairs: [
        {
          x: 0,
          z: 4,
          w: 2,
          d: 4,
          axis: 'z',
          dir: 1,
          fromY: 0,
          toY: FLOOR_HEIGHT,
        },
      ],
    };
    expect(buildingSupportAt(world, -5, 0, 0)).toBe(0);
    expect(buildingSupportAt(world, -5, 0, FLOOR_HEIGHT)).toBe(FLOOR_HEIGHT);
    expect(buildingSupportAt(world, 0, 4, FLOOR_HEIGHT / 2)).toBeCloseTo(FLOOR_HEIGHT / 2, 5);
    // Stairwell hole drops to the ramp, not the upper slab.
    expect(buildingSupportAt(world, 0, 4, FLOOR_HEIGHT)).toBeCloseTo(FLOOR_HEIGHT / 2, 5);
    expect(buildingSupportAt(world, 0, 2, FLOOR_HEIGHT)).toBe(0);
    // An upper floor is not reachable from the ground.
    expect(buildingSupportAt(world, -5, 0, 0)).toBe(0);
    expect(buildingSupportAt(world, -5, 0, 1.5)).toBe(0);
  });

  it('detects the active floor from height', () => {
    expect(floorAtY(building, 0)).toBe(0);
    expect(floorAtY(building, 2)).toBe(0);
    expect(floorAtY(building, 3)).toBe(1);
    expect(floorAtY(building, FLOOR_HEIGHT)).toBe(1);
    expect(floorAtY(building, FLOOR_HEIGHT + 1.5)).toBe(1);
    expect(floorAtY(building, FLOOR_HEIGHT * 2)).toBe(2);
  });

  it('builds a minimap def scoped to one floor', () => {
    const floor2 = floorMapDef(building, 1);
    expect(floor2.floorIndex).toBe(1);
    expect(floor2.floorLabel).toBe('Second Floor');
    expect(floor2.floorY).toBe(FLOOR_HEIGHT);
    expect(floor2.exit).toBeUndefined();
    expect(floor2.keycard).toEqual({ x: 3, z: 3, floor: 1 });
    expect(floor2.stairs.length).toBe(1);
    expect(floor2.elevator.stops).toEqual([0, 1, 2]);
    const floor3 = floorMapDef(building, 2);
    expect(floor3.exit).toEqual(building.exit);
    expect(floor3.keycard).toBeUndefined();
    expect(floor3.pickups).toEqual([{ x: 1, z: 1, floor: 2 }]);
  });
});

describe('elevator state machine', () => {
  const floors = normalizeFloors(building);

  it('opens at the current stop and rides to the next stop cyclically', () => {
    let state = createElevatorState(building, floors);
    expect(state.phase).toBe('idle');
    expect(state.floorIndex).toBe(0);
    expect(state.y).toBe(0);

    state = requestElevator(state, building, floors, { atFloorIndex: 0, inside: false });
    expect(state.phase).toBe('opening');
    state = stepElevator(state, 1, building, floors);
    expect(state.phase).toBe('open');
    expect(state.doorOpen).toBe(1);

    const next = elevatorNextStop(state, floors);
    expect(next.floorIndex).toBe(1);
    expect(next.label).toBe('Second Floor');

    state = requestElevator(state, building, floors, { atFloorIndex: 0, inside: true });
    expect(state.phase).toBe('closing');
    state = stepElevator(state, 0.5, building, floors);
    expect(state.phase).toBe('moving');
    // Requests during travel are ignored.
    const whileMoving = requestElevator(state, building, floors, { atFloorIndex: 0, inside: true });
    expect(whileMoving).toBe(state);
    for (let i = 0; i < 30 && state.phase !== 'open'; i++) {
      state = stepElevator(state, 0.1, building, floors);
    }
    expect(state.floorIndex).toBe(1);
    expect(state.y).toBeCloseTo(FLOOR_HEIGHT, 5);
    expect(state.phase).toBe('open');
    expect(state.doorOpen).toBe(1);

    // Riding again goes to the third floor, then wraps to the lobby.
    state = requestElevator(state, building, floors, { atFloorIndex: 1, inside: true });
    for (let i = 0; i < 40 && state.phase !== 'open'; i++) {
      state = stepElevator(state, 0.1, building, floors);
    }
    expect(state.floorIndex).toBe(2);
    expect(state.y).toBeCloseTo(FLOOR_HEIGHT * 2, 5);
    state = requestElevator(state, building, floors, { atFloorIndex: 2, inside: true });
    for (let i = 0; i < 40 && state.phase !== 'open'; i++) {
      state = stepElevator(state, 0.1, building, floors);
    }
    expect(state.floorIndex).toBe(0);
    expect(state.y).toBeCloseTo(0, 5);
  });

  it('can be called from another floor and opens on arrival', () => {
    let state = createElevatorState(building, floors);
    state = requestElevator(state, building, floors, { atFloorIndex: 0, inside: false });
    state = stepElevator(state, 1, building, floors);
    state = requestElevator(state, building, floors, { atFloorIndex: 0, inside: true });
    for (let i = 0; i < 40 && state.phase !== 'open'; i++) {
      state = stepElevator(state, 0.1, building, floors);
    }
    expect(state.floorIndex).toBe(1);
    // Call from lobby while elevator is open on floor 2.
    state = requestElevator(state, building, floors, { atFloorIndex: 0, inside: false });
    expect(state.phase).toBe('closing');
    for (let i = 0; i < 50 && state.phase !== 'open'; i++) {
      state = stepElevator(state, 0.1, building, floors);
    }
    expect(state.floorIndex).toBe(0);
    expect(state.y).toBeCloseTo(0, 5);
    expect(state.phase).toBe('open');
    expect(state.doorOpen).toBe(1);
  });
});
