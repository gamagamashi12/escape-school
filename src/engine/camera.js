import * as THREE from 'three';
import { raycastRects } from './collision.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const WALL_CLEAR_HEIGHT = 3.2 + 0.6;

export class ThirdPersonCamera {
  constructor(camera, input) {
    this.camera = camera;
    this.input = input;
    this.yaw = 0;
    this.pitch = 0.95;
    this.dist = 7.4;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.initialized = false;
    this.sensitivity = 1;
    this.invertY = false;
    this.lerpRate = 9;
  }

  reset(yaw, pitch = 0.95) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.initialized = false;
  }

  update(dt, player, tallCover = []) {
    const { dx, dy } = this.input.consumeMouse();
    const sens = this.sensitivity ?? 1;
    this.yaw -= dx * 0.0035 * sens;
    this.pitch = clamp(
      this.pitch + dy * 0.0028 * sens * (this.invertY ? -1 : 1),
      0.28,
      1.25
    );

    this.look.set(player.x, player.y + 1.15, player.z);
    const horizontal = this.dist * Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw);
    const dirZ = Math.cos(this.yaw);
    const desiredY = this.look.y + this.dist * Math.sin(this.pitch) - 0.25;

    let camHoriz = horizontal;
    let heightScale = 1;
    if (tallCover.length > 0) {
      const hit = raycastRects(this.look.x, this.look.z, dirX, dirZ, horizontal, tallCover);
      if (hit < horizontal) {
        const frac = hit / horizontal;
        const yAtHit = this.look.y + (desiredY - this.look.y) * frac;
        if (yAtHit < WALL_CLEAR_HEIGHT) {
          const safeH = Math.max(1.0, hit - 0.45);
          const scale = safeH / horizontal;
          camHoriz = safeH;
          // keep the camera high when it has to pull in close to a wall
          heightScale = Math.max(0.55, scale);
        }
      }
    }

    const camY = this.look.y + (desiredY - this.look.y) * heightScale;
    const desiredX = this.look.x + dirX * camHoriz;
    const desiredZ = this.look.z + dirZ * camHoriz;

    if (!this.initialized) {
      this.pos.set(desiredX, camY, desiredZ);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-dt * (this.lerpRate ?? 9));
      this.pos.x += (desiredX - this.pos.x) * k;
      this.pos.y += (camY - this.pos.y) * k;
      this.pos.z += (desiredZ - this.pos.z) * k;
    }

    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }
}
