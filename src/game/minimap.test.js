import { describe, it, expect } from 'vitest';
import { buildMinimapScene, makeMinimapProjector, drawMinimap } from './minimap.js';
import { LEVELS, ART_ROOM, SCIENCE_LAB, CAFETERIA } from './levels.js';

function mockCtx() {
  const calls = [];
  const fn = (name) => (...args) => calls.push([name, ...args]);
  return {
    calls,
    clearRect: fn('clearRect'),
    fillRect: fn('fillRect'),
    strokeRect: fn('strokeRect'),
    beginPath: fn('beginPath'),
    moveTo: fn('moveTo'),
    lineTo: fn('lineTo'),
    closePath: fn('closePath'),
    arc: fn('arc'),
    fill: fn('fill'),
    stroke: fn('stroke'),
    save: fn('save'),
    restore: fn('restore'),
    translate: fn('translate'),
    rotate: fn('rotate'),
    fillText: fn('fillText'),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
  };
}

describe('minimap scene', () => {
  it('captures floor, walls, cover props, exit and items', () => {
    const classroom = buildMinimapScene(LEVELS[0]);
    expect(classroom.bounds).toEqual(LEVELS[0].floor);
    expect(classroom.walls.length).toBe(LEVELS[0].walls.length);
    expect(classroom.exit).toEqual({
      x: LEVELS[0].exit.x,
      z: LEVELS[0].exit.z,
      radius: LEVELS[0].exit.radius,
    });
    expect(classroom.props.some((p) => p.cover === 'low')).toBe(true);
    expect(classroom.props.some((p) => p.cover === 'tall')).toBe(true);
    expect(classroom.props.length).toBe(
      LEVELS[0].props.filter((p) => p.type !== 'blackboard').length
    );

    const office = buildMinimapScene(LEVELS.find((l) => l.id === 'office'));
    expect(office.items.some((i) => i.type === 'keycard')).toBe(true);

    const principal = buildMinimapScene(LEVELS.find((l) => l.id === 'principal'));
    expect(principal.items.filter((i) => i.type === 'key').length).toBe(3);
  });

  it('captures the new rooms too', () => {
    for (const room of [ART_ROOM, SCIENCE_LAB, CAFETERIA]) {
      const scene = buildMinimapScene(room);
      expect(scene.bounds).toEqual(room.floor);
      expect(scene.walls.length).toBeGreaterThanOrEqual(4);
      expect(scene.props.length).toBeGreaterThan(5);
      expect(scene.props.every((p) => p.w > 0 && p.d > 0)).toBe(true);
    }
  });
});

describe('minimap projector', () => {
  it('fits the floor inside a square canvas with padding and keeps aspect ratio', () => {
    const bounds = { x: 0, z: 0, w: 18.8, d: 14.8 };
    const proj = makeMinimapProjector(bounds, 200, 200, 8);
    expect(proj.scale).toBeCloseTo((200 - 16) / 18.8, 6);
    const nw = proj.rectToCanvas(bounds);
    expect(nw.x).toBeCloseTo(8, 5);
    expect(nw.y).toBeGreaterThan(8);
    expect(nw.w).toBeCloseTo(184, 5);
    expect(nw.h).toBeLessThan(200 - 16 + 0.01);
    expect(nw.x + nw.w).toBeLessThanOrEqual(200 - 8 + 0.01);
    expect(nw.y + nw.h).toBeLessThanOrEqual(200 - 8 + 0.01);
    const center = proj.toCanvas(0, 0);
    expect(center.x).toBeCloseTo(100, 5);
    expect(center.y).toBeCloseTo(100, 5);
  });

  it('maps world corners consistently', () => {
    const bounds = { x: 0, z: 0, w: 20, d: 10 };
    const proj = makeMinimapProjector(bounds, 220, 220, 10);
    const a = proj.toCanvas(-10, -5);
    const b = proj.toCanvas(10, 5);
    expect(b.x - a.x).toBeCloseTo(proj.scale * 20, 5);
    expect(b.y - a.y).toBeCloseTo(proj.scale * 10, 5);
    expect(a.x).toBeGreaterThanOrEqual(10);
    expect(a.y).toBeGreaterThanOrEqual(10);
  });
});

describe('drawMinimap', () => {
  it('draws floor, cover, exit, items, npcs and player without DOM', () => {
    const scene = buildMinimapScene(LEVELS.find((l) => l.id === 'office'));
    const ctx = mockCtx();
    const state = {
      player: { x: 0, z: -8, yaw: 0 },
      npcs: [{ x: 0, z: 2, yaw: 1, range: 7, halfFov: 0.6, state: 'patrol', suspicion: 0 }],
      items: [{ x: 11.2, z: -6.2, type: 'keycard' }],
      exitLocked: true,
    };
    expect(() => drawMinimap(ctx, scene, state, 220, 220)).not.toThrow();
    const names = ctx.calls.map((c) => c[0]);
    expect(names).toContain('clearRect');
    expect(names).toContain('save');
    expect(names).toContain('restore');
    expect(names).toContain('translate');
    expect(names).toContain('rotate');
    expect(names.filter((n) => n === 'fillRect').length).toBeGreaterThan(scene.walls.length);
    expect(names.filter((n) => n === 'arc').length).toBeGreaterThanOrEqual(2);
  });
});
