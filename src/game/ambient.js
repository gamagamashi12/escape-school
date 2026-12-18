import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, makeCharacter } from '../engine/voxel.js';
import { THOUGHTS, makeBubbleSprite, setBubbleText } from './bubbles.js';
import { hashString, mulberry32 } from './rng.js';

const TOPS = [
  '#2f7de1',
  '#e04f5f',
  '#f0a836',
  '#5cb85c',
  '#9b59b6',
  '#e67e22',
  '#3fb6c4',
  '#d35d9b',
  '#f4d35e',
  '#7d5fff',
  '#e8e8e8',
  '#2c3e50',
];
const BOTTOMS = ['#2b3550', '#3b4252', '#4a4e69', '#2f3e46', '#5c4d7d', '#3d405b', '#6b705c'];
const SKINS = ['#f0c08a', '#e8b07a', '#d29a6b', '#b97f52', '#8d5a3b', '#f5cfa5'];
const HAIRS = ['#2f2118', '#4a3324', '#1c1c22', '#6b4a35', '#a0703c', '#d9b380', '#8a3b2e'];
const SHOES = ['#f0f0f0', '#2b2b2b', '#d9534f', '#3b7dd8', '#333a45'];
const BACKPACKS = ['#ff7a3d', '#e04f5f', '#3fb6c4', '#f0a836', '#7d5fff', null, null, null];

function makePalette(rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    top: pick(TOPS),
    bottom: pick(BOTTOMS),
    shoes: pick(SHOES),
    backpack: pick(BACKPACKS),
    cap: rng() < 0.1 ? pick(TOPS) : null,
    longHair: rng() < 0.35,
  };
}

const ADULT_TOPS = ['#455a75', '#6b4b52', '#5e6b4f', '#7a6a4a', '#4f4a63', '#8a5a3c', '#3f5a6b'];
const ADULT_HAIRS = ['#2f2118', '#4a3324', '#6b4a35', '#b8b4ab', '#8d8a80', '#555049'];

function makeAdultPalette(rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return {
    skin: pick(SKINS),
    hair: pick(ADULT_HAIRS),
    top: pick(ADULT_TOPS),
    bottom: pick(BOTTOMS),
    shoes: '#2b2b2b',
    backpack: null,
    cap: null,
    longHair: rng() < 0.25,
  };
}

