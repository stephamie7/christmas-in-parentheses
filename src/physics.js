/**
 * Real-time 2D winter physics engine:
 * - Multi-depth snowfall with flutter & air drag
 * - Radial star/particle bursts that blow nearby snowflakes outward
 * - Parenthesis opening/closing aerodynamic push & pull
 * - Vortex swirl force (for rotating wreath)
 * - Horizontal red ribbon dividers with elastic string plucking & snow accumulation piles
 */

export class SnowWorld {
  constructor(width = 600, height = 750, options = {}) {
    this.width = width;
    this.height = height;
    this.targetFlakeCount = options.flakeCount ?? 155;
    this.binSize = options.binSize ?? 6;
    this.flakes = [];
    this.sparks = [];
    this.ribbons = [];
    this.snowIntensity = 1.0; // 0 = paused/still, 1 = normal, 2.2 = cozy blizzard
    this.elapsed = 0;
    this.tiltWindX = 0; // mobile gyroscope horizontal wind (-1..1)
    this.tiltWindY = 0; // mobile gyroscope vertical boost (-1..1)

    this.pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    this._seedFlakes();
  }

  resize(width, height) {
    if (width <= 0 || height <= 0) return;
    const scaleX = width / (this.width || width);
    const scaleY = height / (this.height || height);
    this.width = width;
    this.height = height;

    for (const f of this.flakes) {
      f.x *= scaleX;
      f.y *= scaleY;
    }
    for (const s of this.sparks) {
      s.x *= scaleX;
      s.y *= scaleY;
    }
  }

  setRibbons(ribbonSpecs) {
    // Preserve accumulated snow roughly when resizing/rebuilding ribbons of matching IDs
    const oldById = new Map(this.ribbons.map((r) => [r.id, r]));
    this.ribbons = ribbonSpecs.map((spec) => {
      const span = Math.max(10, spec.xEnd - spec.xStart);
      const binCount = Math.max(4, Math.ceil(span / this.binSize));
      const prev = oldById.get(spec.id);
      const bins = new Float32Array(binCount);
      if (prev && prev.bins.length > 0) {
        for (let i = 0; i < binCount; i++) {
          const oldIdx = Math.min(prev.bins.length - 1, Math.floor((i / binCount) * prev.bins.length));
          bins[i] = prev.bins[oldIdx];
        }
      }
      return {
        id: spec.id,
        y: spec.y,
        xStart: spec.xStart,
        xEnd: spec.xEnd,
        bins,
        maxPile: spec.maxPile ?? 11,
        waveAmp: prev ? prev.waveAmp : 0,
        wavePhase: prev ? prev.wavePhase : 0,
        waveVel: prev ? prev.waveVel : 0,
      };
    });
  }

