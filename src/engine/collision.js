export function rectBounds(r) {
  return {
    minX: r.x - r.w / 2,
    maxX: r.x + r.w / 2,
    minZ: r.z - r.d / 2,
    maxZ: r.z + r.d / 2,
  };
}

export function resolveCircle(x, z, radius, rects) {
  for (let iter = 0; iter < 3; iter++) {
    let touched = false;
    for (const r of rects) {
      const { minX, maxX, minZ, maxZ } = rectBounds(r);
      const cx = Math.max(minX, Math.min(x, maxX));
      const cz = Math.max(minZ, Math.min(z, maxZ));
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      touched = true;
      if (d2 > 1e-9) {
        const dist = Math.sqrt(d2);
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        const penL = x - minX;
        const penR = maxX - x;
        const penT = z - minZ;
        const penB = maxZ - z;
        const m = Math.min(penL, penR, penT, penB);
        if (m === penL) x = minX - radius;
        else if (m === penR) x = maxX + radius;
        else if (m === penT) z = minZ - radius;
        else z = maxZ + radius;
      }
    }
    if (!touched) break;
  }
  return { x, z };
}

export function moveCircle(x, z, dx, dz, radius, rects) {
  return resolveCircle(x + dx, z + dz, radius, rects);
}

export function segmentIntersectsRect(ax, az, bx, bz, r) {
  const { minX, maxX, minZ, maxZ } = rectBounds(r);
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;

  const clip = (p, q) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };

  return (
    clip(-dx, ax - minX) &&
    clip(dx, maxX - ax) &&
    clip(-dz, az - minZ) &&
    clip(dz, maxZ - az)
  );
}

export function rayRectDistance(ox, oz, dx, dz, r, maxDist) {
  const { minX, maxX, minZ, maxZ } = rectBounds(r);
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return Infinity;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return Infinity;
  } else {
    let t1 = (minZ - oz) / dz;
    let t2 = (maxZ - oz) / dz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }

  if (tmin <= 0.001) return Infinity;
  return Math.min(tmin, tmax);
}

export function raycastRects(ox, oz, dx, dz, maxDist, rects) {
  let best = maxDist;
  for (const r of rects) {
    const d = rayRectDistance(ox, oz, dx, dz, r, best);
    if (d < best) best = d;
  }
  return best;
}
