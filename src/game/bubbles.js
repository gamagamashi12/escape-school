import * as THREE from 'three';

export const THOUGHTS = [
  'Did you do the homework?',
  'Shh! Teacher is looking!',
  'I am so bored...',
  'What is for lunch?',
  'Is it Friday yet?',
  'Psst, pass a note',
  'This class is endless',
  'Did you see the game?',
  'Lunch is in 20 mins',
  'I forgot my book',
  'Can I copy your notes?',
  'Teacher is turning!',
  'Zzz...',
  'Meet me at my locker',
  'Detention again?',
  'Quiz today?!',
  'My phone buzzed!',
  'I need a snack',
  'Pizza day tomorrow!',
  'Where is my pencil?',
  'Stuck in period 3...',
  'Save me a seat',
];

const cache = new Map();

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function getBubbleTexture(text) {
  if (cache.has(text)) return cache.get(text);

  const font = 'bold 26px "Trebuchet MS", sans-serif';
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = font;
  const textWidth = Math.ceil(mctx.measureText(text).width);
  const w = Math.max(112, textWidth + 46);
  const h = 68;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const bodyH = 52;
  const r = 15;
  roundRectPath(ctx, 3, 3, w - 6, bodyH, r);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141a24';
  ctx.stroke();

  // tail
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(27, bodyH - 2, 20, 6);
  ctx.beginPath();
  ctx.moveTo(26, bodyH + 1);
  ctx.lineTo(34, bodyH + 15);
  ctx.lineTo(48, bodyH + 1);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26, bodyH + 1);
  ctx.lineTo(34, bodyH + 15);
  ctx.lineTo(48, bodyH + 1);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141a24';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.fillStyle = '#141a24';
  ctx.fillText(text, w / 2, 29);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const entry = { texture, aspect: w / h };
  cache.set(text, entry);
  return entry;
}

export function makeBubbleSprite() {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  sprite.center.set(0.5, 0);
  sprite.visible = false;
  sprite.renderOrder = 5;
  return sprite;
}

export function setBubbleText(sprite, text) {
  const { texture, aspect } = getBubbleTexture(text);
  sprite.material.map = texture;
  sprite.material.needsUpdate = true;
  const height = 0.64;
  sprite.scale.set(height * aspect, height, 1);
}
