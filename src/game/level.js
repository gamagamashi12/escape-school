import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOX, box, makeCheckerTexture, makeLabelMesh } from '../engine/voxel.js';
import { NPC } from './npc.js';
import { AmbientStudent } from './ambient.js';
import { WALL_TOP, computeLayout } from './layout.js';
import { segmentIntersectsRect } from '../engine/collision.js';
import { hasLineOfSight, inVisionCone } from './detection.js';
import { gridFromColliders, findPath, smoothPath, pathLength } from './navgrid.js';

const WALL_H = 3.2;
const WALL_CUTAWAY_OPACITY = 0.2;
const rad = (deg) => (deg * Math.PI) / 180;

let glowTexture = null;

function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 210, 80, 0.5)');
  grad.addColorStop(1, 'rgba(255, 200, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

function makeGlowSprite(color = 0xffd66b, scale = 1.4, opacity = 0.7) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

function buildDesk(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const wood = '#b98552';
  const dark = '#7a5636';
  box(g, 0, 0.84, 0, 1.6, 0.12, 0.8, wood);
  box(g, -0.7, 0.39, -0.3, 0.1, 0.78, 0.1, dark);
  box(g, 0.7, 0.39, -0.3, 0.1, 0.78, 0.1, dark);
  box(g, -0.7, 0.39, 0.3, 0.1, 0.78, 0.1, dark);
  box(g, 0.7, 0.39, 0.3, 0.1, 0.78, 0.1, dark);
  box(g, 0, 0.5, 0.24, 1.42, 0.34, 0.06, dark);
  const chairWood = '#8a5c38';
  const legMetal = '#5c6672';
  box(g, 0, 0.3, 0.92, 0.5, 0.08, 0.5, chairWood);
  box(g, -0.2, 0.14, 0.72, 0.06, 0.28, 0.06, legMetal);
  box(g, 0.2, 0.14, 0.72, 0.06, 0.28, 0.06, legMetal);
  box(g, -0.2, 0.14, 1.12, 0.06, 0.28, 0.06, legMetal);
  box(g, 0.2, 0.14, 1.12, 0.06, 0.28, 0.06, legMetal);
  box(g, 0, 0.63, 1.15, 0.5, 0.58, 0.07, chairWood);
  box(g, -0.42, 0.93, 0.02, 0.42, 0.05, 0.3, '#f7f3e8', { castShadow: false });
  box(g, 0.42, 0.93, -0.06, 0.3, 0.07, 0.22, '#d9534f', { castShadow: false });
  box(g, 0.38, 0.97, -0.06, 0.24, 0.02, 0.18, '#f7f3e8', { castShadow: false });
  parent.add(g);
}

function buildLockers(parent, x, z, count, color, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  const w = 0.9 * count;
  const base = color || '#5b84a8';
  const dark = '#3c5f7e';
  for (let i = 0; i < count; i++) {
    const lx = -w / 2 + 0.45 + i * 0.9;
    box(g, lx, 1.15, 0, 0.84, 2.3, 0.8, base);
    box(g, lx, 2.33, 0, 0.9, 0.08, 0.86, dark);
    box(g, lx, 1.88, 0.405, 0.5, 0.06, 0.02, dark, { castShadow: false });
    box(g, lx, 1.74, 0.405, 0.5, 0.06, 0.02, dark, { castShadow: false });
    box(g, lx + 0.27, 1.15, 0.42, 0.07, 0.32, 0.05, '#e8e3d6', { castShadow: false });
  }
  parent.add(g);
}

function buildBench(parent, x, z, w, color, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  const legColor = '#6f5236';
  box(g, 0, 0.42, 0, w, 0.14, 0.8, color);
  box(g, -w / 2 + 0.22, 0.18, -0.28, 0.12, 0.36, 0.12, legColor);
  box(g, w / 2 - 0.22, 0.18, -0.28, 0.12, 0.36, 0.12, legColor);
  box(g, -w / 2 + 0.22, 0.18, 0.28, 0.12, 0.36, 0.12, legColor);
  box(g, w / 2 - 0.22, 0.18, 0.28, 0.12, 0.36, 0.12, legColor);
  parent.add(g);
}

function buildBookshelf(parent, x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  const w = 2.2;
  const h = 2.4;
  const d = 0.6;
  box(g, 0, h / 2, 0, w, h, d, '#8a5a34');
  box(g, 0, h / 2, d / 2 + 0.01, w - 0.16, h - 0.16, 0.02, '#5d3b20', { castShadow: false });
  const colors = ['#d9534f', '#f0ad4e', '#5bc0de', '#5cb85c', '#9b59b6', '#e8e1d0', '#e07a3f'];
  const rows = [0.48, 1.08, 1.68];
  for (let r = 0; r < rows.length; r++) {
    const ry = rows[r];
    box(g, 0, ry - 0.06, d / 2 + 0.03, w - 0.16, 0.06, 0.07, '#6b4425', { castShadow: false });
    for (let i = 0; i < 8; i++) {
      const bw = 0.16 + ((i * 7 + r * 3) % 3) * 0.03;
      const bh = 0.32 + ((i * 5 + r) % 3) * 0.05;
      const bx = -(w - 0.3) / 2 + 0.08 + i * ((w - 0.26) / 8);
      box(g, bx, ry + bh / 2, d / 2 + 0.05, bw, bh, 0.1, colors[(i + r * 2) % colors.length], {
        castShadow: false,
      });
    }
  }
  parent.add(g);
}

function buildCabinet(parent, x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  box(g, 0, 1.05, 0, 1.4, 2.1, 0.7, '#7d8fa3');
  box(g, 0, 2.12, 0, 1.46, 0.08, 0.76, '#5c6c7d', { castShadow: false });
  box(g, 0, 1.05, 0.36, 0.04, 1.9, 0.02, '#55667a', { castShadow: false });
  box(g, -0.2, 1.15, 0.37, 0.07, 0.26, 0.04, '#dfe6ee', { castShadow: false });
  box(g, 0.2, 1.15, 0.37, 0.07, 0.26, 0.04, '#dfe6ee', { castShadow: false });
  parent.add(g);
}

function buildCounter(parent, x, z, w, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  const depth = 1.5;
  const h = 1.15;
  box(g, 0, h / 2, 0, w, h, depth, '#41678a');
  box(g, 0, h + 0.06, 0, w + 0.16, 0.12, depth + 0.16, '#d8cdb8');
  box(g, 0, 0.35, depth / 2 + 0.01, w, 0.36, 0.02, '#2f4e6b', { castShadow: false });
  box(g, -w * 0.28, h + 0.16, 0, 0.5, 0.08, 0.36, '#2b3440', { castShadow: false });
  box(g, w * 0.3, h + 0.15, 0.1, 0.36, 0.06, 0.28, '#f7f3e8', { castShadow: false });
  parent.add(g);
}

function buildPodium(parent, x, z, w, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  box(g, 0, 0.55, 0, w, 1.1, 1.2, '#7a5636');
  box(g, 0, 1.12, 0, w + 0.1, 0.08, 1.3, '#a97a4d');
  box(g, 0, 1.18, 0, 0.34, 0.06, 0.4, '#2e333b', { castShadow: false });
  box(g, 0, 1.24, -0.04, 0.08, 0.2, 0.08, '#454c56', { castShadow: false });
  parent.add(g);
}

function buildBlackboard(parent, x, z, w) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  box(g, 0, 1.95, 0, w, 1.85, 0.08, '#6b4a2f');
  box(g, 0, 1.95, 0.05, w - 0.18, 1.66, 0.05, '#235341', { castShadow: false });
  box(g, 0, 1.02, 0.1, w - 0.1, 0.08, 0.16, '#8a6a45', { castShadow: false });
  box(g, -w * 0.25, 2.15, 0.085, w * 0.3, 0.06, 0.02, '#e8efe6', { castShadow: false });
  box(g, -w * 0.3, 1.9, 0.085, w * 0.22, 0.05, 0.02, '#e8efe6', { castShadow: false });
  box(g, -w * 0.2, 1.65, 0.085, w * 0.34, 0.05, 0.02, '#e8efe6', { castShadow: false });
  box(g, w * 0.27, 2.0, 0.085, w * 0.16, 0.05, 0.02, '#ffd166', { castShadow: false });
  box(g, -0.4, 1.08, 0.12, 0.16, 0.05, 0.05, '#f2f2f2', { castShadow: false });
  box(g, 0.2, 1.08, 0.12, 0.14, 0.05, 0.05, '#ffd166', { castShadow: false });
  parent.add(g);
}

