import { getPropShape } from './layout.js';

export function buildMinimapScene(def) {
  const f = def.floor || { x: 0, z: 0, w: 10, d: 10 };
  const bounds = { x: f.x, z: f.z, w: f.w, d: f.d };
  const walls = [];
  for (const w of def.walls || []) walls.push({ x: w.x, z: w.z, w: w.w, d: w.d });
  for (const b of def.blocks || []) walls.push({ x: b.x, z: b.z, w: b.w, d: b.d });
  const props = [];
  for (const prop of def.props || []) {
    const shape = getPropShape(prop);
    if (!shape) continue;
    props.push({ x: shape.rect.x, z: shape.rect.z, w: shape.rect.w, d: shape.rect.d, cover: shape.cover });
  }
  const items = [];
  if (def.keycard) items.push({ x: def.keycard.x, z: def.keycard.z, type: 'keycard' });
  for (const pickup of def.pickups || []) {
    items.push({ x: pickup.x, z: pickup.z, type: 'key' });
  }
  const ex = def.exit || null;
  return {
    bounds,
    walls,
    props,
    items,
    exit: ex ? { x: ex.x, z: ex.z, radius: ex.radius ?? 1 } : null,
    stairs: def.stairs || [],
    elevator: def.elevator || null,
    floorIndex: def.floorIndex ?? 0,
    floorLabel: def.floorLabel || null,
    floorColors: { a: def.mood?.floorA || '#c9b48a', b: def.mood?.floorB || '#bfa97d' },
  };
}

export function makeMinimapProjector(bounds, width, height, pad = 8) {
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  const scale = Math.min(innerW / Math.max(0.01, bounds.w), innerH / Math.max(0.01, bounds.d));
  const drawW = bounds.w * scale;
  const drawH = bounds.d * scale;
  const ox = (width - drawW) / 2;
  const oy = (height - drawH) / 2;
  const minX = bounds.x - bounds.w / 2;
  const minZ = bounds.z - bounds.d / 2;
  return {
    scale,
    offsetX: ox,
    offsetY: oy,
    width,
    height,
    toCanvas(x, z) {
      return { x: ox + (x - minX) * scale, y: oy + (z - minZ) * scale };
    },
    rectToCanvas(rect) {
      return {
        x: ox + (rect.x - rect.w / 2 - minX) * scale,
        y: oy + (rect.z - rect.d / 2 - minZ) * scale,
        w: rect.w * scale,
        h: rect.d * scale,
      };
    },
  };
}

function npcColor(npc) {
  const st = npc.state;
  if (st === 'alert' || st === 'chase') return { cone: 'rgba(255, 77, 77, 0.26)', dot: '#ff4d4d' };
  if (st === 'investigate') return { cone: 'rgba(255, 158, 61, 0.2)', dot: '#ff9e3d' };
  if (st === 'suspicious' || (npc.suspicion || 0) > 0.25) {
    return { cone: 'rgba(255, 224, 102, 0.17)', dot: '#ffe066' };
  }
  return { cone: 'rgba(255, 224, 102, 0.11)', dot: '#ffd166' };
}

