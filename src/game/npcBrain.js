import { sensePlayer, stepSuspicion } from './detection.js';
import { moveCircle } from '../engine/collision.js';
import { findPath, smoothPath, nearestNavPoint } from './navgrid.js';

const shortestAngle = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const ALERT_GRACE = 0.4;
const LOST_SUSPICIOUS_TIME = 1.0;
const INVESTIGATE_LOOK_TIME = 3.0;
const CHASE_LOST_TIME = 4.0;
const SUSPICION_FLOOR = 0.2;
const SUSPICIOUS_THRESHOLD = 0.35;
const NPC_RADIUS = 0.36;

export class NpcBrain {
  constructor(def, grid) {
    this.def = def;
    this.grid = grid || null;
    this.kind = def.type === 'patrol' ? 'patrol' : 'scan';
    this.state = this.kind;
    this.range = def.range ?? 7.5;
    this.halfFov = def.halfFov ?? 0.68;
    this.speed = def.speed ?? 2;
    this.pause = def.pause ?? 1;
    this.boss = !!def.boss;
    this.chaser = this.boss || def.palette === 'security';
    this.chaseSpeed = def.chaseSpeed ?? (this.boss ? 3.0 : 2.7);
    this.detectMult = def.detectMult ?? 1;

    this.suspicion = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.currentSpeed = 0;
    this.chasing = false;
    this.caughtPlayer = false;
    this.bark = null;

    this.lastKnown = null;
    this.lostTimer = 0;
    this.sighted = false;
    this.investigateTimer = 0;
    this.investigateYaw = 0;
    this.path = null;
    this.pathIndex = 0;
    this.repathTimer = 0;
    this.alertTimer = 0;
    this.drillTimer = 0;
    this.drillYaw = 0;
    this.pauseTimer = 0;

    if (this.kind === 'patrol') {
      this.waypoints = def.waypoints;
      this.x = def.start ? def.start.x : this.waypoints[0].x;
      this.z = def.start ? def.start.z : this.waypoints[0].z;
      this.targetIndex = this.waypoints.length > 1 ? 1 : 0;
      const t = this.waypoints[this.targetIndex];
      this.yaw = Math.atan2(t.x - this.x, t.z - this.z);
      this.waitTimer = def.startWait ?? 0;
      this.returnTarget = null;
    } else {
      this.x = def.x;
      this.z = def.z;
      this.seq = def.sequence;
      this.seqIndex = def.startIndex ?? 0;
      this.scanTimer = 0;
      this.turning = false;
      this.turnTime = def.turnTime ?? 0.7;
      this.fromYaw = this.seq[this.seqIndex].yaw;
      this.toYaw = this.fromYaw;
      this.yaw = this.fromYaw;
      this.returnTarget = null;
    }
  }

  get isCalm() {
    return this.state === this.kind || this.state === 'return';
  }

  fireDrill(yaw, duration = 6) {
    this.resetToCalm();
    this.drillTimer = duration;
    this.drillYaw = yaw;
  }

  pauseFor(seconds = 4) {
    this.pauseTimer = Math.max(this.pauseTimer, seconds);
    this.currentSpeed = 0;
    this.moving = false;
  }

  resetToCalm() {
    this.state = this.kind;
    this.suspicion = 0;
    this.caughtPlayer = false;
    this.chasing = false;
    this.alertTimer = 0;
    this.lastKnown = null;
    this.lostTimer = 0;
    this.path = null;
    this.investigateTimer = 0;
    this.currentSpeed = 0;
    this.moving = false;
    this.sighted = false;
    this.bark = null;
    this.waitTimer = 0;
    this.pauseTimer = 0;
    if (this.kind === 'scan') {
      this.scanTimer = 0;
      this.turning = false;
      this.yaw = this.seq[this.seqIndex].yaw;
    }
  }

  enterSuspicious(x, z) {
    if (this.state === 'alert' || this.state === 'chase') return;
    this.state = 'suspicious';
    this.lastKnown = { x, z };
    this.lostTimer = 0;
    this.path = null;
    this.chasing = false;
    if (this.suspicion >= 1) this.enterAlert();
  }

