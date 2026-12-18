import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCharacter, PALETTES } from '../engine/voxel.js';
import { raycastRects } from '../engine/collision.js';
import { NpcBrain } from './npcBrain.js';
import { bark } from './audio.js';
import { makeBubbleSprite, setBubbleText } from './bubbles.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const CONE_SEGMENTS = 22;

let colorblindCones = false;

export function setConeColorblind(enabled) {
  colorblindCones = !!enabled;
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
    if (colorblindCones) {
      this.material.color.setHSL(0.62 + 0.26 * suspicion, 0.95, 0.58);
      this.material.opacity = 0.36 + 0.22 * suspicion + (seeing ? 0.05 : 0);
    } else {
      this.material.color.setHSL(0.14 * (1 - suspicion), 1, 0.55);
      this.material.opacity = 0.32 + 0.2 * suspicion + (seeing ? 0.05 : 0);
    }
  }
}

function mergeHeadMeshes(head) {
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

const markerTextures = {};

function getMarkerTexture(char) {
  if (markerTextures[char]) return markerTextures[char];
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '900 54px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#0a0d13';
  ctx.lineJoin = 'round';
  ctx.strokeText(char, 32, 34);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(char, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  markerTextures[char] = tex;
  return tex;
}

function makeStateMarker() {
  const group = new THREE.Group();
  const makeSprite = (char, y) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getMarkerTexture(char),
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      })
    );
    sprite.center.set(0.5, 0.5);
    sprite.position.y = y;
    sprite.scale.set(0.8, 0.8, 1);
    sprite.renderOrder = 6;
    sprite.visible = false;
    group.add(sprite);
    return sprite;
  };
  const q = makeSprite('?', 2.65);
  const ex = makeSprite('!', 2.65);
  group.visible = false;
  return { group, q, ex };
}

export class NPC {
  constructor(def, grid = null) {
    this.def = def;
    this.brain = new NpcBrain(def, grid);
    this.boss = this.brain.boss;
    this.detectMult = this.brain.detectMult;
    this.moving = false;
    this.walkPhase = 0;
    this.x = this.brain.x;
    this.z = this.brain.z;
    this.yaw = this.brain.yaw;
    this.lastAlertState = '';
    this.bubble = null;
    this.bubbleShow = 0;
    this.scoldCooldown = 0;

    this.group = new THREE.Group();
    this.model = makeCharacter(PALETTES[def.palette] || PALETTES.teacher);
    if (def.scale) this.model.scale.setScalar(def.scale);
    this.parts = this.model.userData.parts;
    mergeHeadMeshes(this.parts.head);
    this.group.add(this.model);

    this.cone = new VisionCone(this.brain.range, this.brain.halfFov);
    this.group.add(this.cone.mesh);

    this.marker = makeStateMarker();
    this.group.add(this.marker.group);

    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.yaw;
  }

  get range() {
    return this.brain.range;
  }
  set range(v) {
    this.brain.range = v;
    if (this.cone) this.cone.range = v;
  }
  get suspicion() {
    return this.brain.suspicion;
  }
  set suspicion(v) {
    this.brain.suspicion = v;
  }
  get chasing() {
    return this.brain.chasing;
  }
  get caughtPlayer() {
    return this.brain.caughtPlayer;
  }
  get state() {
    return this.brain.state;
  }

  distract(x, z) {
    this.brain.distract(x, z);
  }

  hearNoise(x, z) {
    this.brain.hearNoise(x, z);
  }

  resetToCalm() {
    this.brain.resetToCalm();
  }

  fireDrill(yaw, duration = 6) {
    this.brain.fireDrill(yaw, duration);
  }

  pauseFor(seconds = 4) {
    this.brain.pauseFor(seconds);
  }

  say(text, duration = 2.2) {
    if (!this.bubble) {
      this.bubble = makeBubbleSprite();
      this.bubble.position.set(0, 2.75, 0);
      this.group.add(this.bubble);
    }
    setBubbleText(this.bubble, text);
    this.bubble.visible = true;
    this.bubbleShow = duration;
  }

  update(dt, ctx) {
    if (this.bubbleShow > 0) {
      this.bubbleShow -= dt;
      if (this.bubbleShow <= 0 && this.bubble) this.bubble.visible = false;
    }
    this.scoldCooldown = Math.max(0, this.scoldCooldown - dt);
    this.brain.update(dt, ctx);
    const b = this.brain;
    this.x = b.x;
    this.z = b.z;
    this.yaw = b.yaw;
    this.moving = b.moving;
    this.walkPhase = b.walkPhase;
    if (b.state !== this.lastAlertState) {
      const pitch = this.def.palette === 'principal' ? 3 : this.def.palette === 'security' ? 2 : 1;
      if (b.state === 'suspicious' || b.state === 'investigate') bark(pitch);
      else if (b.state === 'alert' || b.state === 'chase') bark(pitch + 2);
      this.lastAlertState = b.state;
    }

    const moveBlend = clamp(b.currentSpeed / Math.max(1, b.speed || 2), 0, 1);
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

    this.cone.updateGeometry(this.x, this.z, this.yaw, ctx.tallCover);
    this.cone.setSuspicion(b.suspicion, !!b.visible);
    if (colorblindCones) {
      this.cone.material.opacity *= 0.82 + 0.18 * Math.sin(ctx.time * 6 + this.x);
    }

    const showQ = b.state === 'suspicious' || b.state === 'investigate';
    const showEx = b.state === 'alert' || b.state === 'chase';
    this.marker.group.visible = showQ || showEx;
    this.marker.q.visible = showQ;
    this.marker.ex.visible = showEx;
    if (showQ) {
      const s = 1 + Math.sin(ctx.time * 10) * 0.06;
      this.marker.q.scale.set(0.78 * s, 0.78 * s, 1);
      this.marker.q.material.color.setHSL(0.14 * (1 - clamp(b.suspicion, 0.25, 1)), 1, 0.58);
    }
    if (showEx) {
      const s = 1 + Math.sin(ctx.time * 14) * 0.1;
      this.marker.ex.scale.set(0.9 * s, 0.9 * s, 1);
      this.marker.ex.material.color.set('#ff3b3b');
    }
  }
}
