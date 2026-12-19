import { describe, it, expect } from 'vitest';
import { mirrorLevelX } from './transforms.js';
import { LEVELS, ATRIUM } from './levels.js';
import { computeLayout } from './layout.js';
import { gridFromColliders, findPath } from './navgrid.js';

const synthetic = {
  id: 'synthetic',
  floor: { x: 0, z: 0, w: 20, d: 12 },
  walls: [{ x: 3, z: 1, w: 2, d: 0.4 }],
  blocks: [{ x: -4, z: 2, w: 3, d: 2, roof: '#999' }],
  props: [
    { type: 'bench', x: 4, z: 2, w: 2, rot: 90 },
    { type: 'desk', x: -2, z: -3, rot: 0 },
    { type: 'cabinet', x: 1, z: 3, rot: 180 },
    { type: 'lockers', x: -6, z: 2, count: 2, rot: 270, color: '#123' },
  ],
  signs: [
    { text: 'EXIT', x: 5, z: 0, rotY: -Math.PI / 2 },
    { text: 'ROOM', x: -5, z: 2, rotY: 0 },
  ],
  court: { x: 2, z: 1, w: 6, d: 4 },
  exit: { x: 8.5, z: 0, radius: 1 },
  door: { x: 10, z: 0, rot: 90, width: 2 },
  keycard: { x: 2, z: -2 },
  pickups: [{ x: 1, z: 2, y: 1.5 }],
  spawn: { x: -8, z: 0, yaw: Math.PI / 2 },
  npcs: [
    {
      type: 'patrol',
      waypoints: [
        { x: -6, z: -2 },
        { x: 6, z: -2 },
      ],
      sequence: [{ yaw: 0.5, hold: 1 }],
    },
    { type: 'scan', x: 2, z: 3, sequence: [{ yaw: -0.4, hold: 2 }] },
  ],
  students: [
    { mode: 'idle', x: 3, z: 2, yaw: Math.PI / 2 },
    {
      mode: 'walk',
      start: { x: -4, z: 4 },
      waypoints: [
        { x: 4, z: 4 },
        { x: -4, z: 4 },
      ],
      yaw: 0,
    },
  ],
};

describe('mirrorLevelX', () => {
  it('mirrors X coordinates and flips rotations and yaws', () => {
    const m = mirrorLevelX(synthetic);
    expect(m.walls[0].x).toBe(-3);
    expect(m.blocks[0].x).toBe(4);
    expect(m.props[0].x).toBe(-4);
    expect(m.props[0].rot).toBe(270);
    expect(m.props[1].rot).toBe(0);
    expect(m.props[2].rot).toBe(180);
    expect(m.props[3].rot).toBe(90);
    expect(m.signs[0].x).toBe(-5);
    expect(m.signs[0].rotY).toBe(Math.PI / 2);
    expect(m.court.x).toBe(-2);
    expect(m.exit.x).toBe(-8.5);
    expect(m.door.x).toBe(-10);
    expect(m.door.rot).toBe(270);
    expect(m.keycard.x).toBe(-2);
    expect(m.pickups[0].x).toBe(-1);
    expect(m.spawn.x).toBe(8);
    expect(m.spawn.yaw).toBe(-Math.PI / 2);
    expect(m.npcs[0].waypoints[0].x).toBe(6);
    expect(m.npcs[1].x).toBe(-2);
    expect(m.npcs[1].sequence[0].yaw).toBe(0.4);
    expect(m.students[0].x).toBe(-3);
    expect(m.students[0].yaw).toBe(-Math.PI / 2);
    expect(m.students[1].start.x).toBe(4);
    expect(m.students[1].waypoints[0].x).toBe(-4);
  });

  it('is its own inverse', () => {
    const once = mirrorLevelX(synthetic);
    const twice = mirrorLevelX(once);
    expect(twice).toEqual(synthetic);
  });

  it('mirrors a real level into another reachable layout', () => {
    for (const def of LEVELS) {
      const m = mirrorLevelX(def);
      const layout = computeLayout(m);
      const grid = gridFromColliders(m, layout.colliders);
      const exit = def.exit;
      expect(findPath(grid, m.spawn, m.exit)).not.toBeNull();
      expect(m.exit.x).toBeCloseTo(-exit.x, 5);
      expect(m.exit.z).toBeCloseTo(exit.z, 5);
    }
  });

  it('mirrors multi-floor rooms, stairs, holes and elevators', () => {
    const m = mirrorLevelX(ATRIUM);
    expect(m.exit.x).toBeCloseTo(-ATRIUM.exit.x, 5);
    expect(m.elevator.x).toBeCloseTo(-ATRIUM.elevator.x, 5);
    expect(m.stairs[0].x).toBeCloseTo(-ATRIUM.stairs[0].x, 5);
    expect(m.stairs[0].dir).toBe(ATRIUM.stairs[0].dir);
    expect(m.floors.length).toBe(ATRIUM.floors.length);
    const originalFloor = ATRIUM.floors[0];
    const mirroredFloor = m.floors[0];
    expect(mirroredFloor.props[0].x).toBeCloseTo(-originalFloor.props[0].x, 5);
    expect(mirroredFloor.walls[0].x).toBeCloseTo(-originalFloor.walls[0].x, 5);
    expect(mirroredFloor.npcs[0].waypoints[0].x).toBeCloseTo(
      -originalFloor.npcs[0].waypoints[0].x,
      5
    );
    expect(mirrorLevelX(m)).toEqual(ATRIUM);

    const xStair = {
      floor: { x: 0, z: 0, w: 10, d: 10 },
      stairs: [{ x: 2, z: 1, w: 3, d: 4, axis: 'x', dir: 1 }],
    };
    const mx = mirrorLevelX(xStair);
    expect(mx.stairs[0].x).toBe(-2);
    expect(mx.stairs[0].dir).toBe(-1);
  });
});
