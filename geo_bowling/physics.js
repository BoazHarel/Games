// 2D Monster-Truck Minigolf Bowling Physics Engine + Invisible Mario-Kart Assist
(function (root) {
  const FIXED_DT = 1 / 120;
  const TRUCK_RADIUS = 16;
  const PIN_RADIUS = 9.5;
  const STOP_SPEED = 14;
  const STOP_HOLD = 0.24;
  const MAX_SHOT_TIME = 7.2;

  const TIRE_MODES = {
    standard: {
      name: 'Standard',
      maxSpeed: 930,
      wallRest: 0.78,
      drag: 0.9890,
      sandDrag: 0.964,
      iceDrag: 0.9965,
      pinKnock: 1.0,
      pinSlowdown: 0.92,
      mtnRest: 0.96
    },
    bouncy: {
      name: 'Bouncy',
      maxSpeed: 950,
      wallRest: 0.96,
      drag: 0.9912,
      sandDrag: 0.966,
      iceDrag: 0.9968,
      pinKnock: 0.96,
      pinSlowdown: 0.93,
      mtnRest: 1.14
    },
    heavy: {
      name: 'Heavy',
      maxSpeed: 840,
      wallRest: 0.64,
      drag: 0.9862,
      sandDrag: 0.982,
      iceDrag: 0.9945,
      pinKnock: 1.48,
      pinSlowdown: 0.985,
      mtnRest: 0.80
    }
  };

  function getAssistLevel(shotNumber) {
    if (shotNumber <= 4) return 0; // Shots 1-4: 100% pure honest physics
    if (shotNumber === 5) return 1;
    if (shotNumber === 6) return 2;
    if (shotNumber === 7) return 3;
    return 4; // Shot 8+
  }

  function pointInPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  function closestPointOnSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) return { x: ax, y: ay, t: 0 };
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return { x: ax + t * dx, y: ay + t * dy, t };
  }

  function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
      (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return (ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy)) &&
           (ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy));
  }

  function hasLineOfSight(ax, ay, bx, by, wall) {
    for (let i = 0, n = wall.length; i < n; i++) {
      const p = wall[i], q = wall[(i + 1) % n];
      if (segsIntersect(ax, ay, bx, by, p[0], p[1], q[0], q[1])) return false;
    }
    return true;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function getGateSegment(obs, time) {
    const offset = Math.sin(time * obs.speed + obs.phase) * obs.amp;
    const cx = obs.x + Math.cos(obs.ang) * offset;
    const cy = obs.y + Math.sin(obs.ang) * offset;
    const half = obs.len * 0.5;
    // Bar itself lies perpendicular to slide axis or along slide axis — perpendicular creates a nice sweeping blocker
    const bx = -Math.sin(obs.ang) * half;
    const by = Math.cos(obs.ang) * half;
    return { ax: cx - bx, ay: cy - by, bx: cx + bx, by: cy + by, cx, cy };
  }

  class CourseSimulation {
    constructor(course, hooks = {}) {
      this.course = course;
      this.hooks = hooks;
      this.time = 0;
      this.shotNumber = 0; // increments when each shot is fired
      this.shotActive = false;
      this.shotElapsed = 0;
      this.stopTimer = 0;
      this.tireMode = 'standard';
      this.comboCount = 0;
      this.wallBouncesThisShot = 0;
      this.hitPinThisShot = false;
      this.boostCooldown = 0;

      // Compute initial heading facing first waypoint / pin center
      const p1 = course.path && course.path.length > 1 ? course.path[1] : course.pins[0];
      const initAngle = Math.atan2(p1[1] - course.tee[1], p1[0] - course.tee[0]);

      this.truck = {
        x: course.tee[0],
        y: course.tee[1],
        vx: 0,
        vy: 0,
        r: TRUCK_RADIUS,
        angle: initAngle,
        wheelPhase: 0,
        squash: 0,
        onIce: false,
        onSand: false
      };

      this.pins = course.pins.map((p, idx) => ({
        id: idx,
        x: p[0],
        y: p[1],
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        rot: 0,
        vrot: 0,
        r: PIN_RADIUS,
        isCapital: !!p[2],
        state: 'standing', // 'standing' | 'tumbling' | 'down'
        tumbleTime: 0
      }));
    }

    setTireMode(mode) {
      if (TIRE_MODES[mode]) this.tireMode = mode;
    }

    getStandingPins() {
      return this.pins.filter(p => p.state === 'standing');
    }

    isCleared() {
      return this.pins.every(p => p.state !== 'standing');
    }

    // Choose best interior navigation target toward nearest standing pin (handles curved countries!)
    _getAssistTarget(fromX, fromY) {
      const standing = this.getStandingPins();
      if (standing.length === 0) return null;

      // First check if any standing pin has direct clear line of sight
      let bestDirect = null, bestDirectDist = Infinity;
      for (const p of standing) {
        const d = Math.hypot(p.x - fromX, p.y - fromY);
        if (d < bestDirectDist && hasLineOfSight(fromX, fromY, p.x, p.y, this.course.wall)) {
          bestDirectDist = d;
          bestDirect = p;
        }
      }
      if (bestDirect) return { x: bestDirect.x, y: bestDirect.y, isPin: true, dist: bestDirectDist };

      // Otherwise route smoothly along course interior waypoints toward the pin zone!
      const wp = this.course.path || [];
      if (wp.length >= 2) {
        // Find target pin closest to end of path
        const targetPin = standing[0];
        let bestPinWp = wp.length - 1, bestPinWpD = Infinity;
        let bestTruckWp = 0, bestTruckWpD = Infinity;
        for (let i = 0; i < wp.length; i++) {
          const dt = Math.hypot(wp[i][0] - fromX, wp[i][1] - fromY);
          if (dt < bestTruckWpD) { bestTruckWpD = dt; bestTruckWp = i; }
          const dp = Math.hypot(wp[i][0] - targetPin.x, wp[i][1] - targetPin.y);
          if (dp < bestPinWpD) { bestPinWpD = dp; bestPinWp = i; }
        }
        const dir = bestPinWp >= bestTruckWp ? 1 : -1;
        // Pick the furthest visible waypoint moving from bestTruckWp toward bestPinWp
        let chosen = wp[bestTruckWp];
        for (let i = bestTruckWp; i !== bestPinWp + dir; i += dir) {
          if (hasLineOfSight(fromX, fromY, wp[i][0], wp[i][1], this.course.wall)) {
            chosen = wp[i];
          }
        }
        return { x: chosen[0], y: chosen[1], isPin: false, dist: Math.hypot(chosen[0] - fromX, chosen[1] - fromY) };
      }

      // Fallback: nearest standing pin
      let nearest = standing[0], nd = Infinity;
      for (const p of standing) {
        const d = Math.hypot(p.x - fromX, p.y - fromY);
        if (d < nd) { nd = d; nearest = p; }
      }
      return { x: nearest.x, y: nearest.y, isPin: true, dist: nd };
    }

    fireShot(dirAngle, power01) {
      if (this.shotActive || this.isCleared()) return false;
      const p = Math.max(0.08, Math.min(1, power01));
      this.shotNumber++;
      this.shotActive = true;
      this.shotElapsed = 0;
      this.stopTimer = 0;
      this.comboCount = 0;
      this.wallBouncesThisShot = 0;
      this.hitPinThisShot = false;
      this.boostCooldown = 0;

      const mode = TIRE_MODES[this.tireMode] || TIRE_MODES.standard;
      const assist = getAssistLevel(this.shotNumber);

      let launchAngle = dirAngle;
      let speed = (0.22 + 0.78 * p) * mode.maxSpeed;

      // Invisible Mario-Kart launch aim nudge ONLY starting on shot 5 (assist >= 1)
      if (assist >= 1) {
        const tgt = this._getAssistTarget(this.truck.x, this.truck.y);
        if (tgt) {
          const toTarget = Math.atan2(tgt.y - this.truck.y, tgt.x - this.truck.x);
          const diff = wrapAngle(toTarget - launchAngle);
          const absDiff = Math.abs(diff);

          const maxCone = assist === 1 ? 0.44 : assist === 2 ? 0.72 : assist === 3 ? 1.25 : Math.PI;
          const maxNudge = assist === 1 ? 0.075 : assist === 2 ? 0.16 : assist === 3 ? 0.30 : 0.56;
          if (absDiff <= maxCone) {
            const nudge = Math.sign(diff) * Math.min(absDiff * 0.65, maxNudge);
            launchAngle = wrapAngle(launchAngle + nudge);
          }
          // On shot 7+, ensure gentle taps still have enough momentum to reach the target!
          if (assist >= 3 && speed < 460) {
            speed = Math.max(speed, assist === 3 ? 470 : 580);
          }
        }
      }

      this.truck.vx = Math.cos(launchAngle) * speed;
      this.truck.vy = Math.sin(launchAngle) * speed;
      this.truck.angle = launchAngle;
      this.truck.squash = 0.24 * p;

      if (this.hooks.onLaunch) this.hooks.onLaunch(p, this.tireMode, this.shotNumber);
      return true;
    }

    step(dtSeconds) {
      const clamped = Math.min(0.05, Math.max(0, dtSeconds));
      const steps = Math.max(1, Math.min(6, Math.round(clamped / FIXED_DT)));
      const h = clamped / steps;
      for (let i = 0; i < steps; i++) {
        this._substep(h);
      }
    }

    _substep(dt) {
      this.time += dt;
      if (this.boostCooldown > 0) this.boostCooldown -= dt;

      // Decay truck visual squash
      this.truck.squash *= Math.pow(0.02, dt);
      if (Math.abs(this.truck.squash) < 0.002) this.truck.squash = 0;

      // Update tumbling pins even after truck slows
      let anyTumbling = false;
      for (const pin of this.pins) {
        if (pin.state !== 'tumbling') continue;
        anyTumbling = true;
        pin.tumbleTime += dt;
        pin.x += pin.vx * dt;
        pin.y += pin.vy * dt;
        pin.z += pin.vz * dt;
        pin.vz -= 680 * dt;
        pin.rot += pin.vrot * dt;

        // Bounce off turf
        if (pin.z < 0) {
          pin.z = 0;
          if (Math.abs(pin.vz) > 45) {
            pin.vz = -pin.vz * 0.42;
            pin.vx *= 0.82;
            pin.vy *= 0.82;
          } else {
            pin.vz = 0;
            pin.vx *= 0.90;
            pin.vy *= 0.90;
          }
        }

        // Pin-to-wall bounce
        this._resolveCircleWall(pin, 0.58, false);

        // Tumbling pin knocks down standing pins (true bowling chain reaction!)
        if (pin.tumbleTime < 0.65) {
          const pSpeed = Math.hypot(pin.vx, pin.vy);
          if (pSpeed > 52) {
            const assist = getAssistLevel(this.shotNumber);
            const hitScale = 1 + assist * 0.08;
            for (const other of this.pins) {
              if (other === pin || other.state !== 'standing') continue;
              const dx = other.x - pin.x, dy = other.y - pin.y;
              const dist = Math.hypot(dx, dy);
              const minD = (pin.r + other.r) * hitScale;
              if (dist < minD) {
                const nx = dist > 0.01 ? dx / dist : 1;
                const ny = dist > 0.01 ? dy / dist : 0;
                const knockBoost = assist >= 1 ? 1 + assist * 0.14 : 1.0;
                this._knockPin(other, nx * pSpeed * 0.85 * knockBoost, ny * pSpeed * 0.85 * knockBoost, pSpeed);
                pin.vx *= 0.55;
                pin.vy *= 0.55;
              }
            }
          }
        }

        // Settle fallen pin
        const spd = Math.hypot(pin.vx, pin.vy);
        if (pin.tumbleTime > 0.85 || (pin.z <= 0.1 && spd < 22 && pin.tumbleTime > 0.22)) {
          pin.state = 'down';
          pin.vx = 0;
          pin.vy = 0;
          pin.vz = 0;
          pin.z = 0;
        }
      }

      if (!this.shotActive) return;

      this.shotElapsed += dt;
      const mode = TIRE_MODES[this.tireMode] || TIRE_MODES.standard;
      const assist = getAssistLevel(this.shotNumber);
      const t = this.truck;

      // Terrain checks (sand, ice, boost)
      t.onSand = false;
      t.onIce = false;
      for (const obs of this.course.obstacles) {
        if (obs.type === 'sand' || obs.type === 'ice') {
          const dx = t.x - obs.x, dy = t.y - obs.y;
          const ca = Math.cos(-obs.ang), sa = Math.sin(-obs.ang);
          const lx = dx * ca - dy * sa;
          const ly = dx * sa + dy * ca;
          if ((lx * lx) / (obs.rx * obs.rx) + (ly * ly) / (obs.ry * obs.ry) <= 1) {
            if (obs.type === 'sand') t.onSand = true;
            else t.onIce = true;
          }
        } else if (obs.type === 'boost') {
          const dx = t.x - obs.x, dy = t.y - obs.y;
          const ca = Math.cos(-obs.ang), sa = Math.sin(-obs.ang);
          const lx = dx * ca - dy * sa;
          const ly = dx * sa + dy * ca;
          if (Math.abs(lx) <= obs.w * 0.52 && Math.abs(ly) <= obs.h * 0.62) {
            const bx = Math.cos(obs.ang), by = Math.sin(obs.ang);
            t.vx += bx * 1450 * dt;
            t.vy += by * 1450 * dt;
            const curS = Math.hypot(t.vx, t.vy);
            if (curS > 1100) {
              t.vx = (t.vx / curS) * 1100;
              t.vy = (t.vy / curS) * 1100;
            }
            if (this.boostCooldown <= 0) {
              this.boostCooldown = 0.45;
              if (this.hooks.onBoost) this.hooks.onBoost(t.x, t.y, obs.ang);
            }
          }
        }
      }

      // Invisible Mario-Kart gentle lateral curving (ONLY on shot 6+, assist >= 2)
      if (assist >= 2 && !this.isCleared()) {
        const curSpeed = Math.hypot(t.vx, t.vy);
        if (curSpeed > 25) {
          const tgt = this._getAssistTarget(t.x, t.y);
          if (tgt) {
            const desiredAngle = Math.atan2(tgt.y - t.y, tgt.x - t.x);
            const curAngle = Math.atan2(t.vy, t.vx);
            const diff = wrapAngle(desiredAngle - curAngle);

            if (assist === 2 && tgt.dist < 165 && Math.abs(diff) < 0.9) {
              const turnRate = 1.65 * dt;
              const newAng = curAngle + Math.sign(diff) * Math.min(Math.abs(diff), turnRate);
              t.vx = Math.cos(newAng) * curSpeed;
              t.vy = Math.sin(newAng) * curSpeed;
            } else if (assist === 3 && Math.abs(diff) < 1.85) {
              const turnRate = (tgt.dist < 190 ? 3.2 : 2.1) * dt;
              const newAng = curAngle + Math.sign(diff) * Math.min(Math.abs(diff), turnRate);
              t.vx = Math.cos(newAng) * curSpeed;
              t.vy = Math.sin(newAng) * curSpeed;
              // Keep rolling slightly longer when closing in on a standing pin!
              if (tgt.dist < 180 && curSpeed < 190) {
                t.vx += Math.cos(newAng) * 150 * dt;
                t.vy += Math.sin(newAng) * 150 * dt;
              }
            } else if (assist >= 4) {
              // Smoothly curve along the interior waypoint path toward the remaining pin!
              const turnRate = (tgt.dist < 220 ? 5.2 : 3.6) * dt;
              const newAng = curAngle + Math.sign(diff) * Math.min(Math.abs(diff), turnRate);
              let nextSpeed = curSpeed;
              if (!this.hitPinThisShot && this.shotElapsed < 4.2 && nextSpeed < 300) {
                nextSpeed += 260 * dt;
              }
              t.vx = Math.cos(newAng) * nextSpeed;
              t.vy = Math.sin(newAng) * nextSpeed;
            }
          }
        }
      }

      // Integrate position
      t.x += t.vx * dt;
      t.y += t.vy * dt;

      // Apply rolling drag (scaled cleanly to 120Hz base)
      const stepFactor = dt / FIXED_DT;
      let drag = mode.drag;
      if (t.onSand) {
        drag = assist >= 2 ? (mode.drag * 0.55 + mode.sandDrag * 0.45) : mode.sandDrag;
      } else if (t.onIce) {
        drag = mode.iceDrag;
      }
      if (assist >= 3 && !this.hitPinThisShot) {
        drag = Math.min(0.9945, drag + 0.003);
      }
      const dPow = Math.pow(drag, stepFactor);
      t.vx *= dPow;
      t.vy *= dPow;

      // Update truck heading & wheel spin
      const speed = Math.hypot(t.vx, t.vy);
      if (speed > 8) {
        const targetAng = Math.atan2(t.vy, t.vx);
        const diff = wrapAngle(targetAng - t.angle);
        t.angle = wrapAngle(t.angle + diff * Math.min(1, 18 * dt));
        t.wheelPhase += speed * dt * 0.12;
      }

      // Resolve polygon wall collisions
      const wallHit = this._resolveCircleWall(t, mode.wallRest, true, assist);
      if (wallHit) {
        this.wallBouncesThisShot++;
        t.squash = Math.min(0.28, wallHit.impactSpeed / 1800);
        if (this.hooks.onWallHit) this.hooks.onWallHit(wallHit.x, wallHit.y, wallHit.impactSpeed, this.tireMode === 'bouncy');
      }

      // Resolve solid obstacles (mountains & gates)
      for (const obs of this.course.obstacles) {
        if (obs.type === 'mountain') {
          const dx = t.x - obs.x, dy = t.y - obs.y;
          const dist = Math.hypot(dx, dy);
          const minD = t.r + obs.r;
          if (dist < minD) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            t.x = obs.x + nx * minD;
            t.y = obs.y + ny * minD;
            const vn = t.vx * nx + t.vy * ny;
            if (vn < 0) {
              const imp = -(1 + mode.mtnRest) * vn;
              t.vx += imp * nx;
              t.vy += imp * ny;
              const spdAfter = Math.hypot(t.vx, t.vy);
              if (spdAfter > 1050) {
                t.vx = (t.vx / spdAfter) * 1050;
                t.vy = (t.vy / spdAfter) * 1050;
              }
              t.squash = 0.22;
              if (this.hooks.onMountainHit) this.hooks.onMountainHit(obs.x + nx * obs.r, obs.y + ny * obs.r, Math.abs(vn));
            }
          }
        } else if (obs.type === 'gate') {
          const seg = getGateSegment(obs, this.time);
          const cp = closestPointOnSeg(t.x, t.y, seg.ax, seg.ay, seg.bx, seg.by);
          const dx = t.x - cp.x, dy = t.y - cp.y;
          const dist = Math.hypot(dx, dy);
          const minD = t.r + 7;
          if (dist < minD) {
            const nx = dist > 0.001 ? dx / dist : Math.cos(obs.ang);
            const ny = dist > 0.001 ? dy / dist : Math.sin(obs.ang);
            t.x = cp.x + nx * minD;
            t.y = cp.y + ny * minD;
            const vn = t.vx * nx + t.vy * ny;
            if (vn < 0) {
              const imp = -(1 + Math.max(0.85, mode.wallRest)) * vn;
              t.vx += imp * nx;
              t.vy += imp * ny;
              t.squash = 0.18;
              if (this.hooks.onWallHit) this.hooks.onWallHit(cp.x, cp.y, Math.abs(vn), true);
            }
          }
        }
      }

      // Resolve Monster Truck vs Standing Bowling Pins
      const pinHitMult = assist === 0 ? 1.0 : assist === 1 ? 1.13 : assist === 2 ? 1.26 : assist === 3 ? 1.42 : 1.62;
      const curSpd = Math.hypot(t.vx, t.vy);
      if (curSpd > 16) {
        for (const pin of this.pins) {
          if (pin.state !== 'standing') continue;
          const dx = pin.x - t.x, dy = pin.y - t.y;
          const dist = Math.hypot(dx, dy);
          const hitDist = (t.r + pin.r) * pinHitMult;
          if (dist < hitDist) {
            const nx = dist > 0.001 ? dx / dist : Math.cos(t.angle);
            const ny = dist > 0.001 ? dy / dist : Math.sin(t.angle);
            const knockForce = Math.max(240, curSpd * 0.92) * mode.pinKnock * (1 + assist * 0.12);
            const pvx = nx * knockForce + t.vx * 0.35;
            const pvy = ny * knockForce + t.vy * 0.35;
            this._knockPin(pin, pvx, pvy, curSpd);
            this.hitPinThisShot = true;

            // Gentle truck momentum transfer (heavy tires smash right through!)
            t.vx *= mode.pinSlowdown;
            t.vy *= mode.pinSlowdown;
            t.squash = 0.16;

            // On heavy tires or shot 7+, shockwave topples closely clustered neighbor pins!
            if (this.tireMode === 'heavy' || assist >= 3) {
              const waveR = assist >= 4 ? 54 : (this.tireMode === 'heavy' ? 40 : 38);
              for (const nb of this.pins) {
                if (nb === pin || nb.state !== 'standing') continue;
                const ndx = nb.x - pin.x, ndy = nb.y - pin.y;
                const nd = Math.hypot(ndx, ndy);
                if (nd < waveR) {
                  const nnx = nd > 0.01 ? ndx / nd : nx;
                  const nny = nd > 0.01 ? ndy / nd : ny;
                  this._knockPin(nb, nnx * 290, nny * 290, curSpd * 0.75);
                }
              }
            }
          }
        }
      }

      // Check shot completion
      const endSpd = Math.hypot(t.vx, t.vy);
      if (endSpd < STOP_SPEED) {
        this.stopTimer += dt;
        t.vx *= 0.88;
        t.vy *= 0.88;
      } else {
        this.stopTimer = 0;
      }

      const timedOut = this.shotElapsed >= MAX_SHOT_TIME;
      if ((this.stopTimer >= STOP_HOLD && !anyTumbling) || timedOut) {
        t.vx = 0;
        t.vy = 0;
        this.shotActive = false;
        // Settle any remaining tumbling pins on timeout
        if (timedOut) {
          for (const pin of this.pins) {
            if (pin.state === 'tumbling') {
              pin.state = 'down';
              pin.vx = pin.vy = pin.vz = pin.z = 0;
            }
          }
        }
        if (this.hooks.onShotEnd) {
          this.hooks.onShotEnd({
            shotNumber: this.shotNumber,
            cleared: this.isCleared(),
            remaining: this.getStandingPins().length,
            combo: this.comboCount,
            wallBounces: this.wallBouncesThisShot
          });
        }
      }
    }

    _knockPin(pin, vx, vy, impactSpeed) {
      if (pin.state !== 'standing') return;
      pin.state = 'tumbling';
      pin.tumbleTime = 0;
      pin.vx = vx;
      pin.vy = vy;
      pin.z = 2;
      pin.vz = 150 + Math.min(160, impactSpeed * 0.25);
      pin.vrot = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 9);
      this.comboCount++;
      if (this.hooks.onPinHit) {
        this.hooks.onPinHit(pin, this.comboCount, impactSpeed);
      }
    }

    _resolveCircleWall(body, restitution, isTruck, assist = 0) {
      const wall = this.course.wall;
      let hit = null;

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0, n = wall.length; i < n; i++) {
          const a = wall[i], b = wall[(i + 1) % n];
          const cp = closestPointOnSeg(body.x, body.y, a[0], a[1], b[0], b[1]);
          const dx = body.x - cp.x, dy = body.y - cp.y;
          const dist = Math.hypot(dx, dy);
          if (dist < body.r) {
            let nx, ny;
            if (dist > 0.0001) {
              nx = dx / dist;
              ny = dy / dist;
            } else {
              // Edge normal pointing inward
              const ex = b[0] - a[0], ey = b[1] - a[1];
              const el = Math.hypot(ex, ey) || 1;
              nx = -ey / el;
              ny = ex / el;
              if (!pointInPoly(cp.x + nx * 2, cp.y + ny * 2, wall)) {
                nx = -nx;
                ny = -ny;
              }
            }
            const pen = body.r - dist;
            body.x += nx * pen;
            body.y += ny * pen;

            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              const imp = -(1 + restitution) * vn;
              body.vx += imp * nx;
              body.vy += imp * ny;
              if (!hit || Math.abs(vn) > hit.impactSpeed) {
                hit = { x: cp.x, y: cp.y, nx, ny, impactSpeed: Math.abs(vn) };
              }
            }
          }
        }
      }

      // Safety clamp: ensure body NEVER escapes outside country polygon
      if (!pointInPoly(body.x, body.y, wall)) {
        let bestD2 = Infinity, bestCp = null, bestEdge = null;
        for (let i = 0, n = wall.length; i < n; i++) {
          const a = wall[i], b = wall[(i + 1) % n];
          const cp = closestPointOnSeg(body.x, body.y, a[0], a[1], b[0], b[1]);
          const d2 = (body.x - cp.x) ** 2 + (body.y - cp.y) ** 2;
          if (d2 < bestD2) { bestD2 = d2; bestCp = cp; bestEdge = [a, b]; }
        }
        if (bestCp && bestEdge) {
          const [a, b] = bestEdge;
          const ex = b[0] - a[0], ey = b[1] - a[1];
          const el = Math.hypot(ex, ey) || 1;
          let nx = -ey / el, ny = ex / el;
          if (!pointInPoly(bestCp.x + nx * 4, bestCp.y + ny * 4, wall)) {
            nx = -nx; ny = -ny;
          }
          body.x = bestCp.x + nx * (body.r + 1.5);
          body.y = bestCp.y + ny * (body.r + 1.5);
          const vn = body.vx * nx + body.vy * ny;
          if (vn < 0) {
            body.vx -= (1 + restitution) * vn * nx;
            body.vy -= (1 + restitution) * vn * ny;
          }
        }
      }

      // Invisible Mario-Kart "Hero Bank Bounce" (ONLY for truck on shot 6+, assist >= 2!)
      if (hit && isTruck && assist >= 2 && !this.isCleared()) {
        const tgt = this._getAssistTarget(body.x, body.y);
        if (tgt) {
          let spd = Math.hypot(body.vx, body.vy);
          const curAng = Math.atan2(body.vy, body.vx);
          const toTgt = Math.atan2(tgt.y - body.y, tgt.x - body.x);
          const diff = wrapAngle(toTgt - curAng);
          const maxBias = assist === 2 ? 0.25 : assist === 3 ? 0.52 : 1.05;
          const nextAng = wrapAngle(curAng + Math.sign(diff) * Math.min(Math.abs(diff) * 0.78, maxBias));
          // Make sure redirected vector points inward (away from wall)
          if (Math.cos(nextAng) * hit.nx + Math.sin(nextAng) * hit.ny > 0.12) {
            if (assist >= 3) spd = Math.max(spd, assist === 3 ? 250 : 350);
            body.vx = Math.cos(nextAng) * spd;
            body.vy = Math.sin(nextAng) * spd;
          }
        }
      }

      return hit;
    }

    // Crisp trajectory preview showing initial shot path + 1 clean bank bounce!
    computeTrajectoryPreview(dirAngle, power01) {
      const p = Math.max(0.08, Math.min(1, power01));
      const pts = [[this.truck.x, this.truck.y]];
      let x = this.truck.x, y = this.truck.y;
      let vx = Math.cos(dirAngle), vy = Math.sin(dirAngle);
      let remaining = 150 + p * 280;
      let bounced = false;
      const stepSize = 5;
      const wall = this.course.wall;

      while (remaining > 0) {
        const nx = x + vx * stepSize;
        const ny = y + vy * stepSize;
        let hitNormal = null;

        // Check wall hit
        for (let i = 0, n = wall.length; i < n; i++) {
          const a = wall[i], b = wall[(i + 1) % n];
          const cp = closestPointOnSeg(nx, ny, a[0], a[1], b[0], b[1]);
          const dx = nx - cp.x, dy = ny - cp.y;
          const d = Math.hypot(dx, dy);
          if (d < TRUCK_RADIUS) {
            hitNormal = d > 0.001 ? [dx / d, dy / d] : [-(b[1] - a[1]), b[0] - a[0]];
            const hl = Math.hypot(hitNormal[0], hitNormal[1]) || 1;
            hitNormal = [hitNormal[0] / hl, hitNormal[1] / hl];
            break;
          }
        }

        // Check mountain hit
        if (!hitNormal) {
          for (const obs of this.course.obstacles) {
            if (obs.type !== 'mountain') continue;
            const dx = nx - obs.x, dy = ny - obs.y;
            const d = Math.hypot(dx, dy);
            if (d < TRUCK_RADIUS + obs.r) {
              hitNormal = d > 0.001 ? [dx / d, dy / d] : [1, 0];
              break;
            }
          }
        }

        if (hitNormal) {
          pts.push([x, y]);
          if (bounced) break;
          bounced = true;
          const dot = vx * hitNormal[0] + vy * hitNormal[1];
          vx -= 2 * dot * hitNormal[0];
          vy -= 2 * dot * hitNormal[1];
          const vl = Math.hypot(vx, vy) || 1;
          vx /= vl;
          vy /= vl;
          remaining = Math.min(remaining, this.tireMode === 'bouncy' ? 210 : 145);
          x += hitNormal[0] * 2;
          y += hitNormal[1] * 2;
        } else {
          x = nx;
          y = ny;
          remaining -= stepSize;
          if (pts.length === 1 || Math.hypot(x - pts[pts.length - 1][0], y - pts[pts.length - 1][1]) >= 14) {
            pts.push([x, y]);
          }
        }
      }
      return { pts, bounced };
    }
  }

  const exportsObj = {
    CourseSimulation,
    TIRE_MODES,
    TRUCK_RADIUS,
    PIN_RADIUS,
    getAssistLevel,
    getGateSegment,
    pointInPoly
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = exportsObj;
  if (typeof root !== 'undefined') root.GeoPhysics = exportsObj;
})(typeof globalThis !== 'undefined' ? globalThis : window);