function buildPlanter(parent, x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  box(g, 0, 0.28, 0, 1.1, 0.56, 1.1, '#a97a4d');
  box(g, 0, 0.58, 0, 0.96, 0.06, 0.96, '#5a3d26', { castShadow: false });
  box(g, -0.18, 0.8, -0.14, 0.5, 0.45, 0.5, '#3f8f4f');
  box(g, 0.2, 0.9, 0.12, 0.42, 0.58, 0.42, '#4aa35c');
  box(g, 0.04, 0.72, 0.28, 0.3, 0.35, 0.3, '#378048');
  parent.add(g);
}

function buildDoor(parent, door) {
  const g = new THREE.Group();
  g.position.set(door.x, 0, door.z);
  g.rotation.y = rad(door.rot ?? 0);
  const width = door.width ?? 2.2;
  const h = 2.6;
  const frame = '#2b3544';
  const panel = '#0a0f16';

  box(g, -width / 2 - 0.08, h / 2, 0, 0.18, h, 0.34, frame);
  box(g, width / 2 + 0.08, h / 2, 0, 0.18, h, 0.34, frame);
  box(g, 0, h + 0.08, 0, width + 0.34, 0.16, 0.34, frame);
  box(g, 0, h + 0.26, 0, width * 0.5, 0.18, 0.06, '#5de39b', {
    castShadow: false,
    material: new THREE.MeshBasicMaterial({ color: '#5de39b', toneMapped: false }),
  });

  const thresholdMat = new THREE.MeshBasicMaterial({
    color: '#030508',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  box(g, 0, 0.03, 0, width, 0.025, 0.7, '#030508', {
    material: thresholdMat,
    castShadow: false,
    receiveShadow: false,
  });

  const makePanel = (side) => {
    const p = new THREE.Group();
    p.position.set((side * width) / 4, 0, 0);
    box(p, 0, 1.28, 0, width / 2 - 0.03, 2.45, 0.14, panel);
    box(p, 0, 1.82, 0.075, width / 2 - 0.22, 0.5, 0.02, '#1e3348', { castShadow: false });
    box(p, 0, 1.05, 0.075, width / 2 - 0.22, 0.55, 0.02, '#15283a', { castShadow: false });
    box(p, -side * (width / 4 - 0.13), 1.14, 0.1, 0.06, 0.22, 0.05, '#c9d3df', {
      castShadow: false,
    });
    g.add(p);
    return p;
  };
  const left = makePanel(-1);
  const right = makePanel(1);

  parent.add(g);
  return { group: g, left, right, width, thresholdMat, open: 0 };
}

function buildTrophyCase(parent, x, z, rot) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rad(rot);
  const wood = '#5e432c';
  box(g, 0, 1.0, 0, 1.8, 2.0, 0.8, wood);
  box(g, 0, 0.08, 0, 1.9, 0.16, 0.9, '#3f2d1e');
  box(g, 0, 2.04, 0, 1.9, 0.1, 0.9, '#7c5c3b', { castShadow: false });
  box(g, 0, 1.15, -0.3, 1.6, 1.6, 0.04, '#4a3423', { castShadow: false });
  const glass = new THREE.MeshLambertMaterial({
    color: '#bfe9f5',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  box(g, 0, 1.15, 0.41, 1.6, 1.6, 0.03, '#bfe9f5', {
    material: glass,
    castShadow: false,
    receiveShadow: false,
  });
  box(g, 0, 0.55, 0.05, 1.55, 0.07, 0.55, '#7c5c3b', { castShadow: false });
  box(g, 0, 1.1, 0.05, 1.55, 0.07, 0.55, '#7c5c3b', { castShadow: false });
  box(g, 0, 1.65, 0.05, 1.55, 0.07, 0.55, '#7c5c3b', { castShadow: false });
  const gold = '#ffd05a';
  const trophy = (tx, ty, tz) => {
    box(g, tx, ty + 0.08, tz, 0.2, 0.06, 0.2, '#8a6b1f', { castShadow: false });
    box(g, tx, ty + 0.17, tz, 0.06, 0.14, 0.06, gold, { castShadow: false });
    box(g, tx, ty + 0.3, tz, 0.22, 0.16, 0.14, gold, { castShadow: false });
    box(g, tx, ty + 0.4, tz, 0.1, 0.05, 0.1, '#fff0b0', { castShadow: false });
  };
  trophy(-0.55, 0.62, 0.02);
  trophy(0, 0.62, 0.02);
  trophy(0.55, 0.62, 0.02);
  trophy(-0.45, 1.17, 0.02);
  trophy(0.3, 1.17, 0.02);
  trophy(-0.1, 1.72, 0.02);
  parent.add(g);
}

function buildBleachers(parent, prop) {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);
  g.rotation.y = rad(prop.rot ?? 0);
  const w = prop.w ?? 8;
  const d = prop.d ?? 3;
  const tiers = 3;
  const tierDepth = d / tiers;
  for (let i = 0; i < tiers; i++) {
    const h = 0.5 * (i + 1);
    const z = -d / 2 + tierDepth * (i + 0.5);
    box(g, 0, h / 2, z, w, h, tierDepth, i % 2 ? '#8b95a0' : '#9aa4ae');
    box(g, 0, h + 0.04, z, w + 0.06, 0.08, tierDepth - 0.12, '#a97a4d');
  }
  parent.add(g);
}

function buildStage(parent, prop) {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);
  const w = prop.w ?? 8;
  const d = prop.d ?? 3;
  box(g, 0, 0.3, 0, w, 0.6, d, '#8a6a48');
  box(g, 0, 0.62, 0, w + 0.1, 0.06, d + 0.1, '#b08a5c');
  box(g, 0, 0.12, d / 2 - 0.02, w, 0.24, 0.05, '#6e523a', { castShadow: false });
  parent.add(g);
}

function buildFlagpole(parent, prop) {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);
  box(g, 0, 3.2, 0, 0.14, 6.4, 0.14, '#cfd6db');
  box(g, 0, 6.46, 0, 0.22, 0.2, 0.22, '#e8c34a');
  const color = prop.color ?? '#d04b4b';
  box(g, 0.9, 5.6, 0, 1.7, 0.9, 0.05, color);
  box(g, 0.9, 5.6, 0, 1.7, 0.1, 0.06, '#f4f1e8', { castShadow: false });
  parent.add(g);
}

