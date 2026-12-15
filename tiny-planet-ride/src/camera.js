import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  CAVE_HALF_W,
  CAVE_CROWN_H,
  wrapAngle,
  smoothstep,
  getCourse,
  evaluateCourseElevation,
  getCaveFactor,
  getCaveCeilingClearance,
} from './track.js';

export const CAM_STATES = {
  ACTION_CHASE: 'ACTION_CHASE',
  SPACE_JUMP: 'SPACE_JUMP',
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
    this.state = CAM_STATES.ACTION_CHASE;

    this.pos = new THREE.Vector3(-8.0, PLANET_R + 3.4, 0.0);
    this.look = new THREE.Vector3(12.0, PLANET_R + 1.4, 0.0);
    this.up = new THREE.Vector3(0, 1, 0);
    this.fov = 58;
    this.curveSwing = 0;

    this.posVel = new THREE.Vector3();
    this.lookVel = new THREE.Vector3();
    this.upVel = new THREE.Vector3();
    this.fovVel = { v: 0 };
    this.swingVel = { v: 0 };

    this._targetPos = new THREE.Vector3();
    this._targetLook = new THREE.Vector3();
    this._targetUp = new THREE.Vector3(0, 1, 0);
    this._targetFov = 58;

    this.aspect = 1340 / 800;
    this.snapToState(CAM_STATES.ACTION_CHASE, {
      angle: 12 * DEG,
      courseIndex: 3,
      vehicleWorldPos: new THREE.Vector3(0, PLANET_R, 0),
      vehicleGroundPos: new THREE.Vector3(0, PLANET_R, 0),
      vehicleForward: new THREE.Vector3(1, 0, 0),
      vehicleUp: new THREE.Vector3(0, 1, 0),
      vehicleRight: new THREE.Vector3(0, 0, 1),
      bank: 0,
      jumpHeight: 0,
      speedMult: 1,
      isAirborne: false,
      isCaveFlip: false,
      isSpaceJump: false,
      spaceJumpProgress: 0,
      planetPos: new THREE.Vector3(0, 0, 0),
    });
  }

  setAspect(aspect) {
    this.aspect = Math.max(0.4, aspect);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  determineState(isSpaceJump) {
    if (isSpaceJump) return CAM_STATES.SPACE_JUMP;
    return CAM_STATES.ACTION_CHASE;
  }

  _computeCaveTighten(courseOrIdx, angle) {
    const c = getCourse(courseOrIdx);
    if (!c.cave) return 0;
    const a = wrapAngle(angle);
    const enter = smoothstep(c.cave.start - 15 * DEG, c.cave.start - 1 * DEG, a);
    const exit = 1 - smoothstep(c.cave.end - 2 * DEG, c.cave.end + 8 * DEG, a);
    return Math.max(0, Math.min(1, enter * exit));
  }

  _computeTargets(state, ctx, dtForSwing = 0.016) {
    const isPortrait = this.aspect < 0.95;
    const isShortLandscape = this.aspect > 1.85;
    const portraitScale = isPortrait ? Math.min(1.45, 1.05 / Math.max(0.45, this.aspect)) : 1.0;

    const wp = ctx.vehicleWorldPos;
    const gp = ctx.vehicleGroundPos || wp;
    const fwd = ctx.vehicleForward;
    const up = ctx.vehicleUp;
    const right = ctx.vehicleRight;
    const bank = ctx.bank || 0;
    const jumpHeight = Math.max(0, ctx.jumpHeight || 0);
    const speedMult = ctx.speedMult || 1.0;
    const planetPos = ctx.planetPos || new THREE.Vector3(0, 0, 0);

    // 1) Continuous 3D Space Transition (hands off smoothly out of & back into ACTION_CHASE!)
    if (state === CAM_STATES.SPACE_JUMP) {
      const p = Math.max(0, Math.min(1, ctx.spaceJumpProgress || 0));
      // Pull out smoothly to a dramatic rear-3/4 cosmic view during mid-flight, then tuck back behind rider for splashdown!
      const cosmicWeight = Math.sin(p * Math.PI);
      const backD = (isPortrait ? 11.2 : 8.4) + cosmicWeight * (isPortrait ? 7.5 : 6.2);
      const sideD = cosmicWeight * (isPortrait ? 6.5 : 8.5);
      const upD = (isPortrait ? 4.4 : 3.4) + cosmicWeight * 2.4;

      this._targetPos.copy(wp)
        .addScaledVector(fwd, -backD)
        .addScaledVector(right, sideD)
        .addScaledVector(up, upD);

      // Look forward past the flipping rider toward the rushing incoming celestial body ahead!
      this._targetLook.copy(wp)
        .addScaledVector(fwd, 11.0 + cosmicWeight * 8.0)
        .addScaledVector(up, 0.5 - cosmicWeight * 2.2);

      this._targetUp.set(0, 1, 0);
      this._targetFov = (isPortrait ? 66 : 58) + cosmicWeight * 7;
      return 0.26;
    }

    // 3) Primary Action-Cam Chase View (behind & slightly above rider, swings smoothly into curves!)
    const course = getCourse(ctx.courseIndex !== undefined ? ctx.courseIndex : 3);
    const angle = ctx.angle || 0;
    const caveTight = this._computeCaveTighten(course, angle);
    const caveFactor = getCaveFactor(course, angle);

    // Smooth lateral curve swing: swings gently outside the turn to frame the curving course ahead
    const targetSwing = -bank * (isPortrait ? 2.8 : 4.2) * (1 - caveTight * 0.72);
    this.curveSwing = smoothDampScalar(this.curveSwing, targetSwing, this.swingVel, 'v', 0.34, Math.min(0.05, Math.max(0.001, dtForSwing)));
    const clampedSwing = Math.max(-(CAVE_HALF_W - 1.4), Math.min(CAVE_HALF_W - 1.4, this.curveSwing));

    // Dynamic zoom & FOV for speed thrills, big jumps, and per-world camera personality (no snapping!)
    const camStyle = course.cameraStyle || {};
    const backScale = camStyle.backScale || 1.0;
    const upScale = camStyle.upScale || 1.0;
    const bankFollow = camStyle.bankFollow !== undefined ? camStyle.bankFollow : 0.32;
    const styleFovBoost = camStyle.fovBoost || 0;

    let pullBackWeight = 0;
    let pullBackAdd = 0;
    let pullUpAdd = 0;
    if (camStyle.pullBackZone) {
      const pbz = camStyle.pullBackZone;
      const aNow = wrapAngle(angle);
      const enterP = smoothstep(pbz.start - 12 * DEG, pbz.start + 8 * DEG, aNow);
      const exitP = 1 - smoothstep(pbz.end - 8 * DEG, pbz.end + 12 * DEG, aNow);
      pullBackWeight = Math.max(0, Math.min(1, enterP * exitP));
      pullBackAdd = (pbz.backAdd || 0) * pullBackWeight;
      pullUpAdd = (pbz.upAdd || 0) * pullBackWeight;
    }

    const airLift = Math.min(3.4, jumpHeight * 0.42);
    const airPull = Math.min(2.6, jumpHeight * 0.32) * (1 - caveTight * 0.8);
    const baseBack = (isPortrait ? 9.6 : isShortLandscape ? 7.2 : 7.8) * backScale + pullBackAdd;
    const baseUp = (isPortrait ? 4.25 : isShortLandscape ? 3.15 : 3.40) * upScale + pullUpAdd;

    const backDist = (baseBack + airPull) * (1 - caveTight * 0.28);
    const upOffset = (baseUp + airLift * 0.55) * (1 - caveTight * 0.26);

    // Anchor smoothly between ground track and airborne rider so jumps feel huge while road ahead stays readable
    const anchorPos = gp.clone().lerp(wp, 0.52);

    this._targetPos.copy(anchorPos)
      .addScaledVector(fwd, -backDist)
      .addScaledVector(up, upOffset)
      .addScaledVector(right, clampedSwing);

    // Enforce strict terrain & cave-ceiling clearance on camera position (NEVER clips terrain or cave roof!)
    const backAngle = wrapAngle(angle - backDist / PLANET_R);
    const backGroundH = evaluateCourseElevation(course, backAngle);
    const currGroundH = evaluateCourseElevation(course, angle);
    const minCamR = PLANET_R + Math.max(backGroundH, currGroundH) + 1.45;

    const radialVec = this._targetPos.clone().sub(planetPos);
    let camR = radialVec.length();
    if (camR < minCamR && camR > 0.001) {
      radialVec.multiplyScalar(minCamR / camR);
      this._targetPos.copy(planetPos).add(radialVec);
      camR = minCamR;
    }

    // Clamp camera height strictly inside the cave bore roof whenever approaching or inside a cave!
    const backCave = getCaveCeilingClearance(course, backAngle, 0);
    const currCave = getCaveCeilingClearance(course, angle, 0);
    if ((backCave && backCave.inHardZone) || (currCave && currCave.inHardZone) || caveTight > 0.45) {
      const refCeiling = Math.min(
        backCave ? backCave.innerCeilingH : 999,
        currCave ? currCave.innerCeilingH : 999,
        currGroundH - 0.18 + CAVE_CROWN_H
      );
      const maxCamR = PLANET_R + refCeiling - 1.20;
      if (camR > maxCamR && camR > 0.001) {
        radialVec.multiplyScalar(maxCamR / camR);
        this._targetPos.copy(planetPos).add(radialVec);
      }
    }

    // Look ahead along the curving road so upcoming jumps, ramps, caves, bridges & collectibles read clearly!
    const lookAheadDist = (isPortrait ? 13.5 : 12.2) * (1 - caveTight * 0.18);
    const lookCurvePeek = bank * 4.8 * (1 - caveTight * 0.65);
    const lookUp = (isPortrait ? 1.55 : 1.38) + jumpHeight * 0.34 - caveTight * 0.22;

    this._targetLook.copy(anchorPos)
      .addScaledVector(fwd, lookAheadDist)
      .addScaledVector(up, lookUp)
      .addScaledVector(right, lookCurvePeek);

    // Gentle bank-aligned up vector (stronger lean on Uranus bobsled & Black Hole accretion disk!)
    this._targetUp.copy(up).lerp(new THREE.Vector3(0, 1, 0), 1.0 - bankFollow).normalize();

    const boostFov = styleFovBoost + Math.max(0, speedMult - 1.0) * 10 + Math.min(5, jumpHeight * 0.7) + caveFactor * 3;
    this._targetFov = (isPortrait ? 65 : 58) + boostFov;

    return caveTight > 0.3 ? 0.18 : 0.24;
  }

  snapToState(state, ctx) {
    this.state = state;
    this.curveSwing = -(ctx.bank || 0) * 3.0;
    this.swingVel.v = 0;
    this._computeTargets(state, ctx, 0.016);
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
    const nextState = this.determineState(ctx.isSpaceJump, ctx.garageOpen);
    this.state = nextState;
    const stepDt = Math.min(0.05, Math.max(0.001, dt));
    const smoothTime = this._computeTargets(nextState, ctx, stepDt);

    this.pos.x = smoothDampScalar(this.pos.x, this._targetPos.x, this.posVel, 'x', smoothTime, stepDt);
    this.pos.y = smoothDampScalar(this.pos.y, this._targetPos.y, this.posVel, 'y', smoothTime, stepDt);
    this.pos.z = smoothDampScalar(this.pos.z, this._targetPos.z, this.posVel, 'z', smoothTime, stepDt);

    // Post-damp hard clamp inside cave & above terrain so smoothDamp overshoot can NEVER clip!
    if (nextState === CAM_STATES.ACTION_CHASE) {
      const planetPos = ctx.planetPos || new THREE.Vector3(0, 0, 0);
      const course = getCourse(ctx.courseIndex !== undefined ? ctx.courseIndex : 3);
      const angle = ctx.angle || 0;
      const backAngle = wrapAngle(angle - 6.5 / PLANET_R);
      const minR = PLANET_R + Math.max(evaluateCourseElevation(course, backAngle), evaluateCourseElevation(course, angle)) + 1.25;
      const radVec = this.pos.clone().sub(planetPos);
      let r = radVec.length();
      if (r < minR && r > 0.001) {
        radVec.multiplyScalar(minR / r);
        this.pos.copy(planetPos).add(radVec);
        r = minR;
      }
      const backCave = getCaveCeilingClearance(course, backAngle, 0);
      const currCave = getCaveCeilingClearance(course, angle, 0);
      if ((backCave && backCave.inHardZone) || (currCave && currCave.inHardZone)) {
        const ceilH = Math.min(
          backCave ? backCave.innerCeilingH : 999,
          currCave ? currCave.innerCeilingH : 999
        );
        const maxR = PLANET_R + ceilH - 1.05;
        if (r > maxR && r > 0.001) {
          radVec.multiplyScalar(maxR / r);
          this.pos.copy(planetPos).add(radVec);
        }
      }
    }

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
