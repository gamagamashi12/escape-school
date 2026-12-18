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

  // Legs (pivot at hip so they can swing)
  const legL = new THREE.Group();
  legL.position.set(-0.16, 0.72, 0);
  box(legL, 0, -0.33, 0, 0.27, 0.66, 0.3, p.bottom);
  box(legL, 0, -0.66, 0.04, 0.29, 0.14, 0.4, p.shoes);

  const legR = new THREE.Group();
  legR.position.set(0.16, 0.72, 0);
  box(legR, 0, -0.33, 0, 0.27, 0.66, 0.3, p.bottom);
  box(legR, 0, -0.66, 0.04, 0.29, 0.14, 0.4, p.shoes);

  // Torso
  box(root, 0, 1.03, 0, 0.62, 0.62, 0.36, p.top);
  box(root, 0, 0.78, 0, 0.64, 0.1, 0.38, p.bottom);

  // Arms (pivot at shoulder)
  const armL = new THREE.Group();
  armL.position.set(-0.43, 1.3, 0);
  box(armL, 0, -0.27, 0, 0.22, 0.56, 0.28, p.top);
  box(armL, 0, -0.61, 0, 0.22, 0.16, 0.26, p.skin);

  const armR = new THREE.Group();
  armR.position.set(0.43, 1.3, 0);
  box(armR, 0, -0.27, 0, 0.22, 0.56, 0.28, p.top);
  box(armR, 0, -0.61, 0, 0.22, 0.16, 0.26, p.skin);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.58, 0);
  box(head, 0, 0, 0, 0.48, 0.48, 0.46, p.skin);
  box(head, 0, 0.22, -0.02, 0.52, 0.16, 0.5, p.hair);
  box(head, 0, 0.06, -0.24, 0.5, 0.38, 0.08, p.hair);
  if (p.longHair) {
    box(head, 0, -0.2, -0.25, 0.44, 0.36, 0.08, p.hair);
  }
  box(head, -0.12, 0.0, 0.238, 0.08, 0.09, 0.03, '#1d1d24', { castShadow: false });
  box(head, 0.12, 0.0, 0.238, 0.08, 0.09, 0.03, '#1d1d24', { castShadow: false });
  if (p.cap) {
    box(head, 0, 0.29, 0, 0.56, 0.15, 0.54, p.cap);
    box(head, 0, 0.22, 0.34, 0.5, 0.06, 0.24, p.cap);
  }

  if (p.backpack) {
    box(root, 0, 1.05, -0.28, 0.46, 0.52, 0.2, p.backpack);
    box(root, 0, 0.95, -0.39, 0.3, 0.22, 0.04, '#d45f26', { castShadow: false });
  }

  root.add(legL, legR, armL, armR, head);
  root.userData.parts = { legL, legR, armL, armR, head };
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
  ctx.font = 'bold 40px "Trebuchet MS", monospace';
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
