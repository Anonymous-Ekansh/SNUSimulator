import * as THREE from 'three';
import type { BlockReason, CollisionWorld } from './collisionWorld';
import type { InteriorCollision } from './interiorCollision';
import type { OrientedMultiFloorCollision } from '../interiors/collision';
import type { Seat } from '../environment/requests';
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
  lift?(): number;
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
  seated: boolean;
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
  flying = false;
  readonly rope = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xf9d7a0 }),
  );
  private anchor = new THREE.Vector3();
  private tether = 0;

  private returnSpot?: { x: number; z: number; yaw: number };
  get seated(): boolean { return !!this.returnSpot; }

  sit(seat: Seat): void {
    if (this.seated || this.flying || this.bike || !this.grounded || this.rope.visible) return;
    this.returnSpot = { x: this.x, z: this.z, yaw: this.camYaw };
    this.x = seat.x;
    this.z = seat.z;
    this.y = seat.height - 0.54;
    this.vx = this.vz = this.vy = this.speed = 0;
    this.sprinting = false;
    this.blocked = null;
    this.facing = seat.yaw;
    this.camYaw = seat.yaw + (this.firstPerson ? Math.PI : 0.65);
    this.camPitch = 0.12;
  }

  stand(): void {
    if (this.returnSpot) this.teleport(this.returnSpot.x, this.returnSpot.z, this.returnSpot.yaw);
  }

  toggleFlight(): string {
    this.stand();
    if (this.flying) {
      if (!this.collision.isFree(this.x,this.z,PLAYER_RADIUS)) return 'Move over clear ground to land';
      this.flying = false;
      this.vy = 0;
      return 'Descending';
    }
    this.rope.visible = false;
    this.setBike(false);
    this.flying = true;
    this.grounded = false;
    this.vy = 14;
    return 'Flight · Space to rise · Q to descend · G to land';
  }

  toggleRope(): string {
    this.stand();
    if (this.rope.visible) {
      this.rope.visible = false;
      return 'Released';
    }
    if (this.flying || this.bike) return 'Land and dismount first';
    // Trace the horizontal sightline to the first footprint. The anchor
    // uses the same estimated roof height as camera obstruction.
    for (let d = 1; d <= 65; d += .5) {
      const x = this.x - Math.sin(this.camYaw)*d, z = this.z - Math.cos(this.camYaw)*d;
      const roof = this.collision.buildingHeightAt(x,z);
      if (!roof) continue;
      if (roof < this.y+5 || d < 3) break;
      this.anchor.set(x,roof-.6,z);
      this.tether = Math.hypot(d, this.anchor.y-this.y-1.5);
      this.rope.visible = true;
      this.grounded = false;
      this.vy = Math.max(this.vy, 8);
      return 'Attached · Steer with WASD · R to release';
    }
    return 'Face a nearby building to attach';
  }

  private pull(dt: number) {
    const dx = this.x-this.anchor.x, dy = this.y+1.5-this.anchor.y, dz = this.z-this.anchor.z;
    const length = Math.max(.001, Math.hypot(dx,dy,dz));
    this.tether = Math.max(3, this.tether - dt*6);
    const radial = (dx*this.vx + dy*this.vy + dz*this.vz)/length;
    const impulse = length < this.tether ? 0 :
      Math.max(0,radial + Math.min(12, (length-this.tether)*12)) / length;
    this.vx -= impulse*dx;
    this.vy -= impulse*dy;
    this.vz -= impulse*dz;
  }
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
  frontView = false;
  bike = false;
  sprinting = false;
  cameraDistance = 4.9;
  cameraObstructed = false;
  blocked: BlockReason = null;

  private readonly camera: THREE.PerspectiveCamera;
  private collision: CollisionWorld | InteriorCollision | OrientedMultiFloorCollision;
  private stepPhase = 0;
  sensitivity = 1;
  pace = 1;
  field = THIRD_PERSON_FOV;
  private fov = THIRD_PERSON_FOV;
  private readonly lookTarget = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, collision: CollisionWorld | InteriorCollision | OrientedMultiFloorCollision, character: CharacterHandle) {
    this.rope.visible = false;
    this.rope.frustumCulled = false;
    this.camera = camera;
    this.collision = collision;
    this.character = character;
    this.camera.fov = THIRD_PERSON_FOV;
    this.camera.updateProjectionMatrix();
  }

  /** Swap the active collision model, for example when entering an interior. */
  setCollision(next: CollisionWorld | InteriorCollision | OrientedMultiFloorCollision): void {
    this.collision = next;
  }

  teleport(x: number, z: number, camYaw?: number): { x: number; z: number; moved: boolean } {
    this.frontView = false;
    this.returnSpot = undefined;
    this.flying = this.rope.visible = false;
    const spot = this.collision.nearestFree(x, z, PLAYER_RADIUS);
    this.x = spot.x;
    this.z = spot.z;
    this.y = this.collision.groundHeight(this.x, this.z, terrainHeight(this.x, this.z));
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
    this.frontView = false;
    this.firstPerson = value;
    this.character.setHidden(value);
    this.camPitch = Math.max(-0.6, Math.min(1.05, this.camPitch));
  }

  toggleFrontView(): void {
    if (this.firstPerson) this.setFirstPerson(false);
    this.frontView = !this.frontView;
  }

  toggleView(): boolean {
    this.setFirstPerson(!this.firstPerson);
    return this.firstPerson;
  }

  setBike(riding: boolean): void {
    if (riding && (this.flying || this.rope.visible)) return;
    if (riding) this.stand();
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
    this.camYaw -= dx * LOOK_SENSITIVITY * this.sensitivity;
    this.camPitch += dy * LOOK_SENSITIVITY * this.sensitivity;
    const minPitch = this.firstPerson ? -1.1 : -0.12;
    const maxPitch = this.firstPerson ? 1.1 : 1.05;
    this.camPitch = Math.max(minPitch, Math.min(maxPitch, this.camPitch));
  }

  update(dtRaw: number, input: PlayerInputSource): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    const look = input.consumeLook();
    if (look.dx !== 0 || look.dy !== 0) this.look(look.dx, look.dy);

    const move = input.move();
    if (this.seated) {
      if (input.consumeJump() || Math.hypot(move.x, move.y) > 0.06) {
        this.stand();
      } else {
        this.character.root.position.set(this.x, this.y, this.z);
        this.character.root.rotation.y = this.facing;
        this.character.update(dt, { seated: true, speed: 0, phase: 0, grounded: true, bike: false });
        return;
      }
    }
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

    const topSpeed = this.flying ? (wantSprint ? 36 : 18) : this.pace * (this.bike
      ? (wantSprint ? BIKE_SPRINT_SPEED : BIKE_SPEED)
      : (wantSprint ? SPRINT_SPEED : WALK_SPEED));
    const accel = this.bike ? 9 : (this.grounded ? 26 : 7);
    const decel = this.bike ? 10 : (this.grounded ? 30 : 3.5);
    const rate = (this.flying ? 44 : this.rope.visible ? 5 : hasInput ? accel : decel) * dt;
    this.vx = approach(this.vx, hasInput ? mx * topSpeed : 0, rate);
    this.vz = approach(this.vz, hasInput ? mz * topSpeed : 0, rate);

    if (input.consumeJump() && this.grounded && !this.bike) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }

    if (this.rope.visible) this.pull(dt);
    if (this.flying) {
      this.vy = approach(this.vy, (input.lift?.() ?? 0)*15, 30*dt);
      this.y = Math.min(160, Math.max(2.5, this.y + this.vy*dt, this.collision.buildingHeightAt(this.x,this.z)+3));
    }
    const beforeX = this.x;
    const beforeZ = this.z;
    const nx = this.x + this.vx*dt, nz = this.z + this.vz*dt;
    if (this.flying && this.y > this.collision.buildingHeightAt(nx,nz)+3 && this.collision.insideBoundary(nx,nz)) {
      this.x = nx;
      this.z = nz;
      this.blocked = null;
    } else {
      const moved = this.collision.moveCircle(this.x, this.z, this.vx * dt, this.vz * dt, PLAYER_RADIUS);
      this.x = moved.x;
      this.z = moved.z;
      this.blocked = moved.hit;
      if (moved.blockedX) this.vx = 0;
      if (moved.blockedZ) this.vz = 0;
    }

    const dx = this.x - beforeX;
    const dz = this.z - beforeZ;
    const actualSpeed = Math.hypot(dx, dz) / dt;
    this.speed = actualSpeed;

    // Terrain-aware placement: feet follow the terrain sampler and never drop below it.
    const ground = this.collision.groundHeight(this.x, this.z, terrainHeight(this.x, this.z));
    if (!this.grounded && !this.flying) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= ground) {
        this.y = ground;
        this.vy = 0;
        this.grounded = true;
      }
    } else if (!this.flying) {
      this.y = ground;
      this.vy = 0;
    }
    if (this.y < ground) this.y = ground;
    if (this.rope.visible) {
      const cord = this.rope.geometry.getAttribute('position');
      cord.setXYZ(0, this.x, this.y+1.65, this.z);
      cord.setXYZ(1, this.anchor.x, this.anchor.y, this.anchor.z);
      cord.needsUpdate = true;
      if (this.grounded || this.blocked) this.rope.visible = false;
    }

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
      flying: this.flying,
      swinging: this.rope.visible,
      grounded: this.grounded,
      bike: this.bike,
    });
  }

  private camDist = 4.9;
  private closeView = false;

  private setFov(value: number): void {
    value += this.field - THIRD_PERSON_FOV;
    if (this.camera.fov === value && Math.abs(this.fov - value) < 0.01) return;
    this.fov = value;
    this.camera.fov = value;
    this.camera.updateProjectionMatrix();
  }

  private eyeView(sitOffset: number): void {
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
    this.cameraObstructed = !this.firstPerson;
  }

  // Run after the final character height adjustment for paths and roads.
  updateCamera(dt: number, smooth = !this.seated): void {
    const sitOffset = this.seated ? 1.23 : this.bike ? 1.42 : EYE_HEIGHT;
    if (this.firstPerson) {
      this.character.setHidden(true);
      return this.eyeView(sitOffset);
    }

    if (this.frontView) {
      // Leave movement yaw untouched so the normal view can be restored.
      const target = this.character.faceTarget(this.lookTarget);
      const distance = Math.max(1.25, 0.74 / this.camera.aspect);
      for (const offset of [0, 0.65, -0.65, 1.1, -1.1]) {
        const yaw = this.facing + offset;
        const x = target.x + Math.sin(yaw) * distance;
        const z = target.z + Math.cos(yaw) * distance;
        const clear = this.collision.cameraClearFraction(target.x, target.y, target.z, x, target.y + 0.09, z);
        if (clear < 1) continue;
        this.closeView = false;
        this.character.setHidden(false);
        this.cameraObstructed = offset !== 0;
        this.cameraDistance = distance;
        this.camera.position.set(x, target.y + 0.09, z);
        this.camera.lookAt(target);
        this.setFov(35);
        return;
      }
      // Against a wall there may be no usable angle in front of the face.
      this.frontView = false;
    }

    const targetY = this.y + (this.seated ? 0.95 : this.bike ? 1.4 : 1.52);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const backX = Math.sin(this.camYaw);
    const backZ = Math.cos(this.camYaw);
    const indoors = 'cameraGround' in this.collision;
    const baseDist = this.seated ? 2.15 : this.bike ? 6.2 : indoors ? 2.7 : 4.9;
    const desiredX = this.x + backX * cosP * baseDist;
    const desiredZ = this.z + backZ * cosP * baseDist;
    const desiredY = targetY + sinP * baseDist;
    const clear = this.collision.cameraClearFraction(this.x, targetY, this.z, desiredX, desiredY, desiredZ);
    const allowed = Math.max(0.18, baseDist * clear - (clear < 1 ? 0.4 : 0));
    this.cameraObstructed = clear < 0.999;
    if (!smooth) {
      this.camDist = allowed;
    } else {
      const blend = 1 - Math.exp(-(allowed < this.camDist ? 26 : 7) * Math.max(0.001, dt));
      this.camDist += (allowed - this.camDist) * blend;
    }
    const dist = Math.min(this.camDist, allowed);
    // Keep the near plane outside the head and backpack. Separate release
    // threshold prevents flicker while moving alongside a wall or doorway.
    this.closeView = indoors && dist * cosP < (this.closeView ? 1.2 : .92);
    this.character.setHidden(this.closeView);
    if (this.closeView) return this.eyeView(sitOffset);
    let camX = this.x + backX * cosP * dist;
    let camZ = this.z + backZ * cosP * dist;
    let camY = targetY + sinP * dist;
    // A camera behind the player may be on a different tread.
    const floor = ('cameraGround' in this.collision ? this.collision.cameraGround(camX,camZ)
      : this.collision.groundHeight(camX, camZ, terrainHeight(camX, camZ))) + 0.4;
    if (camY < floor) camY = floor;
    this.camera.position.set(camX, camY, camZ);
    this.lookTarget.set(this.x, targetY + 0.12, this.z);
    this.camera.lookAt(this.lookTarget);
    this.setFov(this.bike ? 58 : indoors ? 64 : THIRD_PERSON_FOV);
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
      seated: this.seated,
      sprinting: this.sprinting,
      cameraDistance: this.cameraDistance,
      cameraObstructed: this.cameraObstructed,
      blocked: this.blocked,
    };
  }
}
