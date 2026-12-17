import * as THREE from 'three';
import type { BlockReason, CollisionWorld } from './collisionWorld';
import type { CharacterHandle } from './character';
import { terrainHeight } from './terrain';

export const PLAYER_RADIUS = 0.36;
export const EYE_HEIGHT = 1.64;
const GRAVITY = 21;
const JUMP_SPEED = 7.5;
const WALK_SPEED = 3.4;
const SPRINT_SPEED = 6.2;
const BIKE_SPEED = 7.8;
const BIKE_SPRINT_SPEED = 10.5;
const THIRD_PERSON_FOV = 56;
const FIRST_PERSON_FOV = 68;
const LOOK_SENSITIVITY = 0.0026;

export interface PlayerInputSource {
  move(): { x: number; y: number };
  consumeLook(): { dx: number; dy: number };
  sprintDown(): boolean;
  consumeJump(): boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  speed: number;
  grounded: boolean;
  camYaw: number;
  camPitch: number;
  facing: number;
  firstPerson: boolean;
  bike: boolean;
  sprinting: boolean;
  cameraDistance: number;
  cameraObstructed: boolean;
  blocked: BlockReason;
}

function approach(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

function shortestAngle(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Third-person / first-person character controller with acceleration,
 * jumping, bicycle mode, collision sliding and camera obstruction handling.
 * Coordinates follow the project convention: +x east, +z south, metres.
 */
export class PlayerController {
  readonly character: CharacterHandle;
  x = 0;
  y = 0;
  z = -36;
  vx = 0;
  vz = 0;
  vy = 0;
  grounded = true;
  speed = 0;
  camYaw = Math.PI;
  camPitch = 0.26;
  facing = 0;
  firstPerson = false;
  bike = false;
  sprinting = false;
  cameraDistance = 4.9;
  cameraObstructed = false;
  blocked: BlockReason = null;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly collision: CollisionWorld;
  private stepPhase = 0;
  private fov = THIRD_PERSON_FOV;
  private readonly lookTarget = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, collision: CollisionWorld, character: CharacterHandle) {
    this.camera = camera;
    this.collision = collision;
    this.character = character;
    this.camera.fov = THIRD_PERSON_FOV;
    this.camera.updateProjectionMatrix();
  }

  teleport(x: number, z: number, camYaw?: number): { x: number; z: number; moved: boolean } {
    const spot = this.collision.nearestFree(x, z, PLAYER_RADIUS);
    this.x = spot.x;
    this.z = spot.z;
    this.y = terrainHeight(this.x, this.z);
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.speed = 0;
    this.grounded = true;
    this.blocked = null;
    if (camYaw !== undefined) {
      this.camYaw = camYaw;
      this.camPitch = 0.14;
      this.facing = camYaw + Math.PI;
    }
    this.character.root.position.set(this.x, this.y, this.z);
    this.character.root.rotation.y = this.facing;
    this.camDist = this.bike ? 6.2 : 4.9;
    this.updateCamera(0, false);
    return spot;
  }

  setFirstPerson(value: boolean): void {
    this.firstPerson = value;
    this.character.setHidden(value);
    this.camPitch = Math.max(-0.6, Math.min(1.05, this.camPitch));
  }

  toggleView(): boolean {
    this.setFirstPerson(!this.firstPerson);
    return this.firstPerson;
  }

  setBike(riding: boolean): void {
    this.bike = riding;
    this.character.setBike(riding);
    if (!riding && !this.grounded) return;
  }

  toggleBike(): boolean {
    this.setBike(!this.bike);
    return this.bike;
  }

  /** Direct look input in pixels (also used by tests and touch drag). */
  look(dx: number, dy: number): void {
    this.camYaw -= dx * LOOK_SENSITIVITY;
    this.camPitch += dy * LOOK_SENSITIVITY;
    const minPitch = this.firstPerson ? -1.1 : -0.12;
    const maxPitch = this.firstPerson ? 1.1 : 1.05;
    this.camPitch = Math.max(minPitch, Math.min(maxPitch, this.camPitch));
  }

  update(dtRaw: number, input: PlayerInputSource): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    const look = input.consumeLook();
    if (look.dx !== 0 || look.dy !== 0) this.look(look.dx, look.dy);

    const move = input.move();
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    let mx = fwdX * move.y + rightX * move.x;
    let mz = fwdZ * move.y + rightZ * move.x;
    const inputLen = Math.hypot(mx, mz);
    if (inputLen > 0.001) {
      const scale = Math.min(1, inputLen) / inputLen;
      mx *= scale;
      mz *= scale;
    }
    const hasInput = inputLen > 0.06;
    const wantSprint = input.sprintDown() && hasInput && move.y > -0.2;
    this.sprinting = wantSprint;

    const topSpeed = this.bike
      ? (wantSprint ? BIKE_SPRINT_SPEED : BIKE_SPEED)
      : (wantSprint ? SPRINT_SPEED : WALK_SPEED);
    const accel = this.bike ? 9 : (this.grounded ? 26 : 7);
    const decel = this.bike ? 10 : (this.grounded ? 30 : 3.5);
    const rate = (hasInput ? accel : decel) * dt;
    this.vx = approach(this.vx, hasInput ? mx * topSpeed : 0, rate);
    this.vz = approach(this.vz, hasInput ? mz * topSpeed : 0, rate);

    if (input.consumeJump() && this.grounded && !this.bike) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }

    const beforeX = this.x;
    const beforeZ = this.z;
    const moved = this.collision.moveCircle(this.x, this.z, this.vx * dt, this.vz * dt, PLAYER_RADIUS);
    this.x = moved.x;
    this.z = moved.z;
    this.blocked = moved.hit;
    if (moved.blockedX) this.vx = 0;
    if (moved.blockedZ) this.vz = 0;

    const dx = this.x - beforeX;
    const dz = this.z - beforeZ;
    const actualSpeed = Math.hypot(dx, dz) / dt;
    this.speed = actualSpeed;

    // Terrain-aware placement: feet follow the terrain sampler and never drop below it.
    const ground = terrainHeight(this.x, this.z);
    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= ground) {
        this.y = ground;
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      this.y = ground;
      this.vy = 0;
    }
    if (this.y < ground) this.y = ground;

    if (this.firstPerson) {
      this.facing = this.camYaw + Math.PI;
    } else if (actualSpeed > 0.2) {
      const target = Math.atan2(dx, dz);
      const turn = 1 - Math.exp(-14 * dt);
      this.facing += shortestAngle(this.facing, target) * turn;
    }

    const stride = this.bike ? 4.0 : (wantSprint ? 4.1 : 3.4);
    this.stepPhase += actualSpeed * dt * ((Math.PI * 2) / stride);

    this.character.root.position.set(this.x, this.y, this.z);
    this.character.root.rotation.y = this.facing;
    this.character.update(dt, {
      speed: actualSpeed,
      phase: this.stepPhase,
      grounded: this.grounded,
      bike: this.bike,
    });

    this.updateCamera(dt, true);
  }

  private camDist = 4.9;

  private setFov(value: number): void {
    if (Math.abs(this.fov - value) < 0.01) return;
    this.fov = value;
    this.camera.fov = value;
    this.camera.updateProjectionMatrix();
  }

  private updateCamera(dt: number, smooth: boolean): void {
    const sitOffset = this.bike ? 1.42 : EYE_HEIGHT;
    if (this.firstPerson) {
      const eyeY = this.y + sitOffset;
      const cp = Math.cos(this.camPitch);
      const sp = Math.sin(this.camPitch);
      const lx = -Math.sin(this.camYaw) * cp;
      const lz = -Math.cos(this.camYaw) * cp;
      this.camera.position.set(this.x, eyeY, this.z);
      this.lookTarget.set(this.x + lx, eyeY - sp, this.z + lz);
      this.camera.lookAt(this.lookTarget);
      this.setFov(FIRST_PERSON_FOV);
      this.cameraDistance = 0;
      this.cameraObstructed = false;
      return;
    }

    const targetY = this.y + (this.bike ? 1.4 : 1.52);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const backX = Math.sin(this.camYaw);
    const backZ = Math.cos(this.camYaw);
    const baseDist = this.bike ? 6.2 : 4.9;
    const desiredX = this.x + backX * cosP * baseDist;
    const desiredZ = this.z + backZ * cosP * baseDist;
    const desiredY = targetY + sinP * baseDist;
    const clear = this.collision.cameraClearFraction(this.x, targetY, this.z, desiredX, desiredY, desiredZ);
    const allowed = Math.max(0.9, baseDist * clear - (clear < 1 ? 0.4 : 0));
    this.cameraObstructed = clear < 0.999;
    if (!smooth) {
      this.camDist = allowed;
    } else {
      const blend = 1 - Math.exp(-(allowed < this.camDist ? 26 : 7) * Math.max(0.001, dt));
      this.camDist += (allowed - this.camDist) * blend;
    }
    const dist = Math.max(0.9, Math.min(this.camDist, baseDist));
    let camX = this.x + backX * cosP * dist;
    let camZ = this.z + backZ * cosP * dist;
    let camY = targetY + sinP * dist;
    const floor = terrainHeight(camX, camZ) + 0.4;
    if (camY < floor) camY = floor;
    this.camera.position.set(camX, camY, camZ);
    this.lookTarget.set(this.x, targetY + 0.12, this.z);
    this.camera.lookAt(this.lookTarget);
    this.setFov(this.bike ? 58 : THIRD_PERSON_FOV);
    this.cameraDistance = dist;
  }

  getState(): PlayerState {
    return {
      x: this.x,
      y: this.y,
      z: this.z,
      vx: this.vx,
      vz: this.vz,
      vy: this.vy,
      speed: this.speed,
      grounded: this.grounded,
      camYaw: this.camYaw,
      camPitch: this.camPitch,
      facing: this.facing,
      firstPerson: this.firstPerson,
      bike: this.bike,
      sprinting: this.sprinting,
      cameraDistance: this.cameraDistance,
      cameraObstructed: this.cameraObstructed,
      blocked: this.blocked,
    };
  }
}
