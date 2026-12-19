import * as THREE from 'three';
import { makeCharacter, PALETTES } from '../engine/voxel.js';
import { moveCircle } from '../engine/collision.js';
import { circleHitsRect } from './layout.js';
import { computeGaitPose, HIP_HEIGHT } from './gait.js';
import { buildingSupportAt } from './vertical.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const GRAVITY = 18;
const JUMP_SPEED = 5.4;

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Player {
  constructor() {
    this.root = new THREE.Group();
    this.model = makeCharacter(PALETTES.student);
    this.root.add(this.model);
    this.group = this.root;
    this.parts = this.model.userData.parts;
    this.tintParts = [];
    this.model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material = obj.material.clone();
        this.tintParts.push({ material: obj.material, base: obj.material.color.clone() });
      }
    });
    this.hiddenFlag = false;
    this.hiddenBlend = 0;
    this.reduceMotion = false;
    this.inLocker = false;
    this.disguiseWalk = false;

    // Floor marker so the player is easy to spot (especially in top view)
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0x54e6ff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const ringGeo = new THREE.RingGeometry(0.48, 0.6, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, markerMat);
    ring.renderOrder = 3;
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.28), markerMat);
    pip.position.set(0, 0, 0.82);
    pip.renderOrder = 3;
    this.marker = new THREE.Group();
    this.marker.add(ring, pip);
    this.marker.position.y = 0.06;
    this.root.add(this.marker);

    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.vy = 0;
    this.yaw = Math.PI;
    this.radius = 0.35;
    this.sneaking = false;
    this.seated = false;
    this.prone = false;
    this.hasKey = false;
    this.keys = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.seatBlend = 0;
    this.crouchBlend = 0;
    this.proneBlend = 0;
    this.speed = 0;
    this.speedMult = 1;
    this.sneakMult = 1;
    this.jumpMult = 1;
    this.noiseMult = 1;
    this.velX = 0;
    this.velZ = 0;
    this.animSpeed = 0;
    this.animBaseSpeed = 4.3;
    this.airBlend = 0;
    this.landSquash = 0;
    this.wasAirborne = false;
    this.idleClock = 0;
    this.turnLean = 0;
    this.turnLeanTarget = 0;
    this.stepIndex = 0;
    this.prevStepIndex = 0;
    this.stepped = false;
    this.landedThisFrame = false;
  }

  setCharacter(character) {
    const palette = character?.palette || PALETTES.student;
    if (this.model) {
      this.root.remove(this.model);
      for (const part of this.tintParts) part.material.dispose();
    }
    this.model = makeCharacter(palette);
    this.root.add(this.model);
    if (this.marker) this.root.add(this.marker);
    this.parts = this.model.userData.parts;
    this.tintParts = [];
    this.model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material = obj.material.clone();
        this.tintParts.push({ material: obj.material, base: obj.material.color.clone() });
      }
    });
    this.hiddenBlend = 0;
  }

  spawn(spawnDef) {
    this.x = spawnDef.x;
    this.z = spawnDef.z;
    this.y = spawnDef.y ?? 0;
    this.vy = 0;
    this.yaw = spawnDef.yaw;
    this.seated = !!spawnDef.seated;
    this.seatBlend = this.seated ? 1 : 0;
    this.crouchBlend = 0;
    this.prone = false;
    this.proneBlend = 0;
    this.sneaking = false;
    this.hasKey = false;
    this.keys = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.speed = 0;
    this.velX = 0;
    this.velZ = 0;
    this.animSpeed = 0;
    this.animBaseSpeed = 4.3;
    this.airBlend = 0;
    this.landSquash = 0;
    this.wasAirborne = false;
    this.turnLean = 0;
    this.turnLeanTarget = 0;
    this.stepIndex = 0;
    this.prevStepIndex = 0;
    this.stepped = false;
    this.landedThisFrame = false;
    this.inLocker = false;

    const { legL, legR, kneeL, kneeR, footL, footR, armL, armR, elbowL, elbowR, head, torso, hips } =
      this.parts;
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.yaw;
    this.model.position.set(0, this.seated ? -0.36 : 0, 0);
    this.model.rotation.set(0, 0, 0);
    this.model.scale.set(1, 1, 1);
    hips.position.y = HIP_HEIGHT;
    torso.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    if (this.seated) {
      legL.rotation.x = -Math.PI / 2;
      legR.rotation.x = -Math.PI / 2;
      kneeL.rotation.x = 0.95;
      kneeR.rotation.x = 0.95;
      footL.rotation.x = 0.62;
      footR.rotation.x = 0.62;
      armL.rotation.x = -0.95;
      armR.rotation.x = -0.95;
      elbowL.rotation.x = -0.35;
      elbowR.rotation.x = -0.35;
    } else {
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      kneeL.rotation.x = 0;
      kneeR.rotation.x = 0;
      footL.rotation.x = 0;
      footR.rotation.x = 0;
      armL.rotation.x = 0;
      armR.rotation.x = 0;
      elbowL.rotation.x = 0;
      elbowR.rotation.x = 0;
    }
    this.marker.position.y = 0.06;
  }

  get grounded() {
    return this.vy === 0 && this.y <= this.supportY + 0.001;
  }

  get lowProfile() {
    return this.sneaking || this.prone;
  }

  computeSupport(world) {
    const colliders = Array.isArray(world) ? world : world?.colliders || [];
    let support = Array.isArray(world) ? 0 : buildingSupportAt(world, this.x, this.z, this.y);
    for (const r of colliders) {
      if (r.disabled) continue;
      if (r.top === undefined || r.top > this.y + 0.25) continue;
      if (circleHitsRect(this.x, this.z, this.radius * 0.62, r)) {
        if (r.top > support) support = r.top;
      }
    }
    return support;
  }

  getClimbTarget(world) {
    let best = null;
    let bestDist = Infinity;
    for (const r of world.climbables) {
      if (r.disabled) continue;
      if (r.base !== undefined && r.base > this.y + 1.0) continue;
      if (r.top <= this.y + 0.25 || r.top > this.y + 2.5) continue;
      const nx = clamp(this.x, r.x - r.w / 2, r.x + r.w / 2);
      const nz = clamp(this.z, r.z - r.d / 2, r.z + r.d / 2);
      const d = Math.hypot(this.x - nx, this.z - nz);
      if (d > 0.72 + this.radius) continue;
      if (r.top > this.y + 2.45) continue;
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  setHidden(hidden) {
    this.hiddenFlag = !!hidden;
  }

  climb(rect) {
    const insetX = Math.min(0.18, Math.max(0.02, rect.w / 2 - 0.02));
    const insetZ = Math.min(0.18, Math.max(0.02, rect.d / 2 - 0.02));
    this.x = clamp(this.x, rect.x - rect.w / 2 + insetX, rect.x + rect.w / 2 - insetX);
    this.z = clamp(this.z, rect.z - rect.d / 2 + insetZ, rect.z + rect.d / 2 - insetZ);
    this.y = rect.top;
    this.vy = 0;
    this.prone = false;
  }

  update(dt, input, camYaw, world) {
    this.stepped = false;
    this.landedThisFrame = false;
    if (this.inLocker) {
      this.velX = 0;
      this.velZ = 0;
      this.speed = 0;
      this.animSpeed = 0;
      this.moving = false;
      this.sneaking = false;
      this.prone = false;
      this.animate(dt);
      return;
    }
    const up = input.down('KeyW') || input.down('ArrowUp');
    const down = input.down('KeyS') || input.down('ArrowDown');
    const left = input.down('KeyA') || input.down('ArrowLeft');
    const right = input.down('KeyD') || input.down('ArrowRight');
    const wantsMove = up || down || left || right;

    this.supportY = this.computeSupport(world);
    const wantsProne = input.pressedOnce('KeyC');

    if (this.seated) {
      if (!wantsMove && !wantsProne) {
        this.moving = false;
        this.animate(dt);
        return;
      }
      this.seated = false;
    }

    if (wantsProne) {
      this.prone = !this.prone;
      if (this.prone) this.sneaking = false;
    }

    if (input.pressedOnce('Space')) {
      if (this.prone) {
        this.prone = false;
      } else {
        const target = this.getClimbTarget(world);
        if (target) {
          this.climb(target);
        } else if (this.y <= this.supportY + 0.02) {
          this.vy = JUMP_SPEED * (this.jumpMult || 1);
        }
      }
    }

    this.sneaking = !this.prone && (input.down('ShiftLeft') || input.down('ShiftRight'));

    let mx = 0;
    let mz = 0;
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    if (up) {
      mx += fx;
      mz += fz;
    }
    if (down) {
      mx -= fx;
      mz -= fz;
    }
    if (right) {
      mx += rx;
      mz += rz;
    }
    if (left) {
      mx -= rx;
      mz -= rz;
    }

    const len = Math.hypot(mx, mz);
    const hasInput = len > 0;
    const speed = this.prone
      ? 1.35
      : this.sneaking
        ? 2.15 * (this.sneakMult || 1)
        : this.disguiseWalk
          ? 2.7
          : 4.3;
    this.animBaseSpeed = speed;
    const speedMult = this.speedMult || 1;
    let dirX = 0;
    let dirZ = 0;
    if (hasInput) {
      dirX = mx / len;
      dirZ = mz / len;
    }
    const targetVX = dirX * speed * speedMult;
    const targetVZ = dirZ * speed * speedMult;
    const response = hasInput ? (this.grounded ? 14 : 5.5) : 17;
    const blend = 1 - Math.exp(-dt * response);
    this.velX += (targetVX - this.velX) * blend;
    this.velZ += (targetVZ - this.velZ) * blend;
    if (Math.hypot(this.velX, this.velZ) < 0.035) {
      this.velX = 0;
      this.velZ = 0;
    }

    const startX = this.x;
    const startZ = this.z;
    if (this.velX !== 0 || this.velZ !== 0) {
      const solids = this.prone ? world.proneColliders : world.colliders;
      const active = [];
      for (const c of solids) {
        if (c.disabled) continue;
        const base = c.base ?? 0;
        const top = c.top ?? 99;
        if (top <= this.y + 0.12) continue;
        if (base > this.y + 1.6) continue;
        active.push(c);
      }
      const res = moveCircle(this.x, this.z, this.velX * dt, this.velZ * dt, this.radius, active);
      this.x = res.x;
      this.z = res.z;
    }
    const moved = Math.hypot(this.x - startX, this.z - startZ);
    const instantSpeed = dt > 0 ? moved / dt : 0;
    this.speed = Math.hypot(this.velX, this.velZ);
    this.animSpeed += (instantSpeed - this.animSpeed) * (1 - Math.exp(-dt * 15));
    this.moving = this.animSpeed > 0.15;

    if (hasInput || this.animSpeed > 0.2) {
      const targetYaw = Math.atan2(hasInput ? dirX : this.velX, hasInput ? dirZ : this.velZ);
      this.turnLeanTarget = clamp(shortestAngle(this.yaw, targetYaw) * 0.35, -0.14, 0.14);
      this.yaw += shortestAngle(this.yaw, targetYaw) * Math.min(1, dt * 12);
    } else {
      this.turnLeanTarget = 0;
    }
    const speedRatio = clamp(this.animSpeed / Math.max(0.2, speed * speedMult), 0, 1.35);
    this.walkPhase += dt * (this.prone ? 5.5 : this.sneaking ? 7.5 : 10.5) * speedRatio;
    this.stepIndex = Math.floor(this.walkPhase / Math.PI);
    if (this.moving && this.stepIndex !== this.prevStepIndex) this.stepped = true;
    this.prevStepIndex = this.stepIndex;

    // vertical movement: gravity, jumping, landing on furniture tops and floors
    const support = this.computeSupport(world);
    const wasAirborne = this.airBlend > 0.4;
    this.supportY = support;
    if (this.y > support + 0.001 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= support) {
        this.y = support;
        this.vy = 0;
      }
    } else {
      this.y = support;
      this.vy = 0;
    }
    const airborneNow = this.y > support + 0.02 || this.vy > 0.2;
    if (wasAirborne && !airborneNow) {
      this.landSquash = this.reduceMotion ? 0 : 1;
      this.landedThisFrame = true;
    }
    this.airBlend += ((airborneNow ? 1 : 0) - this.airBlend) * (1 - Math.exp(-dt * 12));
    this.landSquash *= Math.exp(-dt * 8);

    this.animate(dt);
  }

  animate(dt) {
    const k = 1 - Math.exp(-dt * 11);
    this.idleClock += dt;
    this.seatBlend = lerp(this.seatBlend, this.seated ? 1 : 0, k);
    this.crouchBlend = lerp(
      this.crouchBlend,
      this.sneaking && !this.seated && !this.prone ? 1 : 0,
      k
    );
    this.proneBlend = lerp(this.proneBlend, this.prone ? 1 : 0, k);
    this.turnLean = lerp(this.turnLean, this.turnLeanTarget, 1 - Math.exp(-dt * 10));
    this.hiddenBlend += ((this.hiddenFlag ? 1 : 0) - this.hiddenBlend) * (1 - Math.exp(-dt * 10));
    const dark = 1 - 0.4 * this.hiddenBlend;
    for (const part of this.tintParts) {
      part.material.color.copy(part.base).multiplyScalar(dark);
    }

    const {
      legL,
      legR,
      kneeL,
      kneeR,
      footL,
      footR,
      armL,
      armR,
      elbowL,
      elbowR,
      head,
      torso,
      hips,
    } = this.parts;
    const moveBlend = clamp(this.animSpeed / Math.max(0.2, this.animBaseSpeed), 0, 1);
    const idle = 1 - moveBlend;
    const pose = computeGaitPose({
      phase: this.walkPhase,
      speedNorm: moveBlend,
      crouch: this.crouchBlend,
      prone: this.proneBlend,
      seated: this.seatBlend,
      air: this.airBlend,
      landSquash: this.landSquash,
      reduceMotion: this.reduceMotion,
      idleClock: this.idleClock,
    });

    legL.rotation.x = pose.hipL;
    legR.rotation.x = pose.hipR;
    kneeL.rotation.x = pose.kneeL;
    kneeR.rotation.x = pose.kneeR;
    footL.rotation.x = pose.footL;
    footR.rotation.x = pose.footR;
    armL.rotation.x = pose.armL;
    armR.rotation.x = pose.armR;
    elbowL.rotation.x = pose.elbowL;
    elbowR.rotation.x = pose.elbowR;
    armL.rotation.z = -0.06;
    armR.rotation.z = 0.06;
    head.rotation.x = pose.headPitch;
    head.rotation.y = pose.headYaw;
    head.rotation.z = idle * Math.sin(this.idleClock * 0.6) * 0.025;
    hips.position.y = HIP_HEIGHT - pose.bodyDrop;
    torso.rotation.x = pose.bodyPitch;
    torso.rotation.y = pose.bodyTwist;
    torso.rotation.z = this.turnLean * moveBlend;

    this.model.position.set(0, -this.seatBlend * 0.36 + this.proneBlend * 0.24, 0);
    this.model.rotation.x = this.proneBlend * (Math.PI / 2 - 0.12);
    this.model.rotation.z = 0;
    this.model.scale.set(1, 1, 1);
    this.root.position.set(this.x, this.y + pose.bob, this.z);
    this.root.rotation.y = this.yaw;
    this.marker.position.y = 0.06;
  }
}
