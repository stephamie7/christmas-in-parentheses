export class WreathScene {
  constructor() {
    this.id = 'wreath';
    this.index = 3;
    this.title = '旋转圣诞花环';
    this.shortTitle = '旋转花环';

    this.time = 0;
    this.angle = 0;
    this.spinVel = 0.48; // continuous gentle clockwise rotation
    this.baseSpin = 0.48;
    this.tiltX = 0;
    this.tiltY = 0;
    this.targetTiltX = 0;
    this.targetTiltY = 0;
    this.bellPulse = 0;

    this.isDragging = false;
    this.lastPointerAngle = 0;

    this.outerTokens = ['(', '✦', ')', '{', '*', '}', '(', '✧', ')', '[', '·', ']'];
    this.messageTokens = ['Merry', '·', 'Christmas', '·', '(つ˘▾˘)つ', '·', '♡', '·', '2026', '·', 'Warmth', '·'];
  }

  onPrimaryAction(world, audio) {
    // Give the wreath a joyful spin impulse + bell chime!
    this.spinVel = Math.min(7.5, this.spinVel + 3.4);
    this.bellPulse = 1.0;
    if (audio) audio.playChord([587.33, 739.99, 880.0, 1174.66]);
    if (world && this.lastCenter) {
      world.emitStarParticles(this.lastCenter.cx, this.lastCenter.cy, 20, 145, 160, 'gold');
    }
  }

  update(dt, frame, world) {
    this.time += dt;
    this.lastCenter = { cx: frame.cx, cy: frame.cy, r: Math.min(frame.width, frame.height) * 0.28 };

    // Inertia decay back toward continuous gentle spin
    this.spinVel += (this.baseSpin - this.spinVel) * Math.min(1, dt * 1.15);
    this.angle += this.spinVel * dt;

    const gx = world ? world.tiltWindY * 0.28 : 0;
    const gy = world ? world.tiltWindX * 0.28 : 0;
    this.tiltX += (this.targetTiltX + gx - this.tiltX) * Math.min(1, dt * 5);
    this.tiltY += (this.targetTiltY + gy - this.tiltY) * Math.min(1, dt * 5);

    if (this.bellPulse > 0) this.bellPulse = Math.max(0, this.bellPulse - dt * 2.0);

    // Apply swirling vortex wind field around the rotating wreath!
    if (world) {
      world.applyVortexForce(frame.cx, frame.cy, this.lastCenter.r * 1.6, this.spinVel * 0.85 * dt * 28);
    }
  }

  _projectRing(cx, cy, radius, theta, tiltX, tiltY) {
    const x0 = Math.cos(theta) * radius;
    const y0 = Math.sin(theta) * radius;
    const z0 = 0;

    // Tilt around X and Y
    const y1 = y0 * Math.cos(tiltX) - z0 * Math.sin(tiltX);
    const z1 = y0 * Math.sin(tiltX) + z0 * Math.cos(tiltX);
    const x2 = x0 * Math.cos(tiltY) + z1 * Math.sin(tiltY);
    const z2 = -x0 * Math.sin(tiltY) + z1 * Math.cos(tiltY);

    const scale = 520 / (520 + z2);
    return {
      x: cx + x2 * scale,
      y: cy + y1 * scale,
      z: z2,
      scale,
    };
  }

  render(ctx, frame, theme, hitboxes) {
    const { cx, cy, width, height } = frame;
    const minDim = Math.min(width, height);
    const baseR = minDim * 0.255;
    const fontSize = Math.max(11, Math.min(16, Math.round(minDim * 0.027)));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top year & bottom ribbon label
    ctx.fillStyle = theme.goldColor;
    ctx.font = `500 ${Math.round(fontSize * 0.9)}px "SF Mono", Menlo, monospace`;
    ctx.fillText('( 2026 )', cx, cy - baseR * 1.48);

    // Faint glowing torus rings
    ctx.save();
    ctx.strokeStyle = theme.bracketDim;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      baseR * 1.02 * Math.cos(this.tiltY),
      baseR * 1.02 * Math.cos(this.tiltX),
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();

    // Collect depth-sorted glyphs across 3 concentric counter-rotating rings
    const items = [];

    // Ring 1: Outer parentheses foliage ring (24 nodes)
    const count1 = 24;
    for (let i = 0; i < count1; i++) {
      const t = (i / count1) * Math.PI * 2 + this.angle;
      const pt = this._projectRing(cx, cy, baseR * 1.15, t, this.tiltX, this.tiltY);
      const glyph = this.outerTokens[i % this.outerTokens.length];
      items.push({
        ...pt,
        glyph,
        rotate: t + Math.PI * 0.5,
        color: glyph === '✦' || glyph === '✧' ? theme.goldColor : theme.bracketColor,
        size: fontSize * 1.05,
        alphaBase: 0.92,
      });
    }

    // Ring 2: Inner pine parentheses & holly berries (18 nodes, counter-rotating)
    const count2 = 18;
    for (let i = 0; i < count2; i++) {
      const t = (i / count2) * Math.PI * 2 - this.angle * 0.72;
      const pt = this._projectRing(cx, cy, baseR * 0.72, t, this.tiltX * 1.15, this.tiltY * 1.15);
      const isBerry = i % 3 === 0;
      const isBell = i % 6 === 3;
      items.push({
        ...pt,
        glyph: isBerry ? '●' : isBell ? '✧' : i % 2 === 0 ? '(' : ')',
        rotate: isBerry ? 0 : t,
        color: isBerry ? theme.accentColor : isBell ? theme.goldColor : theme.cubeColor,
        size: isBerry ? fontSize * 0.75 : fontSize * 0.98,
        alphaBase: 0.95,
      });
    }

    // Ring 3: Middle poetic words orbiting gently
    const count3 = this.messageTokens.length;
    for (let i = 0; i < count3; i++) {
      const t = (i / count3) * Math.PI * 2 + this.angle * 0.45;
      const pt = this._projectRing(cx, cy, baseR * 0.94, t, this.tiltX, this.tiltY);
      const tok = this.messageTokens[i];
      items.push({
        ...pt,
        glyph: tok,
        rotate: 0,
        color: tok === '♡' ? theme.accentColor : tok === '2026' ? theme.goldColor : theme.textColor,
        size: tok.length > 3 ? fontSize * 0.78 : fontSize * 0.92,
        alphaBase: 0.9,
      });
    }

    items.sort((a, b) => b.z - a.z);

    for (const item of items) {
      const depthAlpha = Math.max(0.32, Math.min(1, item.alphaBase - item.z * 0.002));
      ctx.save();
      ctx.globalAlpha = depthAlpha;
      ctx.translate(item.x, item.y);
      ctx.scale(item.scale, item.scale);
      if (item.rotate) ctx.rotate(item.rotate);
      ctx.fillStyle = item.color;
      ctx.font = `500 ${Math.round(item.size)}px "SF Mono", Menlo, monospace`;
      ctx.fillText(item.glyph, 0, 0);
      ctx.restore();
    }

    // Center interactive chime badge `( ✧ )`
    const pulseScale = 1 + Math.sin(this.bellPulse * Math.PI) * 0.25;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = theme.goldColor;
    ctx.font = `500 ${Math.round(fontSize * 0.95)}px "SF Mono", Menlo, monospace`;
    ctx.fillText('( ✧ )', 0, -4);
    ctx.fillStyle = theme.mutedText;
    ctx.font = `400 ${Math.round(fontSize * 0.65)}px "SF Mono", Menlo, monospace`;
    ctx.fillText('spin / drag', 0, 14);
    ctx.restore();

    // Bottom swaying Coral-Red Ribbon Bow
    const bowY = cy + baseR * 1.15;
    const sway = Math.sin(this.time * 2.1 + this.angle * 0.5) * 4;
    ctx.save();
    ctx.translate(cx, bowY);
    ctx.strokeStyle = theme.ribbonColor;
    ctx.fillStyle = theme.ribbonColor;
    ctx.shadowColor = theme.ribbonGlow;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.0;

    // Left & right ribbon ears
    ctx.beginPath();
    ctx.ellipse(-15, -2, 14, 7, -0.35 + sway * 0.02, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(15, -2, 14, 7, 0.35 + sway * 0.02, 0, Math.PI * 2);
    ctx.stroke();

    // Trailing ribbon tails
    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.quadraticCurveTo(-12, 18, -18 + sway, 30);
    ctx.moveTo(2, 2);
    ctx.quadraticCurveTo(12, 18, 18 + sway, 30);
    ctx.stroke();

    // Center bow knot
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hitboxes for clicking center or dragging the wreath
    hitboxes.push({
      id: 'wreath-center',
      x: cx - 36,
      y: cy - 30,
      w: 72,
      h: 60,
      cursor: 'pointer',
    });
    hitboxes.push({
      id: 'wreath-ring',
      x: cx - baseR * 1.35,
      y: cy - baseR * 1.35,
      w: baseR * 2.7,
      h: baseR * 2.7,
      cursor: 'grab',
    });

    ctx.restore();
  }

  onPointerMove(x, y, frame) {
    const dx = (x - frame.cx) / Math.max(120, frame.width * 0.5);
    const dy = (y - frame.cy) / Math.max(120, frame.height * 0.5);
    this.targetTiltY = Math.max(-0.42, Math.min(0.42, dx * 0.36));
    this.targetTiltX = Math.max(-0.42, Math.min(0.42, -dy * 0.36));

    if (this.isDragging) {
      const a = Math.atan2(y - frame.cy, x - frame.cx);
      let da = a - this.lastPointerAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      this.angle += da;
      this.spinVel = Math.max(-9, Math.min(9, da * 42));
      this.lastPointerAngle = a;
    }
  }

  tryStartDrag(x, y, hitboxes, frame) {
    for (const h of hitboxes) {
      if (h.id === 'wreath-center' && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return false; // center is a tap target, not ring drag
      }
      if (h.id === 'wreath-ring' && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.isDragging = true;
        this.lastPointerAngle = Math.atan2(y - frame.cy, x - frame.cx);
        return true;
      }
    }
    return false;
  }

  onPointerDown(x, y, hitboxes, world, audio, frame) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'wreath-center') {
          this.onPrimaryAction(world, audio);
          return true;
        }
        if (h.id === 'wreath-ring') {
          this.isDragging = true;
          this.lastPointerAngle = Math.atan2(y - frame.cy, x - frame.cx);
          return true;
        }
      }
    }
    return false;
  }

  onPointerUp() {
    this.isDragging = false;
  }
}
