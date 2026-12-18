import { describe, it, expect } from 'vitest';
import { NpcBrain } from './npcBrain.js';
import { gridFromColliders } from './navgrid.js';
import { computeLayout } from './layout.js';

function makeGrid(size = 20) {
  const def = { floor: { x: 0, z: 0, w: size, d: size }, walls: [] };
  return gridFromColliders(def, computeLayout(def).colliders);
}

const scanDef = (over = {}) => ({
  type: 'scan',
  palette: 'teacher',
  x: 0,
  z: 0,
  sequence: [{ yaw: 0, hold: 100 }],
  range: 8,
  halfFov: 0.8,
  ...over,
});

const makeCtx = (player = {}, over = {}) => ({
  player: {
    x: 0,
    z: 3,
    y: 0,
    sneaking: false,
    prone: false,
    seated: false,
    ...player,
  },
  tallCover: [],
  lowCover: [],
  colliders: [],
  time: 0,
  ...over,
});

function runSteps(brain, ctx, seconds, dt = 0.05, stop) {
  for (let t = 0; t < seconds; t += dt) {
    brain.update(dt, ctx);
    if (stop && stop(brain)) return true;
  }
  return false;
}

describe('npc brain', () => {
  it('escalates from calm to alert and catches a regular teacher', () => {
    const brain = new NpcBrain(scanDef(), makeGrid());
    const ctx = makeCtx();
    const alerted = runSteps(brain, ctx, 3, 0.05, (b) => b.state === 'alert');
    expect(alerted).toBe(true);
    expect(brain.suspicion).toBeGreaterThanOrEqual(1);
    expect(brain.caughtPlayer).toBe(false);
    runSteps(brain, ctx, 0.6);
    expect(brain.caughtPlayer).toBe(true);
  });

  it('hears a noise, investigates it, then returns to its post', () => {
    const brain = new NpcBrain(scanDef(), makeGrid());
    const ctx = makeCtx({ x: 10, z: 10 });
    brain.hearNoise(2, -2);
    expect(brain.state).toBe('suspicious');
    expect(brain.suspicion).toBe(0);
    runSteps(brain, ctx, 1.2);
    expect(brain.state).toBe('investigate');
    expect(brain.lastKnown).toEqual({ x: 2, z: -2 });
    const moved = runSteps(brain, ctx, 8, 0.05, (b) => Math.hypot(b.x - 2, b.z + 2) < 0.45);
    expect(moved).toBe(true);
    runSteps(brain, ctx, 3.4);
    expect(brain.state).toBe('return');
    const home = runSteps(brain, ctx, 10, 0.05, (b) => b.state === 'scan');
    expect(home).toBe(true);
  });

  it('paper ball sends the NPC to investigate the landing spot immediately', () => {
    const brain = new NpcBrain(scanDef(), makeGrid());
    const ctx = makeCtx({ x: 10, z: 10 });
    brain.distract(2.5, 2);
    expect(brain.state).toBe('investigate');
    const arrived = runSteps(brain, ctx, 8, 0.05, (b) => Math.hypot(b.x - 2.5, b.z - 2) < 0.45);
    expect(arrived).toBe(true);
  });

  it('holds caution at 0.2 while investigating after a sighting', () => {
    const brain = new NpcBrain(scanDef(), makeGrid());
    const visibleCtx = makeCtx();
    runSteps(brain, visibleCtx, 0.3);
    expect(brain.state).toBe('suspicious');
    const hiddenCtx = makeCtx({ seated: true });
    runSteps(brain, hiddenCtx, 1.2);
    expect(brain.state).toBe('investigate');
    runSteps(brain, hiddenCtx, 1.0);
    expect(brain.suspicion).toBeGreaterThanOrEqual(0.2);
  });

  it('a fire drill freezes the NPC and turns it toward the exit', () => {
    const brain = new NpcBrain(
      {
        type: 'patrol',
        palette: 'teacher',
        waypoints: [{ x: -5, z: 0 }, { x: 5, z: 0 }],
        start: { x: 0, z: 0 },
        speed: 2,
      },
      makeGrid()
    );
    const ctx = makeCtx({ x: 10, z: 10 });
    brain.fireDrill(Math.PI / 2, 6);
    const x0 = brain.x;
    const z0 = brain.z;
    runSteps(brain, ctx, 1);
    expect(Math.hypot(brain.x - x0, brain.z - z0)).toBeLessThan(0.05);
    expect(Math.sin(brain.yaw)).toBeGreaterThan(0.9);
    runSteps(brain, ctx, 5.5);
    expect(brain.drillTimer).toBeLessThanOrEqual(0);
  });

  it('pauseFor freezes an NPC for the requested time', () => {
    const brain = new NpcBrain(scanDef(), makeGrid());
    const ctx = makeCtx({ x: 10, z: 10 });
    brain.pauseFor(4);
    const x0 = brain.x;
    runSteps(brain, ctx, 1);
    expect(Math.hypot(brain.x - x0, brain.z)).toBeLessThan(0.02);
    runSteps(brain, ctx, 3.5);
    expect(brain.pauseTimer).toBeLessThanOrEqual(0);
  });

  it("Teacher's Pet disguise slows detection gain", () => {
    const plain = new NpcBrain(scanDef(), makeGrid());
    const disguised = new NpcBrain(scanDef(), makeGrid());
    const ctx = makeCtx();
    const disguiseCtx = makeCtx({}, { disguise: true });
    runSteps(plain, ctx, 0.5);
    runSteps(disguised, disguiseCtx, 0.5);
    expect(disguised.suspicion).toBeLessThan(plain.suspicion);
    expect(disguised.state).not.toBe('alert');
  });

  it('boss chases on alert and gives up after losing sight for 4s', () => {
    const def = scanDef({ palette: 'principal', boss: true });
    const brain = new NpcBrain(def, makeGrid());
    const ctx = makeCtx();
    const chased = runSteps(brain, ctx, 3, 0.05, (b) => b.state === 'chase');
    expect(chased).toBe(true);
    expect(brain.chasing).toBe(true);
    const hidden = makeCtx({ seated: true });
    runSteps(brain, hidden, 4.3);
    expect(brain.state).toBe('investigate');
    expect(brain.chasing).toBe(false);
  });
});