function buildHoop(parent, prop) {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);
  g.rotation.y = rad(prop.rot ?? 0);
  box(g, 0, 1.9, 0, 0.18, 3.8, 0.18, '#3a3f47');
  box(g, 0, 3.45, 0.5, 1.5, 1.0, 0.08, '#f4f1e8');
  box(g, 0, 3.45, 0.45, 1.0, 0.55, 0.04, '#c96f3f', { castShadow: false });
  const rimGeo = new THREE.TorusGeometry(0.34, 0.05, 6, 14);
  rimGeo.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, new THREE.MeshLambertMaterial({ color: '#e2703a' }));
  rim.position.set(0, 2.85, 0.95);
  rim.castShadow = true;
  g.add(rim);
  box(g, 0, 2.85, 0.8, 0.12, 0.06, 0.2, '#e2703a', { castShadow: false });
  parent.add(g);
}

export class Level {
  constructor(def) {
    this.def = def;
    this.group = new THREE.Group();
    const layout = computeLayout(def);
    this.colliders = layout.colliders;
    this.tallCover = layout.tallCover;
    this.lowCover = layout.lowCover;
    this.proneColliders = this.colliders.filter((c) => !c.crawlUnder);
    this.climbables = this.colliders.filter((c) => c.climbable);
    this.doorCollider = null;
    this.doorColliderActive = false;
    if (def.door) {
      const rot = def.door.rot ?? 0;
      const swapped = ((rot % 180) + 180) % 180 !== 0;
      const width = def.door.width ?? 2.2;
      this.doorCollider = {
        x: def.door.x,
        z: def.door.z,
        w: swapped ? 0.5 : width,
        d: swapped ? width : 0.5,
        top: WALL_TOP,
        climbable: false,
        crawlUnder: false,
      };
      this.colliders.push(this.doorCollider);
      this.tallCover.push(this.doorCollider);
      this.proneColliders.push(this.doorCollider);
      this.doorColliderActive = true;
    }
    this.navGrid = gridFromColliders(def, this.colliders);
    this.lockers = this.colliders.filter((c) => c.top === 2.3 && c.climbable);
    this.wetFloors = [];
    this.stickyNotes = [];
    this.npcs = [];
    this.students = [];
    this.items = [];
    this.exitVisuals = null;
    this.door = null;
    this.chatTarget = null;
    this.chatCandidate = null;
    this.wallOccluders = [];
    this.time = 0;

    this.propRoot = new THREE.Group();
    this.group.add(this.propRoot);
    this.buildFloor();
    this.buildWalls();
    this.buildBlocks();
    for (const prop of def.props || []) this.buildProp(prop);
    this.mergeStaticProps();
    for (const sign of def.signs || []) this.buildSign(sign);
    if (def.court) this.buildCourt(def.court);
    this.buildExit(def.exit);
    if (def.door) this.door = buildDoor(this.group, def.door);
    if (def.keycard) this.buildItem(def.keycard, 'keycard');
    for (const pickup of def.pickups || []) this.buildItem(pickup, 'key');
    for (const npcDef of def.npcs || []) {
      const npc = new NPC(npcDef, this.navGrid);
      this.npcs.push(npc);
      this.group.add(npc.group);
    }
    const studentDefs = def.students || [];
    for (let i = 0; i < studentDefs.length; i++) {
      const student = new AmbientStudent(studentDefs[i], `${def.id}-${i}`);
      this.students.push(student);
      this.group.add(student.group);
    }
    this.buildJanitorProps();
  }

