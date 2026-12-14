import * as THREE from '../vendor/three.module.min.js';
import { PLANET_R, DEG, wrapAngle } from './track.js';

export const CAM_STATES = {
  ORBIT_DIORAMA: 'ORBIT_DIORAMA',
  CAVE_CHASE: 'CAVE_CHASE',
  FLIP_HERO: 'FLIP_HERO',
  SPACE_JUMP: 'SPACE_JUMP',
  GARAGE_TURNTABLE: 'GARAGE_TURNTABLE',
};

function smoothDampScalar(current, target, velObj, key, smoothTime, dt) {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velObj[key] + omega * change) * dt;
  velObj[key] = (velObj[key] - omega * temp) * exp;
  return target + (change + temp) * exp;
}

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.state = CAM_STATES.ORBIT_DIORAMA;

    this.pos = new THREE.Vector3(-3.6, 20.6, 36.0);
    this.look = new THREE.Vector3(0.5, 2.1, 0.0);
    this.up = new THREE.Vector3(0, 1, 0);
    this.fov = 45;

    this.posVel = new THREE.Vector3();
    this.lookVel = new THREE.Vector3();
    this.upVel = new THREE.Vector3();
    this.fovVel = { v: 0 };

    this._targetPos = new THREE.Vector3();
    this._targetLook = new THREE.Vector3();
    this._targetUp = new THREE.Vector3(0, 1, 0);
    this._targetFov = 45;

    this.aspect = 1340 / 800;
    this.snapToState(CAM_STATES.ORBIT_DIORAMA, {
      vehicleWorldPos: new THREE.Vector3(0, PLANET_R, 0),
      vehicleForward: new THREE.Vector3(1, 0, 0),
      vehicleUp: new THREE.Vector3(0, 1, 0),
      vehicleRight: new THREE.Vector3(0, 0, 1),
      bank: 0,
      jumpHeight: 0,
    });
  }

  setAspect(aspect) {
    this.aspect = Math.max(0.5, aspect);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  determineState(angle, isAirborne, isCaveFlip, isSpaceJump, garageOpen) {
    if (garageOpen) return CAM_STATES.GARAGE_TURNTABLE;
    if (isSpaceJump) return CAM_STATES.SPACE_JUMP;
    const a = wrapAngle(angle);
    if (a >= 218 * DEG && a <= 292 * DEG) return CAM_STATES.CAVE_CHASE;
    if (isCaveFlip || (a >= 298 * DEG && a <= 324 * DEG && isAirborne)) return CAM_STATES.FLIP_HERO;
    return CAM_STATES.ORBIT_DIORAMA;
  }

  _computeTargets(state, ctx, time = 0) {
    const portraitScale = this.aspect < 1.15 ? 1.15 / this.aspect : 1.0;
    const wp = ctx.vehicleWorldPos;
    const fwd = ctx.vehicleForward;
    const up = ctx.vehicleUp;
    const right = ctx.vehicleRight;
    const bank = ctx.bank || 0;
    const jumpHeight = ctx.jumpHeight || 0;

    if (state === CAM_STATES.GARAGE_TURNTABLE) {
      this._targetPos.copy(wp)
        .addScaledVector(right, 8.6 * portraitScale)
        .addScaledVector(fwd, 5.8)
        .addScaledVector(up, 3.05);
      this._targetLook.copy(wp).addScaledVector(up, 0.35);
      this._targetUp.set(0, 1, 0);
      this._targetFov = 42;
      return 0.22;
    }

    if (state === CAM_STATES.SPACE_JUMP) {
      this._targetPos.set(-3.0, 18.5, 34.0 * portraitScale);
      this._targetLook.set(wp.x * 0.35, Math.max(8.5, wp.y * 0.58 + 3.0), 0);
      this._targetUp.set(0, 1, 0);
      this._targetFov = 50;
      return 0.28;
    }

    if (state === CAM_STATES.CAVE_CHASE) {
      this._targetPos.copy(wp)
        .addScaledVector(fwd, -5.0)
        .addScaledVector(up, 2.25 + jumpHeight * 0.24);
      this._targetLook.copy(wp)
        .addScaledVector(fwd, 6.2)
        .addScaledVector(up, 0.95 + jumpHeight * 0.18);
      this._targetUp.copy(up).lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
      this._targetFov = 56;
      return 0.26;
    }

    if (state === CAM_STATES.FLIP_HERO) {
      this._targetPos.copy(wp)
        .addScaledVector(right, 10.2 * portraitScale)
        .addScaledVector(fwd, -2.0)
        .addScaledVector(up, 0.85);
      this._targetLook.copy(wp)
        .addScaledVector(fwd, 0.8)
        .addScaledVector(up, 0.6);
      this._targetUp.set(0, 1, 0);
      this._targetFov = 48;
      return 0.22;
    }

    // ORBIT_DIORAMA with subtle curve look-ahead & banking roll
    const swayX = Math.sin(time * 0.45) * 0.45;
    const swayY = Math.cos(time * 0.38) * 0.3;
    const elevPush = Math.max(0, (wp.y - PLANET_R - 1.0) * 1.4);
    this._targetPos.set(-3.6 + swayX, 20.8 + swayY + elevPush * 0.35, (36.8 + elevPush) * portraitScale);
    this._targetLook.set(
      0.45 + fwd.x * 1.15,
      2.3 + Math.max(0, jumpHeight - 1.5) * 0.25 + elevPush * 0.25,
      wp.z * 0.32
    );
    this._targetUp.set(-bank * 0.14, 1, 0).normalize();
    this._targetFov = 45;
    return 0.42;
  }

  snapToState(state, ctx) {
    this.state = state;
    this._computeTargets(state, ctx, 0);
    this.pos.copy(this._targetPos);
    this.look.copy(this._targetLook);
    this.up.copy(this._targetUp);
    this.fov = this._targetFov;
    this.posVel.set(0, 0, 0);
    this.lookVel.set(0, 0, 0);
    this.upVel.set(0, 0, 0);
    this.fovVel.v = 0;

    this.camera.position.copy(this.pos);
    this.camera.up.copy(this.up);
    this.camera.lookAt(this.look);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  update(dt, ctx) {
    const nextState = this.determineState(
      ctx.angle,
      ctx.isAirborne,
      ctx.isCaveFlip,
      ctx.isSpaceJump,
      ctx.garageOpen
    );
    this.state = nextState;
    const smoothTime = this._computeTargets(nextState, ctx, ctx.time || 0);

    const stepDt = Math.min(0.05, Math.max(0.001, dt));
    this.pos.x = smoothDampScalar(this.pos.x, this._targetPos.x, this.posVel, 'x', smoothTime, stepDt);
    this.pos.y = smoothDampScalar(this.pos.y, this._targetPos.y, this.posVel, 'y', smoothTime, stepDt);
    this.pos.z = smoothDampScalar(this.pos.z, this._targetPos.z, this.posVel, 'z', smoothTime, stepDt);

    this.look.x = smoothDampScalar(this.look.x, this._targetLook.x, this.lookVel, 'x', smoothTime, stepDt);
    this.look.y = smoothDampScalar(this.look.y, this._targetLook.y, this.lookVel, 'y', smoothTime, stepDt);
    this.look.z = smoothDampScalar(this.look.z, this._targetLook.z, this.lookVel, 'z', smoothTime, stepDt);

    this.up.x = smoothDampScalar(this.up.x, this._targetUp.x, this.upVel, 'x', smoothTime, stepDt);
    this.up.y = smoothDampScalar(this.up.y, this._targetUp.y, this.upVel, 'y', smoothTime, stepDt);
    this.up.z = smoothDampScalar(this.up.z, this._targetUp.z, this.upVel, 'z', smoothTime, stepDt);
    this.up.normalize();

    this.fov = smoothDampScalar(this.fov, this._targetFov, this.fovVel, 'v', smoothTime, stepDt);

    this.camera.position.copy(this.pos);
    this.camera.up.copy(this.up);
    this.camera.lookAt(this.look);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