  enterAlert() {
    this.suspicion = 1;
    this.bark = 'HEY!';
    if (this.chaser) {
      this.state = 'chase';
      this.chasing = true;
      this.lostTimer = 0;
      this.repathTimer = 0;
      this.path = null;
    } else {
      this.state = 'alert';
      this.alertTimer = ALERT_GRACE;
      this.caughtPlayer = false;
    }
  }

  enterInvestigate(x, z, force = false) {
    if (!force && (this.state === 'alert' || this.state === 'chase')) return;
    this.state = 'investigate';
    this.lastKnown = { x, z };
    this.investigateTimer = 0;
    this.lostTimer = 0;
    this.chasing = false;
    this.setPathTo(x, z);
  }

  enterReturn() {
    this.state = 'return';
    this.chasing = false;
    this.investigateTimer = 0;
    if (this.kind === 'patrol') {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < this.waypoints.length; i++) {
        const d = Math.hypot(this.waypoints[i].x - this.x, this.waypoints[i].z - this.z);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      this.targetIndex = best;
      const wp = this.waypoints[best];
      this.returnTarget = { x: wp.x, z: wp.z };
    } else {
      this.returnTarget = { x: this.def.x, z: this.def.z };
    }
    this.setPathTo(this.returnTarget.x, this.returnTarget.z);
  }

  hearNoise(x, z) {
    if (this.state === 'alert' || this.state === 'chase') return;
    if (this.state === 'suspicious' || this.state === 'investigate') {
      this.lastKnown = { x, z };
      this.lostTimer = 0;
      this.investigateTimer = 0;
      this.setPathTo(x, z);
      return;
    }
    this.enterSuspicious(x, z);
  }

  distract(x, z) {
    if (this.state === 'alert' || this.state === 'chase') return;
    this.enterInvestigate(x, z);
  }

  setPathTo(x, z) {
    if (!this.grid) {
      this.path = [{ x, z }];
      this.pathIndex = 0;
      return;
    }
    const raw = findPath(this.grid, { x: this.x, z: this.z }, { x, z });
    if (!raw || raw.length < 2) {
      const nearest = nearestNavPoint(this.grid, x, z);
      this.path = nearest ? [nearest] : [];
      this.pathIndex = 0;
      return;
    }
    this.path = smoothPath(this.grid, raw);
    this.pathIndex = 1;
  }

  turnToward(targetYaw, dt, rate = 7) {
    this.yaw += shortestAngle(this.yaw, targetYaw) * Math.min(1, dt * rate);
  }

  moveToward(x, z, speed, dt, colliders) {
    const dx = x - this.x;
    const dz = z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return 0;
    this.currentSpeed += (speed - this.currentSpeed) * (1 - Math.exp(-dt * 7));
    const step = Math.min(dist, this.currentSpeed * dt);
    if (colliders && colliders.length) {
      const res = moveCircle(this.x, this.z, (dx / dist) * step, (dz / dist) * step, NPC_RADIUS, colliders);
      this.x = res.x;
      this.z = res.z;
    } else {
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
    }
    this.turnToward(Math.atan2(dx, dz), dt, 7);
    this.moving = this.currentSpeed > 0.12;
    this.walkPhase += dt * (3 + this.currentSpeed * 3.4);
    return dist;
  }