  buildJanitorProps() {
    for (const student of this.students) {
      if (student.role !== 'janitor') continue;
      this.addWetFloor(student.x - 0.5, student.z + 0.6);
      this.addWetFloor(student.x + 0.9, student.z + 0.3);
      const cart = new THREE.Group();
      cart.position.set(student.x + 1.25, 0, student.z - 0.55);
      box(cart, 0, 0.45, 0, 1.2, 0.6, 0.8, '#4f6b7a');
      box(cart, 0, 0.78, 0, 1.16, 0.08, 0.76, '#dfe7ea', { castShadow: false });
      box(cart, -0.45, 0.16, 0.35, 0.18, 0.18, 0.18, '#23282b');
      box(cart, 0.45, 0.16, 0.35, 0.18, 0.18, 0.18, '#23282b');
      this.group.add(cart);
      const rect = {
        x: cart.position.x,
        z: cart.position.z,
        w: 1.2,
        d: 0.8,
        top: 0.9,
        climbable: false,
        crawlUnder: false,
      };
      this.colliders.push(rect);
      this.lowCover.push(rect);
      this.proneColliders.push(rect);
    }
  }

  addWetFloor(x, z) {
    const geo = new THREE.CircleGeometry(0.72, 18);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({
      color: '#79c7e8',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.025, z);
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.wetFloors.push({ x, z, radius: 0.72, mesh });
  }

  wetFloorAt(x, z) {
    for (const wet of this.wetFloors) {
      if (Math.hypot(wet.x - x, wet.z - z) < wet.radius) return true;
    }
    return false;
  }

  placeStickyNote(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0.025, z);
    box(group, 0, 0.01, 0, 0.5, 0.02, 0.35, '#ffe066');
    const label = makeLabelMesh('BACK IN 5', {
      bg: '#ffe066',
      fg: '#3a2d05',
      width: 0.5,
      height: 0.18,
    });
    label.rotation.x = -Math.PI / 2;
    label.position.y = 0.03;
    group.add(label);
    this.group.add(group);
    this.stickyNotes.push({ x, z, group, used: false });
  }