  _createFlake(randomY = false) {
    const depth = Math.random(); // 0 = far background, 1 = foreground
    const radius = 1.0 + depth * 2.4;
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : -10 - Math.random() * 40,
      vx: (Math.random() - 0.5) * 10,
      vy: 16 + depth * 26 + Math.random() * 10,
      baseVy: 16 + depth * 26 + Math.random() * 8,
      radius,
      depth,
      alpha: 0.25 + depth * 0.65,
      phase: Math.random() * Math.PI * 2,
      swayFreq: 0.9 + Math.random() * 1.4,
      swayAmp: 8 + depth * 14,
      isCrystal: depth > 0.72 && Math.random() > 0.55,
      cooldown: 0,
    };
  }

  _seedFlakes() {
    this.flakes = [];
    for (let i = 0; i < this.targetFlakeCount; i++) {
      this.flakes.push(this._createFlake(true));
    }
  }

  setTilt(tx, ty) {
    this.tiltWindX = Math.max(-1, Math.min(1, tx || 0));
    this.tiltWindY = Math.max(-1, Math.min(1, ty || 0));
  }

  setPointer(x, y, active = true) {
    if (this.pointer.active && active) {
      const dx = x - this.pointer.x;
      const dy = y - this.pointer.y;
      this.pointer.vx = Math.max(-600, Math.min(600, dx * 20));
      this.pointer.vy = Math.max(-600, Math.min(600, dy * 20));

      // Pluck horizontal ribbons if pointer sweeps quickly across them
      const speed = Math.hypot(dx, dy);
      if (speed > 4) {
        for (let i = 0; i < this.ribbons.length; i++) {
          const r = this.ribbons[i];
          if (x >= r.xStart && x <= r.xEnd) {
            const prevY = this.pointer.y;
            if ((prevY <= r.y && y >= r.y) || (prevY >= r.y && y <= r.y)) {
              this.shakeRibbon(i, Math.min(8, speed * 0.32), x);
            }
          }
        }
      }
    } else {
      this.pointer.vx = 0;
      this.pointer.vy = 0;
    }
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
  }

  /**
   * Emits golden/festive sparkle particles AND blows nearby snowflakes outward.
   */
  emitStarParticles(cx, cy, count = 2, blastStrength = 65, radius = 120, colorKind = 'gold') {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 58;
      this.sparks.push({
        x: cx + (Math.random() - 0.5) * 6,
        y: cy + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.9,
        size: 1.2 + Math.random() * 2.1,
        kind: colorKind,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
    if (blastStrength > 0) {
      this.applyRadialBlast(cx, cy, radius, blastStrength);
    }
  }

  /**
   * Applies radial repulsion (e.g., star topper blowing snow away or click burst).
   */
  applyRadialBlast(cx, cy, radius, strength) {
    const rSq = radius * radius;
    for (const f of this.flakes) {
      const dx = f.x - cx;
      const dy = f.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < rSq && dSq > 0.25) {
        const d = Math.sqrt(dSq);
        const falloff = 1 - d / radius;
        const force = strength * falloff * (0.45 + 0.55 * f.depth);
        f.vx += (dx / d) * force;
        f.vy += (dy / d) * force * 0.75;
      }
    }
  }

  /**
   * Applies horizontal aerodynamic force when parentheses expand (deltaWidth > 0 pushes snow outward)
   * or retract (deltaWidth < 0 gently pulls nearby snow inward).
   */
  applyParenthesisImpulse(yMin, yMax, centerX, deltaWidth, strength = 1.0) {
    if (Math.abs(deltaWidth) < 0.001) return;
    const isOpening = deltaWidth > 0;
    const effectiveStrength = deltaWidth * strength * (isOpening ? 1.0 : 0.62);
    const maxReach = Math.max(140, this.width * 0.42);

    for (const f of this.flakes) {
      if (f.y < yMin - 24 || f.y > yMax + 24) continue;
      const dx = f.x - centerX;
      const absDx = Math.abs(dx);
      if (absDx > maxReach) continue;

      const horizFalloff = 1 - absDx / maxReach;
      const dir = dx === 0 ? (Math.random() > 0.5 ? 1 : -1) : Math.sign(dx);
      const impulse = dir * effectiveStrength * horizFalloff * (0.5 + 0.5 * f.depth);
      f.vx += impulse;
      if (isOpening) {
        f.vy -= Math.abs(impulse) * 0.14;
      }
    }
  }

  /**
   * Applies tangential vortex swirl around (cx, cy) — used by the rotating Christmas wreath.
   */
  applyVortexForce(cx, cy, radius, angularSpeed) {
    if (Math.abs(angularSpeed) < 0.05) return;
    const rSq = radius * radius;
    for (const f of this.flakes) {
      const dx = f.x - cx;
      const dy = f.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < rSq && dSq > 9) {
        const d = Math.sqrt(dSq);
        const falloff = Math.sin((d / radius) * Math.PI); // strongest around the ring
        const tx = -dy / d;
        const ty = dx / d;
        const push = angularSpeed * falloff * 18;
        f.vx += tx * push;
        f.vy += ty * push;
      }
    }
  }

  /**
   * Plucks an elastic horizontal ribbon and sheds piled snow back into falling flakes.
   */
  shakeRibbon(ribbonIndex, strength = 6, hitX = null) {
    const r = this.ribbons[ribbonIndex];
    if (!r) return;
    r.waveAmp = Math.min(10, r.waveAmp + strength);
    r.waveVel = 18;

    const span = r.xEnd - r.xStart;
    for (let i = 0; i < r.bins.length; i++) {
      const h = r.bins[i];
      if (h > 0.5) {
        const binX = r.xStart + ((i + 0.5) / r.bins.length) * span;
        const distFactor = hitX === null ? 1 : Math.max(0.2, 1 - Math.abs(binX - hitX) / (span * 0.6));
        const shed = h * (0.45 + 0.45 * distFactor);
        r.bins[i] = Math.max(0, h - shed);

        if (shed > 0.6 && this.flakes.length < this.targetFlakeCount * 1.9) {
          const clump = this._createFlake(false);
          clump.x = binX + (Math.random() - 0.5) * 4;
          clump.y = r.y - h * 0.4 + 2;
          clump.vx = (Math.random() - 0.5) * 45;
          clump.vy = 28 + Math.random() * 35;
          clump.radius = 1.6 + Math.random() * 1.6;
          clump.alpha = 0.85;
          clump.cooldown = 0.45; // avoid instantly sticking back onto same ribbon
          this.flakes.push(clump);
        }
      }
    }
  }

  shakeAllRibbons() {
    for (let i = 0; i < this.ribbons.length; i++) {
      this.shakeRibbon(i, 7.5);
    }
  }

  getTotalAccumulatedSnow() {
    let total = 0;
    for (const r of this.ribbons) {
      for (let i = 0; i < r.bins.length; i++) {
        total += r.bins[i];
      }
    }
    return total;
  }

  step(dt) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsed += safeDt;

    // Maintain target base flake count when extra shaken flakes drift away
    const targetCount = Math.round(this.targetFlakeCount * Math.max(0.15, this.snowIntensity));
    while (this.flakes.length < targetCount) {
      this.flakes.push(this._createFlake(false));
    }

    // Update ribbons (elastic oscillation + soft smoothing diffusion of snow drifts)
    for (const r of this.ribbons) {
      if (r.waveAmp > 0.02) {
        r.wavePhase += safeDt * r.waveVel;
        r.waveAmp *= Math.exp(-3.6 * safeDt);
      } else {
        r.waveAmp = 0;
      }

      // Smooth adjacent bins slightly so snow piles look like soft pillows
      const bins = r.bins;
      for (let i = 1; i < bins.length - 1; i++) {
        const avg = (bins[i - 1] + bins[i] * 2 + bins[i + 1]) * 0.25;
        bins[i] += (avg - bins[i]) * Math.min(1, safeDt * 2.5);
      }
    }

    // Pointer wind wake
    const pActive = this.pointer.active;
    const px = this.pointer.x;
    const py = this.pointer.y;
    const pvx = this.pointer.vx;
    const pvy = this.pointer.vy;
    this.pointer.vx *= Math.exp(-8 * safeDt);
    this.pointer.vy *= Math.exp(-8 * safeDt);

    const nextFlakes = [];
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      if (f.cooldown > 0) f.cooldown -= safeDt;

      // Gentle sinusoidal horizontal flutter
      const flutter = Math.sin(this.elapsed * f.swayFreq + f.phase) * f.swayAmp;

      // Pointer wake interaction
      if (pActive) {
        const dx = f.x - px;
        const dy = f.y - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < 8100 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const influence = (1 - dist / 90) * (0.4 + f.depth * 0.6);
          f.vx += (pvx * 0.35 + (dx / dist) * 28) * influence * safeDt;
          f.vy += (pvy * 0.25 + (dy / dist) * 14) * influence * safeDt;
        }
      }

      // Drag toward natural fall velocity + mobile gyroscope wind
      const targetVx = flutter + this.tiltWindX * (22 + f.depth * 32);
      const targetVy = f.baseVy * (0.65 + 0.45 * this.snowIntensity + this.tiltWindY * 0.25);
      f.vx += (targetVx - f.vx) * Math.min(1, safeDt * 2.4);
      f.vy += (targetVy - f.vy) * Math.min(1, safeDt * 2.0);

      const prevY = f.y;
      f.x += f.vx * safeDt;
      f.y += f.vy * safeDt;

      // Wrap horizontally
      if (f.x < -12) f.x = this.width + 12;
      if (f.x > this.width + 12) f.x = -12;

      // Check collision & accumulation on horizontal ribbons
      let landed = false;
      if (f.cooldown <= 0 && f.vy > 4 && f.depth > 0.25) {
        for (const r of this.ribbons) {
          if (f.x >= r.xStart && f.x <= r.xEnd) {
            const span = r.xEnd - r.xStart;
            const binIdx = Math.min(
              r.bins.length - 1,
              Math.max(0, Math.floor(((f.x - r.xStart) / span) * r.bins.length))
            );
            const surfaceY = r.y - r.bins[binIdx];
            if (prevY <= surfaceY + 2 && f.y >= surfaceY) {
              // Realistic accumulation probability (~38% settle on ribbon, others drift past)
              if (r.bins[binIdx] < r.maxPile && Math.random() < 0.42) {
                const add = (0.55 + f.radius * 0.35);
                r.bins[binIdx] = Math.min(r.maxPile, r.bins[binIdx] + add);
                if (binIdx > 0) r.bins[binIdx - 1] = Math.min(r.maxPile, r.bins[binIdx - 1] + add * 0.35);
                if (binIdx < r.bins.length - 1) r.bins[binIdx + 1] = Math.min(r.maxPile, r.bins[binIdx + 1] + add * 0.35);
                landed = true;
                break;
              } else {
                f.cooldown = 0.2;
              }
            }
          }
        }
      }

      if (landed) {
        // Recycle if below target count
        if (nextFlakes.length < targetCount) {
          nextFlakes.push(this._createFlake(false));
        }
        continue;
      }

      if (f.y > this.height + 16) {
        if (nextFlakes.length < targetCount) {
          nextFlakes.push(this._createFlake(false));
        }
        continue;
      }

      nextFlakes.push(f);
    }
    this.flakes = nextFlakes;

    // Update sparkles
    const nextSparks = [];
    for (const s of this.sparks) {
      s.life += safeDt;
      if (s.life >= s.maxLife) continue;
      s.vx *= Math.exp(-1.9 * safeDt);
      s.vy = s.vy * Math.exp(-1.9 * safeDt) + 10 * safeDt;
      s.x += s.vx * safeDt;
      s.y += s.vy * safeDt;
      nextSparks.push(s);
    }
    this.sparks = nextSparks;
  }
}