function makeJanitorPalette(rng) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  return {
    skin: pick(SKINS),
    hair: pick(['#2f2118', '#4a3324', '#b8b4ab']),
    top: '#3f7a5c',
    bottom: '#33423b',
    shoes: '#23282b',
    backpack: null,
    cap: '#2f5a46',
    longHair: false,
  };
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class AmbientStudent {
  constructor(def, seedKey = '') {
    this.def = def;
    this.mode = def.mode || 'idle';
    this.role = def.role || 'student';
    const rng = mulberry32(hashString(JSON.stringify(def) + seedKey));
    let palette;
    if (this.role === 'janitor') palette = makeJanitorPalette(rng);
    else if (this.role === 'adult') palette = makeAdultPalette(rng);
    else palette = makePalette(rng);
    const scale =
      this.role === 'student' ? 0.92 + rng() * 0.12 : this.role === 'adult' ? 0.98 + rng() * 0.08 : 1.02;
    this.phase = rng() * 12;
    this.fidget = rng() * 6;
    this.scale = scale;

    this.group = new THREE.Group();
    this.model = makeCharacter(palette);
    this.model.scale.setScalar(scale);
    this.parts = this.model.userData.parts;
    this.group.add(this.model);

    if (this.role === 'janitor') this.addJanitorProps();

    this.moving = false;
    this.walkPhase = rng() * 6;
    this.currentSpeed = 0;
    this.seated = this.mode === 'sit';
    this.bubbleTimer = 1.5 + rng() * 18;
    this.bubbleShow = 0;
    this.bubbleY = (this.seated ? 1.98 : 2.08) * scale;
    this.bubble = null;
    this.chat = def.chat || null;
    this.chatActive = false;
    this.canTalk = false;
    this.chatCooldown = rng() * 1.5;
    this.chatLine = 0;
    this.chatLineTimer = 0;
    this.chatLookYaw = null;
    this.silenced = false;
    this.snitchTimer = 2 + rng() * 4;
    this.mergedIdle = this.mode !== 'walk' && this.role !== 'janitor' && !def.raiseHand;

    if (this.mode === 'walk') {
      this.waypoints = def.waypoints;
      this.speed = def.speed ?? 1.4;
      this.pause = def.pause ?? 0.6;
      this.x = def.start ? def.start.x : this.waypoints[0].x;
      this.z = def.start ? def.start.z : this.waypoints[0].z;
      this.targetIndex = this.waypoints.length > 1 ? 1 : 0;
      const t = this.waypoints[this.targetIndex];
      this.yaw = Math.atan2(t.x - this.x, t.z - this.z);
      this.waitTimer = def.startWait ?? 0;
      this.baseY = 0;
    } else {
      this.x = def.x;
      this.z = def.z;
      this.baseYaw = def.yaw ?? 0;
      this.yaw = this.baseYaw;
      this.baseY = this.seated ? (def.seatHeight ?? 0.36) - 0.72 * scale : 0;
    }

    if (this.seated) {
      const { legL, legR, armL, armR } = this.parts;
      legL.rotation.x = -Math.PI / 2;
      legR.rotation.x = -Math.PI / 2;
      armL.rotation.x = -0.95;
      armR.rotation.x = -0.95;
    }
    if (this.mergedIdle) this.mergeIdleModel();
    this.mergeHeadMeshes();

    this.group.position.set(this.x, this.baseY, this.z);
    this.group.rotation.y = this.yaw;
  }

  mergeIdleModel() {
    this.model.updateMatrixWorld(true);
    const modelInverse = new THREE.Matrix4().copy(this.model.matrixWorld).invert();
    const headMeshes = new Set();
    this.parts.head.traverse((obj) => {
      if (obj.isMesh) headMeshes.add(obj);
    });
    const groups = new Map();
    this.model.traverse((obj) => {
      if (!obj.isMesh || headMeshes.has(obj)) return;
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      const geo = obj.geometry.clone();
      const local = new THREE.Matrix4().multiplyMatrices(modelInverse, obj.matrixWorld);
      geo.applyMatrix4(local);
      groups.get(key).push({ mesh: obj, geo, material: obj.material });
    });
    for (const entries of groups.values()) {
      for (const entry of entries) entry.mesh.parent?.remove(entry.mesh);
      const merged = mergeGeometries(
        entries.map((entry) => entry.geo),
        false
      );
      if (!merged) {
        for (const entry of entries) {
          this.model.add(entry.mesh);
          entry.geo.dispose();
        }
        continue;
      }
      const mesh = new THREE.Mesh(merged, entries[0].material);
      mesh.castShadow = entries[0].mesh.castShadow;
      mesh.receiveShadow = entries[0].mesh.receiveShadow;
      this.model.add(mesh);
      for (const entry of entries) entry.geo.dispose();
    }
  }

  mergeHeadMeshes() {
    const head = this.parts.head;
    head.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(head.matrixWorld).invert();
    const groups = new Map();
    head.traverse((obj) => {
      if (!obj.isMesh) return;
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      const geo = obj.geometry.clone();
      const local = new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
      geo.applyMatrix4(local);
      groups.get(key).push({ mesh: obj, geo, material: obj.material });
    });
    for (const entries of groups.values()) {
      for (const entry of entries) entry.mesh.parent?.remove(entry.mesh);
      const merged = mergeGeometries(
        entries.map((entry) => entry.geo),
        false
      );
      if (!merged) {
        for (const entry of entries) head.add(entry.mesh);
        continue;
      }
      const mesh = new THREE.Mesh(merged, entries[0].material);
      mesh.castShadow = entries[0].mesh.castShadow;
      mesh.receiveShadow = entries[0].mesh.receiveShadow;
      head.add(mesh);
      for (const entry of entries) entry.geo.dispose();
    }
  }

  updateWalk(dt, t, legL, legR, armL, armR) {
    const targetSpeed = this.waitTimer > 0 ? 0 : this.speed;
    this.currentSpeed += (targetSpeed - this.currentSpeed) * (1 - Math.exp(-dt * 8));
    if (this.waitTimer > 0) {
      this.waitTimer -= dt;
    } else {
      const target = this.waypoints[this.targetIndex];
      const dx = target.x - this.x;
      const dz = target.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        this.waitTimer = this.pause;
        this.targetIndex = (this.targetIndex + 1) % this.waypoints.length;
        this.currentSpeed = 0;
      } else {
        const step = Math.min(dist, this.currentSpeed * dt);
        this.x += (dx / dist) * step;
        this.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        this.yaw += shortestAngle(this.yaw, targetYaw) * Math.min(1, dt * 6.5);
        this.walkPhase += dt * (2.5 + this.currentSpeed * 3.3);
      }
    }
    this.moving = this.currentSpeed > 0.12;

    const moveBlend = Math.min(1.35, this.currentSpeed / Math.max(0.2, this.speed));
    const swing = Math.sin(this.walkPhase) * moveBlend;
    const k = 1 - Math.exp(-dt * 12);
    legL.rotation.x += (swing * 0.78 - legL.rotation.x) * k;
    legR.rotation.x += (-swing * 0.78 - legR.rotation.x) * k;
    armL.rotation.x += (-swing * 0.5 - armL.rotation.x) * k;
    armR.rotation.x += (swing * 0.5 - armR.rotation.x) * k;
    const bob = Math.abs(Math.sin(this.walkPhase)) * 0.04 * moveBlend;
    this.group.position.set(this.x, bob, this.z);
    this.group.rotation.y = this.yaw;
  }

  addJanitorProps() {
    const mop = new THREE.Group();
    mop.position.set(0.5, 0, 0.18);
    mop.rotation.z = -0.12;
    box(mop, 0, 0.78, 0, 0.06, 1.55, 0.06, '#9a7345');
    box(mop, 0, 0.03, 0.6, 0.34, 0.08, 0.22, '#dfe7ea', { castShadow: false });
    box(mop, 0, 0.09, 0.6, 0.3, 0.06, 0.16, '#b9c6cb', { castShadow: false });
    this.model.add(mop);
    this.mop = mop;

    const bucket = new THREE.Group();
    bucket.position.set(-0.56, 0, 0.26);
    box(bucket, 0, 0.2, 0, 0.38, 0.4, 0.38, '#4f6b7a');
    box(bucket, 0, 0.41, 0, 0.42, 0.05, 0.42, '#3d5665', { castShadow: false });
    box(bucket, 0, 0.62, 0, 0.04, 0.42, 0.04, '#8fa0ab', { castShadow: false });
    this.model.add(bucket);
  }

  ensureBubble() {
    if (!this.bubble) {
      this.bubble = makeBubbleSprite();
      this.bubble.position.set(0, this.bubbleY, 0);
      this.group.add(this.bubble);
    }
    return this.bubble;
  }

  showChatLine() {
    const lines = this.chat?.lines || THOUGHTS;
    const bubble = this.ensureBubble();
    setBubbleText(bubble, lines[this.chatLine % lines.length]);
    bubble.visible = true;
  }

  say(text, duration = 2.4) {
    const bubble = this.ensureBubble();
    setBubbleText(bubble, text);
    bubble.visible = true;
    this.bubbleShow = duration;
  }

  startChat() {
    if (!this.chat || this.chatActive) return false;
    if (this.role === 'snitch') this.silenced = true;
    this.chatActive = true;
    this.canTalk = false;
    this.chatLine = 0;
    this.chatLineTimer = 0;
    this.showChatLine();
    return true;
  }

  updateBubble(dt, player) {
    if (!this.chatActive && this.bubbleShow > 0) {
      this.bubbleShow -= dt;
      if (this.bubbleShow <= 0 && this.bubble) this.bubble.visible = false;
      return;
    }
    if (this.chat) {
      this.canTalk = false;
      if (!player) return;
      const radius = this.chat.radius ?? 2.2;
      const dist = Math.hypot(player.x - this.x, player.z - this.z);
      if (this.chatActive) {
        this.chatLookYaw = Math.atan2(player.x - this.x, player.z - this.z);
        if (dist > radius * 1.35 || player.seated) {
          this.chatActive = false;
          this.chatCooldown = 3.5;
          if (this.bubble) this.bubble.visible = false;
          return;
        }
        this.chatLineTimer += dt;
        if (this.chatLineTimer > 3.2) {
          this.chatLineTimer = 0;
          this.chatLine += 1;
          this.showChatLine();
        }
        return;
      }
      this.canTalk = dist < radius && !player.seated;
      return;
    }

    if (this.bubbleShow > 0) {
      this.bubbleShow -= dt;
      if (this.bubbleShow <= 0 && this.bubble) this.bubble.visible = false;
      return;
    }
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      const bubble = this.ensureBubble();
      const phrase = THOUGHTS[Math.floor(Math.random() * THOUGHTS.length)];
      setBubbleText(bubble, phrase);
      bubble.visible = true;
      this.bubbleShow = 2.6 + Math.random() * 1.6;
      this.bubbleTimer = 12 + Math.random() * 20;
    }
  }

  update(dt, time, player) {
    const t = time + this.phase;
    const { legL, legR, armL, armR, head } = this.parts;
    this.updateBubble(dt, player);
    if (this.mop) {
      this.mop.rotation.x = -0.22 + Math.sin(t * 2.4) * 0.18;
      this.mop.rotation.z = -0.12 + Math.sin(t * 1.7) * 0.06;
    }

    if (this.mode === 'walk') {
      this.updateWalk(dt, t, legL, legR, armL, armR);
      return;
    }

    if (this.seated) {
      head.rotation.y = Math.sin(t * 0.7) * 0.32 + Math.sin(t * 1.9 + this.fidget) * 0.14;
      head.rotation.x = Math.sin(t * 0.5 + this.fidget) * 0.05;
      if (this.def.raiseHand) {
        armR.rotation.x = -2.65 + Math.sin(t * 1.2 + this.fidget) * 0.08;
        armR.rotation.z = 0.16;
        armL.rotation.x = -0.95 + Math.sin(t * 1.4) * 0.05;
      } else {
        armR.rotation.x = -0.95 + Math.sin(t * 2.1 + this.fidget) * 0.07;
        armL.rotation.x = -0.95 + Math.sin(t * 1.3 + 0.7) * 0.04;
      }
      this.group.position.set(
        this.x,
        this.baseY + Math.sin(t * 1.4) * 0.008,
        this.z
      );
      this.group.rotation.y = this.yaw + Math.sin(t * 0.35) * 0.035;
      return;
    }

    // standing / chatting
    const targetYaw = this.chatActive
      ? this.chatLookYaw ?? this.baseYaw
      : this.baseYaw + Math.sin(t * 0.45) * 0.32;
    this.group.rotation.y +=
      shortestAngle(this.group.rotation.y, targetYaw) * (1 - Math.exp(-dt * 6));
    head.rotation.y = this.chatActive ? 0 : Math.sin(t * 0.9) * 0.4;
    armL.rotation.x += (-0.18 + Math.sin(t * 1.7 + this.fidget) * 0.12 - armL.rotation.x) * 0.2;
    armR.rotation.x += (-0.18 - Math.sin(t * 1.7 + this.fidget) * 0.12 - armR.rotation.x) * 0.2;
    this.group.position.set(this.x, Math.abs(Math.sin(t * 1.4 + this.fidget)) * 0.02, this.z);
  }
}