  updateStickyNotes() {
    for (const note of this.stickyNotes) {
      if (note.used) continue;
      for (const npc of this.npcs) {
        if (!['patrol', 'scan', 'return'].includes(npc.state)) continue;
        if (Math.hypot(npc.x - note.x, npc.z - note.z) > 0.85) continue;
        npc.pauseFor(4);
        npc.say('Back in 5...', 2.2);
        note.used = true;
        note.group.visible = false;
        break;
      }
    }
  }

  getWorld() {
    return {
      colliders: this.colliders,
      proneColliders: this.proneColliders,
      climbables: this.climbables,
    };
  }

  buildFloor() {
    const f = this.def.floor;
    const mood = this.def.mood;
    const tex = makeCheckerTexture(mood.floorA, mood.floorB);
    tex.repeat.set(f.w / 2, f.d / 2);
    const geo = new THREE.PlaneGeometry(f.w, f.d);
    geo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
    floor.position.set(f.x, 0, f.z);
    floor.receiveShadow = true;
    this.group.add(floor);

    const groundGeo = new THREE.PlaneGeometry(180, 180);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshLambertMaterial({ color: mood.ground || '#7d9a63' })
    );
    ground.position.set(f.x, -0.04, f.z);
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  addWallOccluder(rect, entries) {
    const materials = [];
    for (const { mesh, color, castShadow = true, receiveShadow = true } of entries) {
      const material = new THREE.MeshLambertMaterial({
        color,
        flatShading: true,
        transparent: true,
        opacity: 1,
      });
      mesh.material = material;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      materials.push(material);
    }
    this.wallOccluders.push({ rect, materials, opacity: 1, target: 1 });
  }

  buildWalls() {
    const mood = this.def.mood;
    for (const w of this.def.walls) {
      const body = box(this.group, w.x, WALL_H / 2, w.z, w.w, WALL_H, w.d, mood.wall);
      const trim = box(this.group, w.x, WALL_H - 0.08, w.z, w.w + 0.08, 0.16, w.d + 0.08, mood.trim, {
        castShadow: false,
      });
      this.addWallOccluder(
        { x: w.x, z: w.z, w: w.w, d: w.d },
        [
          { mesh: body, color: mood.wall },
          { mesh: trim, color: mood.trim, castShadow: false },
        ]
      );
    }
  }

  buildBlocks() {
    const mood = this.def.mood;
    for (const b of this.def.blocks || []) {
      const body = box(this.group, b.x, WALL_H / 2, b.z, b.w, WALL_H, b.d, mood.wall);
      const trim = box(this.group, b.x, WALL_H - 0.08, b.z, b.w + 0.08, 0.16, b.d + 0.08, mood.trim, {
        castShadow: false,
      });
      const roofColor = b.roof || '#8fa0b0';
      const roof = box(this.group, b.x, WALL_H + 0.02, b.z, b.w - 1.2, 0.06, b.d - 1.2, roofColor, {
        castShadow: false,
      });
      const roofStripe = box(this.group, b.x, WALL_H + 0.05, b.z, b.w - 2.4, 0.06, 0.3, '#6f8092', {
        castShadow: false,
      });
      this.addWallOccluder(
        { x: b.x, z: b.z, w: b.w, d: b.d },
        [
          { mesh: body, color: mood.wall },
          { mesh: trim, color: mood.trim, castShadow: false },
          { mesh: roof, color: roofColor, castShadow: false },
          { mesh: roofStripe, color: '#6f8092', castShadow: false },
        ]
      );
    }
  }

