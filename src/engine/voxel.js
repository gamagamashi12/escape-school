import * as THREE from 'three';

export const BOX = new THREE.BoxGeometry(1, 1, 1);
const materialCache = new Map();

export function mat(color, { emissive = null, opacity = 1, transparent = false } = {}) {
  const key = `${color}|${emissive}|${opacity}|${transparent}`;
  if (!materialCache.has(key)) {
    const params = { color, flatShading: true };
    if (emissive) {
      params.emissive = emissive;
      params.emissiveIntensity = 0.8;
    }
    if (transparent) {
      params.transparent = true;
      params.opacity = opacity;
    }
    materialCache.set(key, new THREE.MeshLambertMaterial(params));
  }
  return materialCache.get(key);
}

export function box(parent, x, y, z, w, h, d, color, options = {}) {
  const { castShadow = true, receiveShadow = true, material = null } = options;
  const mesh = new THREE.Mesh(BOX, material || mat(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export const PALETTES = {
  student: {
    skin: '#f0c08a',
    hair: '#3a2a20',
    top: '#2f7de1',
    bottom: '#2b3550',
    shoes: '#f0f0f0',
    backpack: '#ff7a3d',
  },
  teacher: {
    skin: '#e7b688',
    hair: '#6b4a35',
    top: '#b04a6a',
    bottom: '#3a3f4b',
    shoes: '#2b2b2b',
  },
  teacherB: {
    skin: '#d9a878',
    hair: '#2d2d33',
    top: '#2f8f6b',
    bottom: '#3b3b46',
    shoes: '#333333',
  },
  teacherC: {
    skin: '#edbe94',
    hair: '#5a3d2b',
    top: '#7d5ba6',
    bottom: '#3f3a4d',
    shoes: '#2e2e36',
  },
  principal: {
    skin: '#e0b28a',
    hair: '#b8b4ab',
    top: '#2e3a4d',
    bottom: '#212a38',
    shoes: '#15181e',
  },
  security: {
    skin: '#c99668',
    hair: '#25252b',
    top: '#27354f',
    bottom: '#1b2335',
    shoes: '#14171d',
    cap: '#1a2233',
  },
};

export function makeCharacter(palette = PALETTES.student) {
  const p = { ...PALETTES.student, backpack: null, cap: null, ...palette };
  const root = new THREE.Group();

  // Pelvis root: lowering this drops hips + torso while legs bend at the knees.
  const hips = new THREE.Group();
  hips.position.set(0, 0.72, 0);

  // Two-segment legs: hip -> thigh -> knee -> shin -> foot -> shoe.
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, 0, 0);
    box(hip, 0, -0.155, 0, 0.27, 0.31, 0.3, p.bottom);
    const knee = new THREE.Group();
    knee.position.set(0, -0.31, 0);
    box(knee, 0, -0.14, 0, 0.25, 0.28, 0.28, p.bottom);
    const foot = new THREE.Group();
    foot.position.set(0, -0.28, 0);
    box(foot, 0, -0.07, 0.04, 0.29, 0.14, 0.4, p.shoes);
    knee.add(foot);
    hip.add(knee);
    return { hip, knee, foot };
  };
  const legDataL = makeLeg(-1);
  const legDataR = makeLeg(1);
  const legL = legDataL.hip;
  const legR = legDataR.hip;

  // Upper body (local coordinates relative to hip height).
  const torso = new THREE.Group();
  box(torso, 0, 0.31, 0, 0.62, 0.62, 0.36, p.top);
  box(torso, 0, 0.06, 0, 0.64, 0.1, 0.38, p.bottom);

  // Two-segment arms: shoulder -> upper arm -> elbow -> forearm + hand.
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.43, 0.58, 0);
    box(arm, 0, -0.16, 0, 0.22, 0.32, 0.28, p.top);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);
    box(elbow, 0, -0.09, 0, 0.2, 0.18, 0.24, p.top);
    box(elbow, 0, -0.27, 0, 0.22, 0.18, 0.26, p.skin);
    arm.add(elbow);
    return { arm, elbow };
  };
  const armDataL = makeArm(-1);
  const armDataR = makeArm(1);
  const armL = armDataL.arm;
  const armR = armDataR.arm;

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0);
  box(head, 0, 0, 0, 0.48, 0.48, 0.46, p.skin);
  box(head, 0, 0.22, -0.02, 0.52, 0.16, 0.5, p.hair);
  box(head, 0, 0.06, -0.24, 0.5, 0.38, 0.08, p.hair);
  if (p.longHair) {
    box(head, 0, -0.2, -0.25, 0.44, 0.36, 0.08, p.hair);
    box(head, -0.25, -0.08, 0.02, 0.08, 0.34, 0.34, p.hair);
    box(head, 0.25, -0.08, 0.02, 0.08, 0.34, 0.34, p.hair);
  }
  box(head, -0.12, 0.0, 0.238, 0.08, 0.09, 0.03, '#1d1d24', { castShadow: false });
  box(head, 0.12, 0.0, 0.238, 0.08, 0.09, 0.03, '#1d1d24', { castShadow: false });
  if (p.glasses) {
    box(head, -0.12, 0.0, 0.265, 0.15, 0.12, 0.025, '#20242c', { castShadow: false });
    box(head, 0.12, 0.0, 0.265, 0.15, 0.12, 0.025, '#20242c', { castShadow: false });
    box(head, 0, 0.01, 0.265, 0.09, 0.025, 0.02, '#20242c', { castShadow: false });
  }
  if (p.headband) {
    box(head, 0, 0.16, 0, 0.56, 0.09, 0.54, p.headband, { castShadow: false });
  }
  if (p.hood) {
    box(torso, 0, 0.62, -0.27, 0.58, 0.46, 0.18, p.hood);
    box(torso, 0, 0.41, -0.24, 0.68, 0.16, 0.14, p.hood);
  }
  if (p.cap) {
    box(head, 0, 0.29, 0, 0.56, 0.15, 0.54, p.cap);
    box(head, 0, 0.22, 0.34, 0.5, 0.06, 0.24, p.cap);
  }

  if (p.backpack) {
    box(torso, 0, 0.33, -0.28, 0.46, 0.52, 0.2, p.backpack);
    box(torso, 0, 0.23, -0.39, 0.3, 0.22, 0.04, '#d45f26', { castShadow: false });
  }

  torso.add(armL, armR, head);
  hips.add(torso, legL, legR);
  root.add(hips);
  root.userData.parts = {
    legL,
    legR,
    kneeL: legDataL.knee,
    kneeR: legDataR.knee,
    footL: legDataL.foot,
    footR: legDataR.foot,
    armL,
    armR,
    elbowL: armDataL.elbow,
    elbowR: armDataR.elbow,
    head,
    torso,
    hips,
  };
  return root;
}

export function makeCheckerTexture(colorA, colorB) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillRect(32, 32, 32, 32);
  // subtle grout lines for a voxel tile feel
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 64);
  ctx.moveTo(0, 32);
  ctx.lineTo(64, 32);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeLabelMesh(text, { bg = '#1f2937', fg = '#ffffff', width = 1.9, height = 0.5 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = fg;
  let fontSize = 40;
  ctx.font = `bold ${fontSize}px "Trebuchet MS", monospace`;
  while (fontSize > 18 && ctx.measureText(text).width > 232) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px "Trebuchet MS", monospace`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 58);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
  );
  return mesh;
}
