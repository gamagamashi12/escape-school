export const THIGH_LENGTH = 0.31;
export const SHIN_LENGTH = 0.28;
export const LEG_LENGTH = THIGH_LENGTH + SHIN_LENGTH;
export const HIP_HEIGHT = 0.72;
export const ANKLE_HEIGHT = 0.13;

const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function solveTwoBoneLeg({
  footTarget = { z: 0, y: -LEG_LENGTH },
  thighLength = THIGH_LENGTH,
  shinLength = SHIN_LENGTH,
  footPitch = 0,
} = {}) {
  const L1 = Math.max(0.001, thighLength);
  const L2 = Math.max(0.001, shinLength);
  let z = Number.isFinite(footTarget?.z) ? footTarget.z : 0;
  let y = Number.isFinite(footTarget?.y) ? footTarget.y : -(L1 + L2);
  let d = Math.hypot(z, y);
  const minD = Math.abs(L1 - L2) + 0.001;
  const maxD = L1 + L2;
  let clamped = false;
  if (d < 1e-6) {
    z = 0;
    y = -minD;
    d = minD;
    clamped = true;
  } else if (d > maxD) {
    const s = maxD / d;
    z *= s;
    y *= s;
    d = maxD;
    clamped = true;
  } else if (d < minD) {
    const s = minD / d;
    z *= s;
    y *= s;
    d = minD;
    clamped = true;
  }

  const cosKnee = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const kneeX = Math.acos(cosKnee);
  const phi = Math.atan2(z, -y);
  const cosHip = clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1);
  const hipOffset = Math.acos(cosHip);
  const thighForward = phi + hipOffset;
  const hipX = -thighForward;
  const footX = -(hipX + kneeX) + footPitch;
  const kneeForward = L1 * Math.sin(thighForward);

  return { hipX, kneeX, footX, kneeForward, distance: d, clamped };
}

function solveGaitLeg(phase, stride, bodyDrop, moveBlend, crouch, air) {
  const p = ((phase % TAU) + TAU) % TAU;
  const swing = p > Math.PI;
  const swingCurve = swing ? Math.sin(p - Math.PI) : 0;
  const z = stride * Math.cos(p);
  const lift = swingCurve * (0.075 + 0.045 * moveBlend) * (1 - crouch * 0.35) + air * 0.05;
  const targetY = -LEG_LENGTH + bodyDrop + lift;
  const footPitch = -swingCurve * 0.24 + (swing ? 0.04 : 0) + air * 0.18;
  const ik = solveTwoBoneLeg({ footTarget: { z, y: targetY }, footPitch });
  return { ...ik, swing, swingCurve };
}