  updateCutaway(camPos, player, dt) {
    if (!this.wallOccluders.length || !camPos || !player) return;
    const k = 1 - Math.exp(-dt * 11);
    for (const occ of this.wallOccluders) {
      const blocked = segmentIntersectsRect(camPos.x, camPos.z, player.x, player.z, occ.rect);
      occ.target = blocked ? WALL_CUTAWAY_OPACITY : 1;
      occ.opacity += (occ.target - occ.opacity) * k;
      for (const material of occ.materials) {
        material.opacity = occ.opacity;
        material.depthWrite = occ.opacity > 0.85;
      }
    }
  }

  resetCutaway() {
    for (const occ of this.wallOccluders) {
      occ.opacity = 1;
      occ.target = 1;
      for (const material of occ.materials) {
        material.opacity = 1;
        material.depthWrite = true;
      }
    }
  }

  buildCourt(court) {
    const lineMat = new THREE.MeshLambertMaterial({ color: '#f2ecdd' });
    const paintMat = new THREE.MeshLambertMaterial({
      color: '#c96f3f',
      transparent: true,
      opacity: 0.7,
    });
    const y = 0.025;
    const t = 0.14;
    const left = court.x - court.w / 2;
    const right = court.x + court.w / 2;
    const near = court.z - court.d / 2;
    const far = court.z + court.d / 2;
    const line = (x, z, w, d) =>
      box(this.group, x, y, z, w, 0.02, d, '#f2ecdd', {
        material: lineMat,
        castShadow: false,
        receiveShadow: false,
      });
    line(court.x, near, court.w, t);
    line(court.x, far, court.w, t);
    line(left, court.z, t, court.d);
    line(right, court.z, t, court.d);
    line(court.x, court.z, t, court.d);

    const circleGeo = new THREE.RingGeometry(1.5, 1.64, 40);
    circleGeo.rotateX(-Math.PI / 2);
    const circle = new THREE.Mesh(circleGeo, lineMat);
    circle.position.set(court.x, y, court.z);
    this.group.add(circle);

    box(this.group, left + 2.6, y, court.z, 5.0, 0.015, 4.6, '#c96f3f', {
      material: paintMat,
      castShadow: false,
      receiveShadow: false,
    });
    box(this.group, right - 2.6, y, court.z, 5.0, 0.015, 4.6, '#c96f3f', {
      material: paintMat,
      castShadow: false,
      receiveShadow: false,
    });
  }

  buildProp(prop) {
    const { type, x, z, rot = 0 } = prop;
    const parent = this.propRoot || this.group;
    switch (type) {
      case 'desk':
        buildDesk(parent, x, z);
        break;
      case 'lockers':
        buildLockers(parent, x, z, prop.count ?? 2, prop.color ?? null, rot);
        break;
      case 'bench':
        buildBench(parent, x, z, prop.w ?? 2.4, prop.color ?? '#a97a4d', rot);
        break;
      case 'bookshelf':
        buildBookshelf(parent, x, z, rot);
        break;
      case 'cabinet':
        buildCabinet(parent, x, z, rot);
        break;
      case 'counter':
        buildCounter(parent, x, z, prop.w ?? 7.5, rot);
        break;
      case 'podium':
        buildPodium(parent, x, z, prop.w ?? 2.4, rot);
        break;
      case 'blackboard':
        buildBlackboard(parent, x, z, prop.w ?? 4.6);
        break;
      case 'trophyCase':
        buildTrophyCase(parent, x, z, rot);
        break;
      case 'bleachers':
        buildBleachers(parent, prop);
        break;
      case 'stage':
        buildStage(parent, prop);
        break;
      case 'flagpole':
        buildFlagpole(parent, prop);
        break;
      case 'hoop':
        buildHoop(parent, prop);
        break;
      case 'plant':
      case 'planter':
        buildPlanter(parent, x, z, rot);
        break;
      default:
        break;
    }
  }