export function drawMinimap(ctx, scene, state = {}, width, height) {
  if (!ctx || !scene) return;
  const proj = makeMinimapProjector(scene.bounds, width, height, 7);
  ctx.clearRect(0, 0, width, height);

  const floor = proj.rectToCanvas(scene.bounds);
  ctx.fillStyle = scene.floorColors?.a || '#c9b48a';
  ctx.fillRect(floor.x, floor.y, floor.w, floor.h);
  ctx.fillStyle = scene.floorColors?.b || '#bfa97d';
  ctx.globalAlpha = 0.18;
  const tile = Math.max(8, Math.min(floor.w, floor.h) / 6);
  for (let y = floor.y; y < floor.y + floor.h; y += tile) {
    for (let x = floor.x; x < floor.x + floor.w; x += tile) {
      if ((Math.round((x - floor.x) / tile) + Math.round((y - floor.y) / tile)) % 2 === 0) continue;
      ctx.fillRect(x, y, Math.min(tile, floor.x + floor.w - x), Math.min(tile, floor.y + floor.h - y));
    }
  }
  ctx.globalAlpha = 1;

  const npcs = state.npcs || [];
  for (const npc of npcs) {
    const p = proj.toCanvas(npc.x, npc.z);
    const radius = Math.max(4, (npc.range ?? 7) * proj.scale);
    const half = npc.halfFov ?? 0.65;
    const yaw = npc.yaw ?? 0;
    const baseAngle = Math.atan2(Math.cos(yaw), Math.sin(yaw));
    ctx.fillStyle = npcColor(npc).cone;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, radius, baseAngle - half, baseAngle + half);
    ctx.closePath();
    ctx.fill();
  }

  for (const stair of scene.stairs || []) {
    const r = proj.rectToCanvas(stair);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.fillRect(r.x, r.y, Math.max(2, r.w), Math.max(2, r.h));
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(r.x, r.y, Math.max(2, r.w), Math.max(2, r.h));
    ctx.beginPath();
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const len = Math.min(r.w, r.h) * 0.32;
    ctx.moveTo(cx - len, cy + len);
    ctx.lineTo(cx + len, cy - len);
    ctx.stroke();
  }

  if (scene.elevator) {
    const e = scene.elevator;
    const r = proj.rectToCanvas({ x: e.x, z: e.z, w: e.w, d: e.d });
    ctx.fillStyle = 'rgba(159, 232, 255, 0.25)';
    ctx.fillRect(r.x, r.y, Math.max(3, r.w), Math.max(3, r.h));
    ctx.strokeStyle = '#9fe8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, Math.max(3, r.w), Math.max(3, r.h));
    ctx.fillStyle = '#9fe8ff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', r.x + r.w / 2, r.y + r.h / 2);
  }

  for (const prop of scene.props) {
    const r = proj.rectToCanvas(prop);
    ctx.fillStyle = prop.cover === 'tall' ? '#4d6488' : '#8098b8';
    ctx.fillRect(r.x, r.y, Math.max(1.5, r.w), Math.max(1.5, r.h));
  }

  for (const wall of scene.walls) {
    const r = proj.rectToCanvas(wall);
    ctx.fillStyle = '#1c2536';
    ctx.fillRect(r.x, r.y, Math.max(1.5, r.w), Math.max(1.5, r.h));
  }

  ctx.strokeStyle = 'rgba(10, 13, 19, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(floor.x + 1, floor.y + 1, floor.w - 2, floor.h - 2);

  const exit = scene.exit;
  if (exit) {
    const ep = proj.toCanvas(exit.x, exit.z);
    const size = Math.max(7, (exit.radius ?? 1) * proj.scale * 1.5);
    ctx.fillStyle = state.exitLocked ? '#ff8f6b' : '#3ee08c';
    ctx.fillRect(ep.x - size / 2, ep.y - size / 2, size, size);
    ctx.strokeStyle = 'rgba(10, 13, 19, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ep.x - size / 2, ep.y - size / 2, size, size);
  }

  const items = state.items || scene.items || [];
  for (const item of items) {
    const ip = proj.toCanvas(item.x, item.z);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(ip.x, ip.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 13, 19, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  for (const npc of npcs) {
    const p = proj.toCanvas(npc.x, npc.z);
    ctx.fillStyle = npcColor(npc).dot;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 13, 19, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  if (state.player) {
    const pp = proj.toCanvas(state.player.x, state.player.z);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(-(state.player.yaw ?? 0));
    ctx.fillStyle = '#54e6ff';
    ctx.strokeStyle = '#07131a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-5.5, -5);
    ctx.lineTo(0, -2.2);
    ctx.lineTo(5.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
