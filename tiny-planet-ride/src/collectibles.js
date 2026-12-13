import * as THREE from '../vendor/three.module.min.js';
import { PLANET_R, DEG, wrapAngle, getTrackElevation } from './track.js';
import { createStarGeometry } from './geo-utils.js';

const STAR_LAYOUT = [
  // Ground curve after portal
  { deg: 10, h: 0.9 },
  { deg: 14, h: 0.9 },
  // Ramp #1 arc (lip 28°)
  { deg: 30, h: 2.5 },
  { deg: 35, h: 3.6 },
  { deg: 40, h: 3.2 },
  // Bridge hop (52°-74°)
  { deg: 58, h: 1.5 },
  { deg: 63, h: 1.8 },
  { deg: 68, h: 1.5 },
  // Ramp #2 arc (lip 102°)
  { deg: 104, h: 2.7 },
  { deg: 109, h: 3.8 },
  { deg: 114, h: 2.6 },
  // Campsite stretch
  { deg: 155, h: 0.95 },
  { deg: 165, h: 0.95 },
  // Approach Ramp #3 arc (lip 205°)
  { deg: 208, h: 2.3 },
  // Inside Cave gentle star line
  { deg: 252, h: 1.15 },
  { deg: 264, h: 1.15 },
  // Cave Exit Hero Flip arc (lip 302°)
  { deg: 307, h: 3.4 },
  { deg: 314, h: 3.9 },
];

const RING_LAYOUT = [
  { deg: 40, h: 3.1, color: 0x3ef5c5 },
  { deg: 112, h: 3.2, color: 0xffd23f },
  { deg: 212, h: 2.3, color: 0x52c7ff },
  { deg: 318, h: 3.4, color: 0xff7ae6 },
];

export class CollectiblesSystem {
  constructor(scene, planetGroup) {
    this.scene = scene;
    this.planetGroup = planetGroup;

    // 1) Floating 3D Stars (1 draw call)
    const starGeo = createStarGeometry(0.46, 0.21, 0.14);
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffd426,
      emissive: 0xffaa00,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.3,
    });
    this.stars = STAR_LAYOUT.map((s) => ({
      angle: s.deg * DEG,
      baseH: s.h,
      collected: false,
      popT: 1,
    }));
    this.starInstanced = new THREE.InstancedMesh(starGeo, this.starMat, this.stars.length);
    this.starInstanced.frustumCulled = false;
    this.planetGroup.add(this.starInstanced);

    // 2) Boost Rings (1 draw call)
    const ringGeo = new THREE.TorusGeometry(1.18, 0.11, 8, 22);
    ringGeo.rotateY(Math.PI / 2); // face along track
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.rings = RING_LAYOUT.map((r) => ({
      angle: r.deg * DEG,
      h: r.h,
      color: new THREE.Color(r.color),
      hitCooldown: 0,
    }));
    this.ringInstanced = new THREE.InstancedMesh(ringGeo, this.ringMat, this.rings.length);
    this.ringInstanced.frustumCulled = false;
    for (let i = 0; i < this.rings.length; i++) {
      this.ringInstanced.setColorAt(i, this.rings[i].color);
    }
    if (this.ringInstanced.instanceColor) this.ringInstanced.instanceColor.needsUpdate = true;
    this.planetGroup.add(this.ringInstanced);

    // 3) Unified Particle Pool (160 low-poly icosahedrons, 1 draw call)
    this.maxParticles = 160;
    const pGeo = new THREE.IcosahedronGeometry(0.095, 0);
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
        x + (Math.random() - 0.5) * 0.3,
        y + (Math.random() - 0.5) * 0.3,
        z + (Math.random() - 0.5) * 0.3,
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

  update(dt, time, vehicleAngle, vehicleHeightAboveR, stageOffsetDeg = 0, snowFlurries = false) {
    const a = wrapAngle(vehicleAngle);
    const vRad = vehicleHeightAboveR;
    let starsCollected = 0;
    let ringTriggered = false;

    // Update & check stars
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (s.popT < 1) s.popT = Math.min(1, s.popT + dt * 3.0);

      const starAng = wrapAngle(s.angle + ((i % 2 === 0 ? 1 : -1) * stageOffsetDeg * DEG));
      const groundH = getTrackElevation(starAng);
      const h = Math.max(s.baseH, groundH + 0.65) + Math.sin(time * 3.4 + i) * 0.16;

      if (!s.collected) {
        let dAng = Math.abs(a - starAng);
        if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
        const arcDist = dAng * PLANET_R;
        const dh = Math.abs(vRad - h);
        if (arcDist < 1.55 && dh < 1.75) {
          s.collected = true;
          starsCollected++;
          this.spawnBurst(0, PLANET_R + vRad + 0.4, 0, 9, ['#ffe033', '#fff5a6', '#ff9f1c'], 5.2, 0.95, 0.55, -3.5);
        }
      }

      const scale = s.collected ? 0 : s.popT * (1.0 + Math.sin(time * 4 + i) * 0.08);
      const r = PLANET_R + h;
      this._dummyPos.set(r * Math.sin(starAng), r * Math.cos(starAng), 0);
      this._dummyEuler.set(0, time * 2.4 + i * 0.5, -starAng);
      this._dummyQuat.setFromEuler(this._dummyEuler);
      this._dummyScale.setScalar(scale);
      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.starInstanced.setMatrixAt(i, this._dummyMatrix);
    }
    this.starInstanced.instanceMatrix.needsUpdate = true;

    // Update & check boost rings
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      if (ring.hitCooldown > 0) ring.hitCooldown = Math.max(0, ring.hitCooldown - dt);

      let dAng = Math.abs(a - ring.angle);
      if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
      if (ring.hitCooldown <= 0 && dAng * PLANET_R < 1.45 && Math.abs(vRad - ring.h) < 1.85) {
        ring.hitCooldown = 3.0;
        ringTriggered = true;
        this.spawnBurst(0, PLANET_R + vRad + 0.5, 0, 14, ['#3ef5c5', '#ffd23f', '#ffffff'], 6.5, 1.15, 0.7, -2.5);
      }

      const r = PLANET_R + ring.h;
      const pulse = ring.hitCooldown > 2.2 ? 1.35 : 1.0 + Math.sin(time * 4.5 + i) * 0.06;
      this._dummyPos.set(r * Math.sin(ring.angle), r * Math.cos(ring.angle), 0);
      this._dummyEuler.set(0, 0, -ring.angle);
      this._dummyQuat.setFromEuler(this._dummyEuler);
      this._dummyScale.setScalar(pulse);
      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.ringInstanced.setMatrixAt(i, this._dummyMatrix);
    }
    this.ringInstanced.instanceMatrix.needsUpdate = true;

    // Gentle snow flurries on Snowy Alps stage
    if (snowFlurries && Math.random() < dt * 26) {
      this.spawnParticle(
        (Math.random() - 0.5) * 32,
        24 + Math.random() * 6,
        (Math.random() - 0.5) * 18,
        -1.2 + Math.random() * 0.8,
        -2.4 - Math.random() * 1.4,
        (Math.random() - 0.5) * 0.8,
        '#ffffff',
        0.55,
        2.6,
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