  mergeStaticProps() {
    if (!this.propRoot) return;
    this.propRoot.updateMatrixWorld(true);
    const groups = new Map();
    this.propRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      const geo = obj.geometry.clone();
      geo.applyMatrix4(obj.matrixWorld);
      groups.get(key).push({ mesh: obj, geo, material: obj.material });
    });
    this.propRoot.clear();
    for (const entries of groups.values()) {
      const merged = mergeGeometries(
        entries.map((e) => e.geo),
        false
      );
      if (!merged) {
        for (const e of entries) {
          this.propRoot.add(e.mesh);
          e.geo.dispose();
        }
        continue;
      }
      const mesh = new THREE.Mesh(merged, entries[0].material);
      mesh.castShadow = entries[0].mesh.castShadow;
      mesh.receiveShadow = entries[0].mesh.receiveShadow;
      this.propRoot.add(mesh);
      for (const e of entries) e.geo.dispose();
    }
  }

  buildSign(sign) {
    const mesh = makeLabelMesh(sign.text, {
      bg: sign.bg ?? '#1f2937',
      fg: sign.fg ?? '#ffffff',
      width: sign.width ?? 1.9,
      height: sign.height ?? 0.5,
    });
    mesh.position.set(sign.x, sign.y, sign.z);
    mesh.rotation.y = sign.rotY ?? 0;
    this.group.add(mesh);
  }

  buildExit(exit) {
    const g = new THREE.Group();
    g.position.set(exit.x, 0, exit.z);

    const padMat = new THREE.MeshLambertMaterial({
      color: 0x3ee08c,
      emissive: 0x1b8a52,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.9,
    });
    const size = exit.radius * 1.7;
    box(g, 0, 0.035, 0, size, 0.05, size, '#3ee08c', { material: padMat, castShadow: false });

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x4df0a0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      toneMapped: false,
    });
    const glow = box(g, 0, 1.2, 0, size * 0.86, 2.4, size * 0.86, '#4df0a0', {
      material: glowMat,
      castShadow: false,
      receiveShadow: false,
    });

    const halo = makeGlowSprite(0x4df0a0, size * 2.4, 0.45);
    halo.position.set(0, 1.1, 0);
    g.add(halo);

    this.group.add(g);
    this.exitVisuals = { padMat, glowMat, glow, halo };
  }

  buildItem(itemDef, type) {
    const y = itemDef.y ?? 1.15;
    const group = new THREE.Group();
    group.position.set(itemDef.x, y, itemDef.z);
    const spin = new THREE.Group();
    const goldMat = new THREE.MeshLambertMaterial({
      color: 0xffd23f,
      emissive: 0x7a5a00,
      emissiveIntensity: 0.8,
    });

    if (type === 'keycard') {
      box(spin, 0, 0, 0, 0.34, 0.48, 0.06, '#ffd23f', { material: goldMat });
      box(spin, 0, 0.14, 0.035, 0.26, 0.08, 0.02, '#3a2f06', { castShadow: false });
      box(spin, 0, -0.08, 0.035, 0.16, 0.16, 0.02, '#fff1b0', { castShadow: false });
      spin.rotation.x = -0.3;
    } else {
      box(spin, -0.18, 0.08, 0, 0.3, 0.07, 0.06, '#ffd23f', { material: goldMat });
      box(spin, 0.04, 0.08, 0, 0.16, 0.07, 0.06, '#ffd23f', { material: goldMat });
      box(spin, 0.16, 0.03, 0, 0.06, 0.17, 0.06, '#ffd23f', { material: goldMat });
      box(spin, 0.16, -0.05, 0, 0.13, 0.06, 0.06, '#ffd23f', { material: goldMat });
      const ringGeo = new THREE.TorusGeometry(0.14, 0.04, 6, 12);
      const ring = new THREE.Mesh(ringGeo, goldMat);
      ring.position.set(-0.36, 0.08, 0);
      spin.add(ring);
      spin.rotation.z = 0.2;
    }
    group.add(spin);
    const halo = makeGlowSprite(0xffd66b, 1.5, 0.75);
    halo.position.set(0, 0.05, 0);
    group.add(halo);

    this.group.add(group);
    const item = {
      x: itemDef.x,
      z: itemDef.z,
      y,
      type,
      group,
      spin,
      halo,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
    };
    this.items.push(item);
    return item;
  }

  collectItem(item) {
    const idx = this.items.indexOf(item);
    if (idx === -1) return;
    this.group.remove(item.group);
    this.items.splice(idx, 1);
  }

  getNearbyLocker(x, z, maxDist = 1.3) {
    let best = null;
    let bestDist = maxDist;
    for (const r of this.lockers) {
      const nx = Math.max(r.x - r.w / 2, Math.min(x, r.x + r.w / 2));
      const nz = Math.max(r.z - r.d / 2, Math.min(z, r.z + r.d / 2));
      const d = Math.hypot(x - nx, z - nz);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  pathDistance(ax, az, bx, bz) {
    if (!this.navGrid) return Infinity;
    const raw = findPath(this.navGrid, { x: ax, z: az }, { x: bx, z: bz });
    if (!raw) return Infinity;
    return pathLength(smoothPath(this.navGrid, raw));
  }

  distract(x, z, radius = 6) {
    for (const npc of this.npcs) {
      if (npc.boss && npc.chasing) continue;
      if (Math.hypot(npc.x - x, npc.z - z) > radius) continue;
      const visible = hasLineOfSight(x, z, npc.x, npc.z, this.tallCover, [], false, 0);
      if (visible || this.pathDistance(x, z, npc.x, npc.z) <= radius) npc.distract(x, z);
    }
  }

  emitNoise(x, z, radius) {
    if (!radius || radius <= 0) return;
    for (const npc of this.npcs) {
      if (npc.boss && npc.chasing) continue;
      if (Math.hypot(npc.x - x, npc.z - z) > radius) continue;
      if (this.pathDistance(x, z, npc.x, npc.z) <= radius) npc.hearNoise(x, z);
    }
  }

  setDoorCollider(active) {
    if (!this.doorCollider || active === this.doorColliderActive) return;
    this.doorColliderActive = active;
    const lists = [this.colliders, this.tallCover, this.proneColliders];
    for (const list of lists) {
      const i = list.indexOf(this.doorCollider);
      if (active && i < 0) list.push(this.doorCollider);
      else if (!active && i >= 0) list.splice(i, 1);
    }
  }

  updateDoor(dt, player) {
    if (!this.door || !player) return;
    const exit = this.def.exit;
    const requiredKeys = exit.requiresKeys ?? 0;
    const locked = (!!exit.requiresKey && !player.hasKey) || player.keys < requiredKeys;
    const dist = Math.hypot(player.x - this.door.group.position.x, player.z - this.door.group.position.z);
    const target = !locked && dist < 3.4 ? 1 : 0;
    const d = this.door;
    d.open += (target - d.open) * (1 - Math.exp(-dt * 8));
    const slide = (d.width / 2) * d.open;
    d.left.position.x = -d.width / 4 - slide;
    d.right.position.x = d.width / 4 + slide;
    d.thresholdMat.opacity = 0.95 * (1 - d.open) + 0.04;
    this.setDoorCollider(d.open < 0.55);
  }

  update(dt, ctx) {
    this.time += dt;
    const fullCtx = { ...ctx, time: this.time };
    this.updateDoor(dt, ctx.player);
    for (const npc of this.npcs) npc.update(dt, fullCtx);

    this.updateStickyNotes();
    this.chatTarget = null;
    this.chatCandidate = null;
    let chatDist = Infinity;
    let talkDist = Infinity;
    for (const student of this.students) {
      student.update(dt, this.time, ctx.player);
      if (!ctx.player) continue;
      const d = Math.hypot(student.x - ctx.player.x, student.z - ctx.player.z);
      if (student.chatActive && d < chatDist) {
        chatDist = d;
        this.chatTarget = student;
      } else if (!student.chatActive && student.canTalk && d < talkDist) {
        talkDist = d;
        this.chatCandidate = student;
      }
    }

    for (const npc of this.npcs) {
      if (npc.scoldCooldown > 0) continue;
      if (!['patrol', 'scan', 'return'].includes(npc.state)) continue;
      for (const student of this.students) {
        if (student.mode !== 'walk' || !student.moving || (student.speed || 0) < 2.5) continue;
        if (Math.hypot(student.x - npc.x, student.z - npc.z) > npc.range) continue;
        if (!inVisionCone(npc.x, npc.z, npc.yaw, student.x, student.z, npc.range, npc.halfFov)) {
          continue;
        }
        if (!hasLineOfSight(npc.x, npc.z, student.x, student.z, this.tallCover, [], false, 0)) {
          continue;
        }
        npc.distract(student.x, student.z);
        npc.say('No running!', 2);
        npc.scoldCooldown = 6;
        break;
      }
    }

    if (ctx.player) {
      for (const student of this.students) {
        if (student.role !== 'snitch' || student.silenced || student.chatActive) continue;
        student.snitchTimer -= dt;
        if (student.snitchTimer > 0) continue;
        if (ctx.player.seated || ctx.player.inLocker || ctx.grace) continue;
        const d = Math.hypot(student.x - ctx.player.x, student.z - ctx.player.z);
        if (d > 5) continue;
        if (
          !hasLineOfSight(
            student.x,
            student.z,
            ctx.player.x,
            ctx.player.z,
            this.tallCover,
            [],
            false,
            0
          )
        ) {
          continue;
        }
        student.snitchTimer = 8;
        student.say("Miss! Someone's sneaking!", 2.6);
        let teacher = null;
        let best = Infinity;
        for (const npc of this.npcs) {
          if (npc.boss && npc.chasing) continue;
          const nd = Math.hypot(npc.x - student.x, npc.z - student.z);
          if (nd < best) {
            best = nd;
            teacher = npc;
          }
        }
        if (teacher) {
          teacher.distract(ctx.player.x, ctx.player.z);
          teacher.say('Who is sneaking?', 2);
        }
      }
    }

    if (this.exitVisuals) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
      this.exitVisuals.glowMat.opacity = 0.1 + 0.1 * pulse;
      this.exitVisuals.padMat.emissiveIntensity = 0.7 + 0.5 * pulse;
      if (this.exitVisuals.halo) this.exitVisuals.halo.material.opacity = 0.32 + 0.16 * pulse;
    }
    for (const item of this.items) {
      item.group.position.y = item.baseY + Math.sin(this.time * 3 + item.phase) * 0.08;
      item.spin.rotation.y += dt * 2;
      if (item.halo) item.halo.material.opacity = 0.58 + 0.2 * Math.sin(this.time * 4 + item.phase);
    }
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry !== BOX) {
        obj.geometry.dispose();
      }
    });
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