  followPath(dt, speed, colliders) {
    if (!this.path || this.pathIndex >= this.path.length) {
      this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 10));
      this.moving = false;
      return true;
    }
    const p = this.path[this.pathIndex];
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.14) {
      this.pathIndex += 1;
      return this.pathIndex >= this.path.length;
    }
    this.currentSpeed += (speed - this.currentSpeed) * (1 - Math.exp(-dt * 7));
    const step = Math.min(dist, this.currentSpeed * dt);
    const nx = (dx / dist) * step;
    const nz = (dz / dist) * step;
    if (colliders && colliders.length) {
      const res = moveCircle(this.x, this.z, nx, nz, NPC_RADIUS, colliders);
      this.x = res.x;
      this.z = res.z;
    } else {
      this.x += nx;
      this.z += nz;
    }
    this.turnToward(Math.atan2(dx, dz), dt, 7);
    this.moving = this.currentSpeed > 0.12;
    this.walkPhase += dt * (3 + this.currentSpeed * 3.4);
    return false;
  }

  stopMoving(dt) {
    this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 10));
    this.moving = this.currentSpeed > 0.12;
  }

  updateBase(dt) {
    if (this.kind === 'patrol') {
      const targetSpeed = this.waitTimer > 0 ? 0 : this.speed;
      this.currentSpeed += (targetSpeed - this.currentSpeed) * (1 - Math.exp(-dt * 7));
      if (this.waitTimer > 0) {
        this.waitTimer -= dt;
        this.moving = this.currentSpeed > 0.12;
        return;
      }
      const t = this.waypoints[this.targetIndex];
      const dx = t.x - this.x;
      const dz = t.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        this.waitTimer = this.pause;
        this.targetIndex = (this.targetIndex + 1) % this.waypoints.length;
        this.moving = false;
        this.currentSpeed = 0;
        return;
      }
      const step = Math.min(dist, this.currentSpeed * dt);
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
      this.turnToward(Math.atan2(dx, dz), dt, 7);
      this.moving = this.currentSpeed > 0.12;
      this.walkPhase += dt * (3 + this.currentSpeed * 3.4);
    } else {
      this.moving = false;
      this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 8));
      this.scanTimer += dt;
      const cur = this.seq[this.seqIndex];
      if (!this.turning) {
        this.yaw = cur.yaw;
        if (this.scanTimer >= cur.hold) {
          const next = this.seq[(this.seqIndex + 1) % this.seq.length];
          this.turning = true;
          this.scanTimer = 0;
          this.fromYaw = cur.yaw;
          this.toYaw = next.yaw;
        }
      } else {
        const t = Math.min(1, this.scanTimer / this.turnTime);
        const s = t * t * (3 - 2 * t);
        this.yaw = this.fromYaw + shortestAngle(this.fromYaw, this.toYaw) * s;
        if (t >= 1) {
          this.turning = false;
          this.scanTimer = 0;
          this.seqIndex = (this.seqIndex + 1) % this.seq.length;
          this.yaw = this.seq[this.seqIndex].yaw;
        }
      }
    }
  }

  update(dt, ctx) {
    if (this.pauseTimer > 0) {
      this.pauseTimer -= dt;
      this.stopMoving(dt);
      return;
    }
    if (this.drillTimer > 0) {
      this.drillTimer -= dt;
      this.visible = false;
      this.suspicion = 0;
      this.caughtPlayer = false;
      this.chasing = false;
      this.moving = false;
      this.currentSpeed += (0 - this.currentSpeed) * (1 - Math.exp(-dt * 10));
      this.yaw += shortestAngle(this.yaw, this.drillYaw) * Math.min(1, dt * 8);
      return;
    }
    const player = ctx.player;
    const result = sensePlayer({
      observer: { x: this.x, z: this.z, yaw: this.yaw },
      target: { x: player.x, z: player.z, y: player.y },
      tallCover: ctx.tallCover || [],
      lowCover: ctx.lowCover || [],
      sneaking: player.sneaking || player.prone,
      hidden: !!player.seated || !!ctx.grace || !!player.inLocker,
      range: this.range,
      halfFov: this.halfFov,
    });
    const visible = result.visible;
    this.visible = visible;
    if (visible) this.sighted = true;

    this.suspicion = stepSuspicion(
      this.suspicion,
      {
        visible,
        dist: result.dist,
        range: this.range,
        sneaking: player.sneaking || player.prone,
        rateMult:
          this.detectMult *
          (ctx.detectionMult ?? 1) *
          (ctx.disguise ? 0.35 : 1) *
          (ctx.blending ? 0.4 : 1),
      },
      dt
    );

    if (this.state === 'investigate' && this.sighted && this.suspicion < SUSPICION_FLOOR) {
      this.suspicion = SUSPICION_FLOOR;
    }

    const colliders = ctx.colliders || [];
    if (this.state === 'patrol' || this.state === 'scan') {
      this.updateBase(dt);
      if (visible && this.suspicion >= SUSPICIOUS_THRESHOLD) {
        this.enterSuspicious(player.x, player.z);
      } else if (visible && this.suspicion >= 1) {
        this.enterAlert();
      }
    } else if (this.state === 'suspicious') {
      this.stopMoving(dt);
      if (visible) {
        this.lastKnown = { x: player.x, z: player.z };
        this.lostTimer = 0;
        this.turnToward(Math.atan2(player.x - this.x, player.z - this.z), dt, 8);
        if (this.suspicion >= 1) this.enterAlert();
      } else if (this.lastKnown) {
        this.turnToward(Math.atan2(this.lastKnown.x - this.x, this.lastKnown.z - this.z), dt, 8);
        this.lostTimer += dt;
        if (this.lostTimer >= LOST_SUSPICIOUS_TIME) this.enterInvestigate(this.lastKnown.x, this.lastKnown.z);
      }
    } else if (this.state === 'investigate') {
      const target = this.lastKnown;
      if (visible) {
        this.enterSuspicious(player.x, player.z);
        if (this.state === 'investigate') {
          // enterSuspicious should always apply unless already alert/chase
        }
      } else if (!target) {
        this.enterReturn();
      } else {
        const d = Math.hypot(target.x - this.x, target.z - this.z);
        if (d > 0.4) {
          this.investigateTimer = 0;
          this.followPath(dt, this.speed * 0.8, colliders);
        } else {
          this.stopMoving(dt);
          this.investigateTimer += dt;
          this.investigateYaw = Math.atan2(target.x - this.x, target.z - this.z);
          this.yaw = this.investigateYaw + Math.sin(this.investigateTimer * 2.2) * 0.85;
          if (this.investigateTimer >= INVESTIGATE_LOOK_TIME) this.enterReturn();
        }
      }
    } else if (this.state === 'return') {
      if (visible && this.suspicion >= SUSPICIOUS_THRESHOLD) {
        this.enterSuspicious(player.x, player.z);
      } else if (visible && this.suspicion >= 1) {
        this.enterAlert();
      } else if (this.returnTarget) {
        const d = Math.hypot(this.returnTarget.x - this.x, this.returnTarget.z - this.z);
        if (d < 0.35) {
          this.currentSpeed = 0;
          this.moving = false;
          if (this.kind === 'patrol') {
            this.waitTimer = this.pause;
            this.targetIndex = (this.targetIndex + 1) % this.waypoints.length;
          } else {
            this.scanTimer = 0;
            this.turning = false;
            this.yaw = this.seq[this.seqIndex].yaw;
          }
          this.state = this.kind;
        } else {
          this.followPath(dt, this.speed, colliders);
        }
      } else {
        this.state = this.kind;
      }
    } else if (this.state === 'alert') {
      this.stopMoving(dt);
      const target = this.lastKnown || { x: player.x, z: player.z };
      this.turnToward(Math.atan2(target.x - this.x, target.z - this.z), dt, 9);
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.caughtPlayer = true;
    } else if (this.state === 'chase') {
      this.chasing = true;
      this.repathTimer -= dt;
      if (visible) {
        this.lostTimer = 0;
        this.lastKnown = { x: player.x, z: player.z };
      } else {
        this.lostTimer += dt;
      }
      if (this.lostTimer >= CHASE_LOST_TIME) {
        const t = this.lastKnown || { x: player.x, z: player.z };
        this.chasing = false;
        this.enterInvestigate(t.x, t.z, true);
      } else {
        if (this.repathTimer <= 0 || !this.path) {
          this.setPathTo(player.x, player.z);
          this.repathTimer = 0.25;
        }
        const d = Math.hypot(player.x - this.x, player.z - this.z);
        if (d < 0.75 && visible) {
          this.stopMoving(dt);
          this.turnToward(Math.atan2(player.x - this.x, player.z - this.z), dt, 10);
        } else {
          this.followPath(dt, this.chaseSpeed, colliders);
        }
      }
    }
  }
}
