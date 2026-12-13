import * as THREE from '../vendor/three.module.min.js';
import { PLANET_R, DEG, wrapAngle } from './track.js';

export const CAM_STATES = {
  ORBIT_DIORAMA: 'ORBIT_DIORAMA',
  CAVE_CHASE: 'CAVE_CHASE',
  FLIP_HERO: 'FLIP_HERO',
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

    this.pos = new THREE.Vector3(-2.0, 10.5, 41.0);
    this.look = new THREE.Vector3(0.4, 1.6, 0.0);
    this.fov = 45;

    this.posVel = new THREE.Vector3();
    this.lookVel = new THREE.Vector3();
    this.fovVel = { v: 0 };

    this._targetPos = new THREE.Vector3();
    this._targetLook = new THREE.Vector3();
    this._targetFov = 45;

    this.aspect = 1340 / 800;
    this.snapToState(CAM_STATES.ORBIT_DIORAMA, 0);
  }

  setAspect(aspect) {
    this.aspect = Math.max(0.5, aspect);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  determineState(angle, isAirborne, isCaveFlip, garageOpen) {
    if (garageOpen) return CAM_STATES.GARAGE_TURNTABLE;
    const a = wrapAngle(angle);
    if (a >= 214 * DEG && a <= 296 * DEG) return CAM_STATES.CAVE_CHASE;
    if ((isCaveFlip || (a >= 300 * DEG && a <= 325 * DEG && isAirborne))) return CAM_STATES.FLIP_HERO;
    return CAM_STATES.ORBIT_DIORAMA;
  }

  _computeTargets(state, jumpHeight, time) {
    const portraitScale = this.aspect < 1.15 ? 1.15 / this.aspect : 1.0;

    if (state === CAM_STATES.GARAGE_TURNTABLE) {
      this._targetPos.set(4.5, PLANET_R + 1.95, 5.2 * portraitScale);
      this._targetLook.set(0.0, PLANET_R + 0.15, 0.0);
      this._targetFov = 38;
      return 0.22;
    }

    if (state === CAM_STATES.CAVE_CHASE) {
      this._targetPos.set(-4.5, PLANET_R + 2.35 + jumpHeight * 0.35, 0.35);
      this._targetLook.set(4.5, PLANET_R + 0.85 + jumpHeight * 0.28, 0.0);
      this._targetFov = 56;
      return 0.30;
    }

    if (state === CAM_STATES.FLIP_HERO) {
      this._targetPos.set(1.8, PLANET_R + 1.15, 11.4 * portraitScale);
      this._targetLook.set(0.0, PLANET_R + 2.75 + jumpHeight * 0.58, 0.0);
      this._targetFov = 50;
      return 0.24;
    }

    // ORBIT_DIORAMA
    const swayX = Math.sin(time * 0.45) * 0.45;
    const swayY = Math.cos(time * 0.38) * 0.3;
    this._targetPos.set(-4.4 + swayX, 22.2 + swayY, 38.5 * portraitScale);
    this._targetLook.set(0.4, 2.35, 0.0);
    this._targetFov = 45;
    return 0.45;
  }

  snapToState(state, jumpHeight = 0) {
    this.state = state;
    this._computeTargets(state, jumpHeight, 0);
    this.pos.copy(this._targetPos);
    this.look.copy(this._targetLook);
    this.fov = this._targetFov;
    this.posVel.set(0, 0, 0);
    this.lookVel.set(0, 0, 0);
    this.fovVel.v = 0;

    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  update(dt, angle, jumpHeight, isAirborne, isCaveFlip, garageOpen, time) {
    const nextState = this.determineState(angle, isAirborne, isCaveFlip, garageOpen);
    this.state = nextState;
    const smoothTime = this._computeTargets(nextState, jumpHeight, time);

    const stepDt = Math.min(0.05, Math.max(0.001, dt));
    this.pos.x = smoothDampScalar(this.pos.x, this._targetPos.x, this.posVel, 'x', smoothTime, stepDt);
    this.pos.y = smoothDampScalar(this.pos.y, this._targetPos.y, this.posVel, 'y', smoothTime, stepDt);
    this.pos.z = smoothDampScalar(this.pos.z, this._targetPos.z, this.posVel, 'z', smoothTime, stepDt);

    this.look.x = smoothDampScalar(this.look.x, this._targetLook.x, this.lookVel, 'x', smoothTime, stepDt);
    this.look.y = smoothDampScalar(this.look.y, this._targetLook.y, this.lookVel, 'y', smoothTime, stepDt);
    this.look.z = smoothDampScalar(this.look.z, this._targetLook.z, this.lookVel, 'z', smoothTime, stepDt);

    this.fov = smoothDampScalar(this.fov, this._targetFov, this.fovVel, 'v', smoothTime, stepDt);

    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