export function computeGaitPose({
  phase = 0,
  speedNorm = 0,
  crouch = 0,
  prone = 0,
  seated = 0,
  air = 0,
  landSquash = 0,
  reduceMotion = false,
  idleClock = 0,
} = {}) {
  const move = clamp(speedNorm, 0, 1.35);
  const c = clamp(crouch, 0, 1);
  const pr = clamp(prone, 0, 1);
  const se = clamp(seated, 0, 1);
  const ai = clamp(air, 0, 1);
  const ls = clamp(landSquash, 0, 1);

  const stride = move * (0.16 + 0.025 * move) * (1 - c * 0.45) * (1 - pr * 0.5);
  const reachDrop =
    stride > 0
      ? LEG_LENGTH - Math.sqrt(Math.max(0, LEG_LENGTH * LEG_LENGTH - stride * stride))
      : 0;
  const bodyDrop =
    (c * 0.19 + reachDrop + ls * 0.06 + ai * 0.015) * (1 - se) * (1 - pr * 0.4);
  const bodyPitch = (c * 0.16 + move * 0.055 + ls * 0.08 + ai * 0.03) * (1 - pr) * (1 - se * 0.7);

  const left = solveGaitLeg(phase, stride, bodyDrop, move, c, ai);
  const right = solveGaitLeg(phase + Math.PI, stride, bodyDrop, move, c, ai);

  let hipL = left.hipX;
  let kneeL = left.kneeX;
  let footL = left.footX;
  let hipR = right.hipX;
  let kneeR = right.kneeX;
  let footR = right.footX;

  const armSwing = Math.cos(phase) * move * (0.55 - c * 0.2) * (reduceMotion ? 0.55 : 1);
  const idle = clamp(1 - move, 0, 1);
  let armL = armSwing + -0.08 - c * 0.25 + idle * (-0.06 + Math.sin(idleClock * 1.7 + 0.4) * 0.05);
  let armR = -armSwing + -0.08 - c * 0.25 + idle * (-0.06 - Math.sin(idleClock * 1.7 + 0.7) * 0.05);
  let elbowL = -(0.16 + move * 0.3 + c * 0.36) + (armSwing < 0 ? -0.12 * move : 0);
  let elbowR = -(0.16 + move * 0.3 + c * 0.36) + (armSwing > 0 ? -0.12 * move : 0);
  let headPitch = c * 0.12 + pr * 0.2 + ai * 0.04 - bodyPitch * 0.35;

  if (se > 0.001) {
    hipL = lerp(hipL, -Math.PI / 2, se);
    hipR = lerp(hipR, -Math.PI / 2, se);
    kneeL = lerp(kneeL, 0.95, se);
    kneeR = lerp(kneeR, 0.95, se);
    footL = lerp(footL, 0.62, se);
    footR = lerp(footR, 0.62, se);
    armL = lerp(armL, -0.95, se);
    armR = lerp(armR, -0.95, se);
    elbowL = lerp(elbowL, -0.35, se);
    elbowR = lerp(elbowR, -0.35, se);
  }

  if (pr > 0.001) {
    const crawl = Math.sin(phase) * move;
    hipL = lerp(hipL, -0.35 + crawl * 0.25, pr);
    hipR = lerp(hipR, -0.35 - crawl * 0.25, pr);
    kneeL = lerp(kneeL, 0.85 + crawl * 0.3, pr);
    kneeR = lerp(kneeR, 0.85 - crawl * 0.3, pr);
    footL = lerp(footL, -0.3, pr);
    footR = lerp(footR, -0.3, pr);
    armL = lerp(armL, -2.3 + crawl * 0.45, pr);
    armR = lerp(armR, -2.3 - crawl * 0.45, pr);
    elbowL = lerp(elbowL, -0.25, pr);
    elbowR = lerp(elbowR, -0.25, pr);
    headPitch = lerp(headPitch, 0.28, pr);
  }

  if (ai > 0.001) {
    hipL = lerp(hipL, -0.65, ai);
    hipR = lerp(hipR, -0.22, ai);
    kneeL = lerp(kneeL, 1.05, ai);
    kneeR = lerp(kneeR, 0.55, ai);
    footL = lerp(footL, -0.25, ai);
    footR = lerp(footR, -0.1, ai);
    armL = lerp(armL, -1.15, ai);
    armR = lerp(armR, -1.2, ai);
    elbowL = lerp(elbowL, -0.7, ai);
    elbowR = lerp(elbowR, -0.7, ai);
  }

  const bodyTwist =
    Math.sin(phase) * move * 0.09 * (1 - c * 0.4) * (reduceMotion ? 0.5 : 1) * (1 - pr) * (1 - se);
  const headYaw =
    -bodyTwist * 0.75 +
    (1 - move) * Math.sin(idleClock * 0.8) * 0.12 * (1 - pr) * (1 - se);
  const bob =
    !reduceMotion && !se && !pr ? Math.abs(Math.sin(phase)) * 0.04 * clamp(move, 0, 1) : 0;

  return {
    hipL,
    kneeL,
    footL,
    hipR,
    kneeR,
    footR,
    armL,
    armR,
    elbowL,
    elbowR,
    bodyDrop,
    bodyPitch,
    bodyTwist,
    headPitch,
    headYaw,
    bob,
  };
}
