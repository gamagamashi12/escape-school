import * as THREE from 'three';
import { makeCharacter, PALETTES } from '../engine/voxel.js';
import { moveCircle, raycastRects } from '../engine/collision.js';
import { sensePlayer, stepSuspicion } from './detection.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const CONE_SEGMENTS = 22;

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

class VisionCone {
  constructor(range, halfFov) {
    this.range = range;
    this.halfFov = halfFov;
    this.rimX = new Float32Array(CONE_SEGMENTS + 1);
    this.rimZ = new Float32Array(CONE_SEGMENTS + 1);
    this.positions = new Float32Array(CONE_SEGMENTS * 9);

    const geo = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(this.positions, 3);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.attr);

    this.material = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = 0.045;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  updateGeometry(ox, oz, yaw, tallCover) {
    const N = CONE_SEGMENTS;
    for (let i = 0; i <= N; i++) {
      const a = -this.halfFov + (2 * this.halfFov * i) / N;
      const wa = yaw + a;
      const dx = Math.sin(wa);
      const dz = Math.cos(wa);
      const d = raycastRects(ox, oz, dx, dz, this.range, tallCover);
      this.rimX[i] = Math.sin(a) * d;
      this.rimZ[i] = Math.cos(a) * d;
    }
    let c = 0;
    for (let i = 0; i < N; i++) {
      this.positions[c++] = 0;
      this.positions[c++] = 0;
      this.positions[c++] = 0;
      this.positions[c++] = this.rimX[i];
      this.positions[c++] = 0;
      this.positions[c++] = this.rimZ[i];
      this.positions[c++] = this.rimX[i + 1];
      this.positions[c++] = 0;
      this.positions[c++] = this.rimZ[i + 1];
    }
    this.attr.needsUpdate = true;
  }

  setSuspicion(suspicion, seeing) {
    this.material.color.setHSL(0.14 * (1 - suspicion), 1, 0.55);
    this.material.opacity = 0.32 + 0.2 * suspicion + (seeing ? 0.05 : 0);
  }
}

function makeAlert() {
  const group = new THREE.Group();
  const red = new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.14), red);
  stem.position.y = 2.42;
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), red);
  dot.position.y = 2.12;
  group.add(stem, dot);
  group.visible = false;
  return group;
}

export class NPC {
  constructor(def) {
    this.def = def;
    this.mode = def.type === 'patrol' ? 'patrol' : 'scan';
    this.range = def.range ?? 7.5;
    this.halfFov = def.halfFov ?? 0.68;
    this.suspicion = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.boss = !!def.boss;
    this.chasing = false;
    this.chaseSpeed = def.chaseSpeed ?? 3.0;
    this.detectMult = def.detectMult ?? 1;
    this.currentSpeed = 0;
    this.distractedTimer = 0;
    this.distractYaw = 0;

    this.group = new THREE.Group();
    this.model = makeCharacter(PALETTES[def.palette] || PALETTES.teacher);
    if (def.scale) this.model.scale.setScalar(def.scale);
    this.parts = this.model.userData.parts;
    this.group.add(this.model);

    this.cone = new VisionCone(this.range, this.halfFov);
    this.group.add(this.cone.mesh);

    this.alert = makeAlert();
    this.group.add(this.alert);

    if (this.mode === 'patrol') {
      this.waypoints = def.waypoints;
      this.x = def.start ? def.start.x : this.waypoints[0].x;
      this.z = def.start ? def.start.z : this.waypoints[0].z;
      this.targetIndex = this.waypoints.length > 1 ? 1 : 0;
      const t = this.waypoints[this.targetIndex];
      this.yaw = Math.atan2(t.x - this.x, t.z - this.z);
      this.waitTimer = def.startWait ?? 0;
      this.speed = def.speed ?? 2;
      this.pause = def.pause ?? 1;
    } else {
      this.x = def.x;
      this.z = def.z;
      this.seq = def.sequence;
      this.seqIndex = def.startIndex ?? 0;
      this.scanTimer = 0;
      this.turning = false;
      this.turnTime = def.turnTime ?? 0.7;
      this.fromYaw = this.seq[this.seqIndex].yaw;
      this.toYaw = this.fromYaw;
      this.yaw = this.fromYaw;
    }

    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.yaw;
  }

