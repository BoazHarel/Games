import * as THREE from '../vendor/three.module.min.js';
import {
  PLANET_R,
  DEG,
  wrapAngle,
  getCourse,
  sampleCourse,
} from './track.js';
import { createStarGeometry } from './geo-utils.js';

const MAX_STARS = 24;
const MAX_RINGS = 8;

export class CollectiblesSystem {
  constructor(scene, planetGroup) {
    this.scene = scene;
    this.planetGroup = planetGroup;

    // 1) Floating 3D Stars (1 draw call)
    const starGeo = createStarGeometry(0.48, 0.22, 0.15);
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffd426,
      emissive: 0xffaa00,
      emissiveIntensity: 0.55,
      roughness: 0.20,
      metalness: 0.35,
    });
    this.stars = [];
    this.starInstanced = new THREE.InstancedMesh(starGeo, this.starMat, MAX_STARS);
    this.starInstanced.frustumCulled = false;
    this.planetGroup.add(this.starInstanced);

    // 2) Boost Rings (1 draw call)
    const ringGeo = new THREE.TorusGeometry(1.25, 0.12, 8, 22);
    ringGeo.rotateY(Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.rings = [];
    this.ringInstanced = new THREE.InstancedMesh(ringGeo, this.ringMat, MAX_RINGS);
    this.ringInstanced.frustumCulled = false;
    this.planetGroup.add(this.ringInstanced);

    // 3) Unified Particle Pool (260 instances, 1 draw call)
    this.maxParticles = 260;
    const pGeo = new THREE.IcosahedronGeometry(0.11, 0);
    this.pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(pGeo, this.pMat, this.maxParticles);
    this.particleInstanced.frustumCulled = false;
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        gravity: 0,
        size: 1,
        color: new THREE.Color(1, 1, 1),
      });
    }
    this.particleCursor = 0;
    this.scene.add(this.particleInstanced);

    this._dummyMatrix = new THREE.Matrix4();
    this._dummyPos = new THREE.Vector3();
    this._dummyQuat = new THREE.Quaternion();
    this._dummyScale = new THREE.Vector3();
    this._dummyEuler = new THREE.Euler();

    this.setCourse(0);
  }

  setCourse(courseIndex) {
    this.course = getCourse(courseIndex);
    this.stars = this.course.stars.map((s) => {
      const ang = wrapAngle(s.deg * DEG);
      const samp = sampleCourse(this.course, ang);
      return {
        angle: ang,
        samp,
        baseH: s.h,
        collected: false,
        popT: 1,
      };
    });
    this.starInstanced.count = Math.min(MAX_STARS, this.stars.length);

    this.rings = this.course.rings.map((r) => {
      const ang = wrapAngle(r.deg * DEG);
      const samp = sampleCourse(this.course, ang);
      return {
        angle: ang,
        samp,
        h: r.h,
        color: new THREE.Color(r.color),
        hitCooldown: 0,
      };
    });
    this.ringInstanced.count = Math.min(MAX_RINGS, this.rings.length);
    for (let i = 0; i < this.ringInstanced.count; i++) {
      this.ringInstanced.setColorAt(i, this.rings[i].color);
    }
    if (this.ringInstanced.instanceColor) this.ringInstanced.instanceColor.needsUpdate = true;
  }

  resetLapCollectibles() {
    for (const s of this.stars) {
      s.collected = false;
      s.popT = 0;
    }
    for (const r of this.rings) {
      r.hitCooldown = 0;
    }
  }

  clearParticles() {
    for (const p of this.particles) p.active = false;
  }

  spawnParticle(x, y, z, vx, vy, vz, colorHex, size = 1.0, life = 0.65, gravity = -6.0) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    p.active = true;
    p.life = life;
    p.maxLife = life;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.gravity = gravity;
    p.size = size;
    p.color.set(colorHex);
  }

  spawnBurst(x, y, z, count, colors, speed = 4.5, size = 1.0, life = 0.7, gravity = -7.0) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const up = 0.35 + Math.random() * 0.9;
      const sp = speed * (0.55 + Math.random() * 0.65);
      const col = colors[i % colors.length];
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.35,
        y + (Math.random() - 0.5) * 0.35,
        z + (Math.random() - 0.5) * 0.35,
        Math.cos(a) * sp,
        up * sp,
        Math.sin(a) * sp,
        col,
        size * (0.7 + Math.random() * 0.6),
        life * (0.8 + Math.random() * 0.4),
        gravity
      );
    }
  }

  spawnMudSplash(worldPos, forwardVec, count = 18) {
    const colors = ['#4e2f1b', '#6b4024', '#8b5732', '#3a2112'];
    for (let i = 0; i < count; i++) {
      const spreadZ = (Math.random() - 0.5) * 4.6;
      const backX = -forwardVec.x * (2.2 + Math.random() * 2.8);
      const backZ = -forwardVec.z * (2.2 + Math.random() * 2.8);
      this.spawnParticle(
        worldPos.x - forwardVec.x * 0.55 + (Math.random() - 0.5) * 0.8,
        worldPos.y + 0.22,
        worldPos.z - forwardVec.z * 0.55 + (Math.random() - 0.5) * 1.1,
        backX + (Math.random() - 0.5) * 1.6,
        3.8 + Math.random() * 4.2,
        backZ + spreadZ,
        colors[i % colors.length],
        1.35 + Math.random() * 0.85,
        0.65 + Math.random() * 0.25,
        -12.5
      );
    }
  }

  spawnWaterRoosterTail(worldPos, forwardVec, tint = '#4be8ff', count = 20) {
    const colors = [tint, '#a8f7ff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const side = (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.8);
      this.spawnParticle(
        worldPos.x - forwardVec.x * 0.50 + (Math.random() - 0.5) * 0.5,
        worldPos.y + 0.24,
        worldPos.z + (Math.random() - 0.5) * 1.1,
        -forwardVec.x * (2.4 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.4,
        4.4 + Math.random() * 4.2,
        side - forwardVec.z * 1.8,
        colors[i % colors.length],
        1.25 + Math.random() * 0.75,
        0.60 + Math.random() * 0.25,
        -11.0
      );
    }
  }

  spawnClayDust(worldPos, trackHex) {
    this.spawnBurst(worldPos.x, worldPos.y + 0.18, worldPos.z, 10, [trackHex, '#e2c5a6', '#ffffff'], 4.2, 0.95, 0.50, -5.5);
  }

  spawnPropSmash(worldPos, propType) {
    const palettes = {
      cone: ['#ff6d1f', '#ffffff', '#ffd426'],
      crate: ['#d49456', '#8d5524', '#f2cfa0'],
      snowman: ['#ffffff', '#d9f2ff', '#ff7b1c'],
      beachball: ['#ff595e', '#ffca3a', '#38bdf8', '#ffffff'],
      lunarCrate: ['#b86bff', '#4de8ff', '#ffffff'],
      crystalShard: ['#7ceeff', '#ffffff', '#ffe5a3'],
      plasmaOrb: ['#ff9e2c', '#ffe047', '#38bdf8', '#f472b6'],
    };
    const cols = palettes[propType] || palettes.cone;
    this.spawnBurst(worldPos.x, worldPos.y + 0.45, worldPos.z, 16, cols, 5.8, 1.05, 0.65, -7.5);
  }

  spawnAmbientEffect(dt, ambientEffect, vehiclePos) {
    if (!ambientEffect || ambientEffect === 'none') return;
    const vx = vehiclePos ? vehiclePos.x : 0;
    const vy = vehiclePos ? vehiclePos.y : PLANET_R;
    const vz = vehiclePos ? vehiclePos.z : 0;
    if (ambientEffect === 'diamondRain' && Math.random() < dt * 36) {
      this.spawnParticle(
        vx + 6 + Math.random() * 28, vy + 10 + Math.random() * 8, vz + (Math.random() - 0.5) * 20,
        -2.8, -7.2 - Math.random() * 2.5, (Math.random() - 0.5) * 0.6,
        Math.random() > 0.4 ? '#c5f6fa' : '#ffffff', 0.72, 1.8, -1.0
      );
    } else if (ambientEffect === 'solarSparks' && Math.random() < dt * 28) {
      this.spawnParticle(
        vx + 4 + Math.random() * 24, vy + Math.random() * 4, vz + (Math.random() - 0.5) * 18,
        -1.5 + (Math.random() - 0.5) * 2.0, 4.5 + Math.random() * 3.5, (Math.random() - 0.5) * 1.5,
        Math.random() > 0.4 ? '#ffe047' : '#ff6a00', 0.85, 1.1, 0.0
      );
    } else if (ambientEffect === 'ringGlitter' && Math.random() < dt * 28) {
      this.spawnParticle(
        vx + 4 + Math.random() * 28, vy + 1 + Math.random() * 12, vz + (Math.random() - 0.5) * 18,
        -2.0, 0.4, (Math.random() - 0.5) * 0.6,
        Math.random() > 0.45 ? '#7ceeff' : '#ffe5a3', 0.68, 1.4, 0.0
      );
    } else if (ambientEffect === 'lavaPlumes' && Math.random() < dt * 24) {
      this.spawnParticle(
        vx + 6 + Math.random() * 20, vy + Math.random() * 3, vz + (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 2.2, 5.5 + Math.random() * 3.0, (Math.random() - 0.5) * 2.2,
        Math.random() > 0.35 ? '#ff5900' : '#ffe047', 0.85, 1.1, -6.5
      );
    } else if ((ambientEffect === 'iceGeysers' || ambientEffect === 'cometJets') && Math.random() < dt * 28) {
      this.spawnParticle(
        vx + 6 + Math.random() * 22, vy + Math.random() * 3, vz + (Math.random() - 0.5) * 16,
        -1.8 + (Math.random() - 0.5) * 1.6, 5.8 + Math.random() * 2.8, (Math.random() - 0.5) * 1.6,
        Math.random() > 0.4 ? '#99f0ff' : '#ffffff', 0.78, 1.25, -4.5
      );
    } else if (ambientEffect === 'stardust' && Math.random() < dt * 28) {
      const cols = ['#f472b6', '#38bdf8', '#e879f9', '#ffe066'];
      this.spawnParticle(
        vx + 4 + Math.random() * 28, vy + 1 + Math.random() * 14, vz + (Math.random() - 0.5) * 20,
        -1.5, 0.6, (Math.random() - 0.5) * 0.6,
        cols[Math.floor(Math.random() * cols.length)], 0.72, 1.6, 0.0
      );
    } else if (ambientEffect === 'warpSparks' && Math.random() < dt * 32) {
      const cols = ['#ff9e2c', '#ffe066', '#38bdf8', '#a855f7'];
      this.spawnParticle(
        vx + 6 + Math.random() * 26, vy + 1 + Math.random() * 10, vz + (Math.random() - 0.5) * 18,
        -5.5, 1.5, (Math.random() - 0.5) * 1.2,
        cols[Math.floor(Math.random() * cols.length)], 0.82, 0.9, 0.0
      );
    }
  }

  spawnRocketTrail(worldPos, forwardVec) {
    const cols = ['#ff9f1c', '#ffd426', '#3ef5c5', '#ff595e', '#ffffff'];
    for (let i = 0; i < 8; i++) {
      this.spawnParticle(
        worldPos.x - forwardVec.x * 1.1 + (Math.random() - 0.5) * 0.5,
        worldPos.y - forwardVec.y * 1.1 + (Math.random() - 0.5) * 0.5,
        worldPos.z - forwardVec.z * 1.1 + (Math.random() - 0.5) * 0.5,
        -forwardVec.x * (5.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.0,
        -forwardVec.y * (5.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.0,
        -forwardVec.z * (5.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.0,
        cols[(Math.floor(Math.random() * cols.length))],
        1.45 + Math.random() * 0.85,
        0.72,
        -0.8
      );
    }
  }

  update(dt, time, vehicleAngle, vehicleHeightAboveR, vehicleWorldPos, snowFlurries = false, isSpaceJumping = false) {
    const a = wrapAngle(vehicleAngle);
    const vRad = vehicleHeightAboveR;
    let starsCollected = 0;
    let ringTriggered = false;

    const basis = new THREE.Matrix4();
    const spinQ = new THREE.Quaternion();
    const baseQ = new THREE.Quaternion();

    // Update & check stars along the 3D spherical spline
    for (let i = 0; i < this.starInstanced.count; i++) {
      const s = this.stars[i];
      if (s.popT < 1) s.popT = Math.min(1, s.popT + dt * 3.0);

      const h = Math.max(s.baseH, s.samp.elev + 0.68) + Math.sin(time * 3.4 + i) * 0.16;

      if (!isSpaceJumping && !s.collected) {
        let dAng = Math.abs(a - s.angle);
        if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
        const arcDist = dAng * PLANET_R;
        const dh = Math.abs(vRad - h);
        if (arcDist < 1.85 && dh < 2.1) {
          s.collected = true;
          starsCollected++;
          const wp = vehicleWorldPos || new THREE.Vector3(0, PLANET_R + vRad, 0);
          this.spawnBurst(wp.x, wp.y + 0.45, wp.z, 10, ['#ffe033', '#fff5a6', '#ff9f1c'], 5.2, 1.0, 0.55, -3.5);
        }
      }

      const scale = s.collected ? 0 : s.popT * (1.0 + Math.sin(time * 4 + i) * 0.08);
      this._dummyPos.copy(s.samp.U).multiplyScalar(PLANET_R + h);
      basis.makeBasis(s.samp.T, s.samp.U_banked, s.samp.B_banked);
      baseQ.setFromRotationMatrix(basis);
      spinQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), time * 2.5 + i * 0.5);
      this._dummyQuat.copy(baseQ).multiply(spinQ);
      this._dummyScale.setScalar(scale);
      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.starInstanced.setMatrixAt(i, this._dummyMatrix);
    }
    this.starInstanced.instanceMatrix.needsUpdate = true;

    // Update & check boost rings along the 3D spherical spline
    for (let i = 0; i < this.ringInstanced.count; i++) {
      const ring = this.rings[i];
      if (ring.hitCooldown > 0) ring.hitCooldown = Math.max(0, ring.hitCooldown - dt);

      if (!isSpaceJumping) {
        let dAng = Math.abs(a - ring.angle);
        if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
        if (ring.hitCooldown <= 0 && dAng * PLANET_R < 1.75 && Math.abs(vRad - ring.h) < 2.15) {
          ring.hitCooldown = 3.0;
          ringTriggered = true;
          const wp = vehicleWorldPos || new THREE.Vector3(0, PLANET_R + vRad, 0);
          this.spawnBurst(wp.x, wp.y + 0.5, wp.z, 15, ['#3ef5c5', '#ffd23f', '#ffffff'], 6.6, 1.15, 0.7, -2.5);
        }
      }

      const pulse = ring.hitCooldown > 2.2 ? 1.35 : 1.0 + Math.sin(time * 4.5 + i) * 0.06;
      this._dummyPos.copy(ring.samp.U).multiplyScalar(PLANET_R + ring.h);
      basis.makeBasis(ring.samp.T, ring.samp.U_banked, ring.samp.B_banked);
      this._dummyQuat.setFromRotationMatrix(basis);
      this._dummyScale.setScalar(pulse);
      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.ringInstanced.setMatrixAt(i, this._dummyMatrix);
    }
    this.ringInstanced.instanceMatrix.needsUpdate = true;

    // Gentle snow flurries in chase-cam forward sky
    if (snowFlurries && !isSpaceJumping && Math.random() < dt * 30) {
      const vx = vehicleWorldPos ? vehicleWorldPos.x : 0;
      const vy = vehicleWorldPos ? vehicleWorldPos.y : PLANET_R;
      const vz = vehicleWorldPos ? vehicleWorldPos.z : 0;
      this.spawnParticle(
        vx + 4 + Math.random() * 26,
        vy + 8 + Math.random() * 8,
        vz + (Math.random() - 0.5) * 20,
        -1.8 + Math.random() * 0.8,
        -2.6 - Math.random() * 1.4,
        (Math.random() - 0.5) * 0.8,
        '#ffffff',
        0.55,
        2.4,
        -0.3
      );
    }

    // Update particle pool
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this._dummyMatrix.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, this._dummyMatrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummyMatrix.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, this._dummyMatrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);

      const t = Math.max(0, p.life / p.maxLife);
      const sc = p.size * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5);
      this._dummyQuat.identity();
      this._dummyScale.setScalar(sc);
      this._dummyMatrix.compose(p.pos, this._dummyQuat, this._dummyScale);
      this.particleInstanced.setMatrixAt(i, this._dummyMatrix);
      this.particleInstanced.setColorAt(i, p.color);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }

    return { starsCollected, ringTriggered };
  }
}
