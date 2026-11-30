// Player physics. `gUp` is local up: +1 with normal gravity, -1 when the world is flipped.
// The body is an axis-aligned box around `pos`; the camera eye sits toward the head.
import * as THREE from 'three';
import {
  PLAYER, GRAVITY_ACCEL, JUMP_SPEED, WALK_SPEED, SPRINT_SPEED, MAX_FALL,
} from './constants.js';

const PAD = 0.001;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.gUp = 1;
    this.onGround = false;
    this.landed = false;
    this.flipCd = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.eyePos = new THREE.Vector3();
  }

  respawn(spawn) {
    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.vel.set(0, 0, 0);
    this.gUp = 1;
    this.onGround = false;
    this.landed = false;
    this.flipCd = 0;
    this.pitch = 0;
  }

  setGravity(gUp) {
    this.gUp = gUp;
    this.vel.y = 0;
    this.onGround = false;
  }

  /** Eye position: above or below the body centre depending on gravity. */
  eye(out = this.eyePos) {
    return out.set(this.pos.x, this.pos.y + PLAYER.eyeOffset * this.gUp, this.pos.z);
  }

  /** Does the body box at (x, y, z) intersect any solid voxel? */
  blocked(x, y, z) {
    const r = PLAYER.radius;
    const hh = PLAYER.halfHeight;
    const x0 = Math.floor(x - r + PAD);
    const x1 = Math.floor(x + r - PAD);
    const y0 = Math.floor(y - hh + PAD);
    const y1 = Math.floor(y + hh - PAD);
    const z0 = Math.floor(z - r + PAD);
    const z1 = Math.floor(z + r - PAD);
    for (let bx = x0; bx <= x1; bx++) {
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          if (this.world.solidAt(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis; on a hit, stop and (for ledges) try a one-block step up. */
  slide(axis, amount) {
    if (amount === 0) return;
    const before = this.pos[axis];
    this.pos[axis] += amount;
    if (!this.blocked(this.pos.x, this.pos.y, this.pos.z)) return;

    this.pos[axis] = before;

    if (axis !== 'y' && this.onGround) {
      const beforeY = this.pos.y;
      this.pos.y = beforeY + 1.02 * this.gUp;
      this.pos[axis] = before + amount;
      if (!this.blocked(this.pos.x, this.pos.y, this.pos.z)) {
        this.landed = false;
        return;
      }
      this.pos[axis] = before;
      this.pos.y = beforeY;
    }

    if (axis === 'y') {
      // Landing is falling toward the surface we were stopped by.
      if (this.vel.y * this.gUp < 0) {
        this.onGround = true;
        this.landed = true;
      }
    }
    this.vel[axis] = 0;
  }

  update(dt, keys) {
    this.landed = false;

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let mx = 0;
    let mz = 0;
    if (keys.forward) { mx += forwardX; mz += forwardZ; }
    if (keys.back) { mx -= forwardX; mz -= forwardZ; }
    if (keys.right) { mx += rightX; mz += rightZ; }
    if (keys.left) { mx -= rightX; mz -= rightZ; }
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }

    const speed = keys.sprint ? SPRINT_SPEED : WALK_SPEED;
    const grip = Math.min(1, (this.onGround ? 16 : 5) * dt);
    this.vel.x += (mx * speed - this.vel.x) * grip;
    this.vel.z += (mz * speed - this.vel.z) * grip;

    // Gravity always pulls along -gUp, so a flip makes the player fall up.
    this.vel.y -= GRAVITY_ACCEL * this.gUp * dt;
    if (this.vel.y > MAX_FALL) this.vel.y = MAX_FALL;
    if (this.vel.y < -MAX_FALL) this.vel.y = -MAX_FALL;

    if (keys.jump && this.onGround) {
      this.vel.y = JUMP_SPEED * this.gUp;
      this.onGround = false;
    }

    const travel = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    const steps = Math.max(1, Math.ceil(travel / 0.18));
    const slice = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.slide('x', this.vel.x * slice);
      this.slide('z', this.vel.z * slice);
      this.slide('y', this.vel.y * slice);
    }

    // Probe beneath the feet so walking off a ledge is noticed, and so a flipped
    // player can stand on an inverted ceiling.
    if (!this.onGround) {
      const foot = this.pos.y - PLAYER.halfHeight * this.gUp;
      const probeY = Math.floor(foot - 0.04 * this.gUp);
      const reach = PLAYER.radius * 0.82;
      search:
      for (const sx of [-reach, reach]) {
        for (const sz of [-reach, reach]) {
          if (this.world.solidAt(Math.floor(this.pos.x + sx), probeY, Math.floor(this.pos.z + sz))) {
            this.onGround = true;
            break search;
          }
        }
      }
    }

    if (this.flipCd > 0) this.flipCd = Math.max(0, this.flipCd - dt);
  }
}