  updateMovement(dt) {
    if (this.mode === 'patrol') {
      const targetSpeed = this.waitTimer > 0 ? 0 : this.speed;
      this.currentSpeed += (targetSpeed - this.currentSpeed) * (1 - Math.exp(-dt * 7));
      if (this.waitTimer > 0) {
        this.waitTimer -= dt;
        this.moving = this.currentSpeed > 0.12;
        return;
      }
      const t = this.waypoints[this.targetIndex];
      const dx = t.x - this.x;
      const dz = t.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        this.waitTimer = this.pause;
        this.targetIndex = (this.targetIndex + 1) % this.waypoints.length;
        this.moving = false;
        this.currentSpeed = 0;
        return;
      }
      const step = Math.min(dist, this.currentSpeed * dt);
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
      const targetYaw = Math.atan2(dx, dz);
      this.yaw += shortestAngle(this.yaw, targetYaw) * Math.min(1, dt * 7);
      this.moving = this.currentSpeed > 0.12;
      this.walkPhase += dt * (3 + this.currentSpeed * 3.4);
    } else {
      this.moving = false;
      this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 8));
      this.scanTimer += dt;
      const cur = this.seq[this.seqIndex];
      if (!this.turning) {
        this.yaw = cur.yaw;
        if (this.scanTimer >= cur.hold) {
          const next = this.seq[(this.seqIndex + 1) % this.seq.length];
          this.turning = true;
          this.scanTimer = 0;
          this.fromYaw = cur.yaw;
          this.toYaw = next.yaw;
        }
      } else {
        const t = Math.min(1, this.scanTimer / this.turnTime);
        const s = t * t * (3 - 2 * t);
        this.yaw = this.fromYaw + shortestAngle(this.fromYaw, this.toYaw) * s;
        if (t >= 1) {
          this.turning = false;
          this.scanTimer = 0;
          this.seqIndex = (this.seqIndex + 1) % this.seq.length;
          this.yaw = this.seq[this.seqIndex].yaw;
        }
      }
    }
  }

  chase(dt, ctx) {
    if (!ctx.player || !ctx.colliders) {
      this.moving = false;
      return;
    }
    const dx = ctx.player.x - this.x;
    const dz = ctx.player.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) {
      this.moving = false;
      return;
    }
    this.currentSpeed += (this.chaseSpeed - this.currentSpeed) * (1 - Math.exp(-dt * 8));
    const step = Math.min(dist, this.currentSpeed * dt);
    const res = moveCircle(this.x, this.z, (dx / dist) * step, (dz / dist) * step, 0.36, ctx.colliders);
    this.x = res.x;
    this.z = res.z;
    const targetYaw = Math.atan2(dx, dz);
    this.yaw += shortestAngle(this.yaw, targetYaw) * Math.min(1, dt * 9);
    this.moving = true;
    this.walkPhase += dt * (3.2 + this.currentSpeed * 3.2);
  }

  distract(x, z) {
    this.distractedTimer = 2.3;
    this.distractYaw = Math.atan2(x - this.x, z - this.z);
  }

  update(dt, ctx) {
    if (this.distractedTimer > 0) {
      this.distractedTimer -= dt;
      this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 10));
      this.yaw += shortestAngle(this.yaw, this.distractYaw) * Math.min(1, dt * 7);
      this.moving = false;
    } else if (this.boss) {
      if (this.suspicion > 0.25) this.chasing = true;
      else if (this.suspicion < 0.06) this.chasing = false;
      if (this.chasing) this.chase(dt, ctx);
      else this.updateMovement(dt);
    } else {
      this.updateMovement(dt);
    }

    const moveBlend = clamp(this.currentSpeed / Math.max(1, this.speed || 2), 0, 1);
    const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.038 * moveBlend : 0;
    this.group.position.set(this.x, bob, this.z);
    this.group.rotation.y = this.yaw;

    const { legL, legR, armL, armR } = this.parts;
    const k = 1 - Math.exp(-dt * 12);
    const swing = Math.sin(this.walkPhase) * moveBlend;
    if (this.moving) {
      legL.rotation.x = lerp(legL.rotation.x, swing * 0.8, k);
      legR.rotation.x = lerp(legR.rotation.x, -swing * 0.8, k);
      armL.rotation.x = lerp(armL.rotation.x, -swing * 0.55, k);
      armR.rotation.x = lerp(armR.rotation.x, swing * 0.55, k);
    } else {
      const sway = Math.sin(ctx.time * 2 + this.x * 0.6) * 0.07;
      legL.rotation.x = lerp(legL.rotation.x, 0, k);
      legR.rotation.x = lerp(legR.rotation.x, 0, k);
      armL.rotation.x = lerp(armL.rotation.x, -0.22 + sway, k);
      armR.rotation.x = lerp(armR.rotation.x, -0.22 - sway, k);
    }

    const result = sensePlayer({
      observer: { x: this.x, z: this.z, yaw: this.yaw },
      target: { x: ctx.player.x, z: ctx.player.z, y: ctx.player.y },
      tallCover: ctx.tallCover,
      lowCover: ctx.lowCover,
      sneaking: ctx.player.sneaking || ctx.player.prone,
      hidden: !!ctx.player.seated || !!ctx.grace,
      range: this.range,
      halfFov: this.halfFov,
    });

    this.suspicion = stepSuspicion(
      this.suspicion,
      {
        visible: result.visible,
        dist: result.dist,
        range: this.range,
        sneaking: ctx.player.sneaking || ctx.player.prone,
        rateMult: this.detectMult * (ctx.detectionMult ?? 1),
      },
      dt
    );

    this.cone.updateGeometry(this.x, this.z, this.yaw, ctx.tallCover);
    this.cone.setSuspicion(this.suspicion, result.visible);

    this.alert.visible = this.suspicion > 0.04;
    if (this.alert.visible) {
      const s = 1 + Math.sin(ctx.time * 14) * 0.08;
      this.alert.scale.set(s, s, s);
    }
  }
}
