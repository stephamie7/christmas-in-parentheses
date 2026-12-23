import { drawGiftCube3D } from '../math3d.js';

export const DEFAULT_TREE_DATA = {
  year: '2026',
  footer: 'Merry Christmas',
  lines: [
    { segments: [{ text: 'oh', tone: 'normal' }] },
    { segments: [{ text: 'look', tone: 'normal' }] },
    { segments: [{ text: 'a ', tone: 'normal' }, { text: 'gift', tone: 'accent' }], giftIcon: true },
    { segments: [{ text: '< open >', tone: 'normal' }], action: 'toggle' },
    { segments: [{ text: '(つ˘▾˘)つ ', tone: 'normal' }, { text: '♡', tone: 'accent' }], action: 'heart' },
    { segments: [{ text: 'warm ', tone: 'normal' }, { text: 'socks,', tone: 'accent' }], action: 'chime' },
    { segments: [{ text: 'a cup of ', tone: 'normal' }, { text: 'cocoa', tone: 'gold' }], action: 'cocoa' },
    { segments: [{ text: '(“>﹏<“) ', tone: 'normal' }, { text: 'for', tone: 'accent' }, { text: ' you!', tone: 'normal' }], action: 'blush' },
    { segments: [{ text: 'and', tone: 'accent' }, { text: ' a hug from me', tone: 'normal' }], action: 'hug' },
  ],
};

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class TreeScene {
  constructor() {
    this.id = 'tree';
    this.index = 1;
    this.title = '括号圣诞树';
    this.shortTitle = '圣诞树';

    this.isOpen = true;
    this.openProgress = 1.0;
    this.prevOpenProgress = 1.0;
    this.autoBreathe = true;
    this.autoCycle = false;
    this.cycleTimer = 0;

    this.time = 0;
    this.starPulse = 0;
    this.emitAccum = 0;
    this.steamParticles = [];
    this.kaomojiBounce = 0;
    this.blushPulse = 0;
    this.giftPop = 0;
    this.data = structuredClone(DEFAULT_TREE_DATA);
  }

  setCustomData(partial) {
    if (partial.year !== undefined) this.data.year = partial.year || '2026';
    if (partial.footer !== undefined) this.data.footer = partial.footer || 'Merry Christmas';
    if (Array.isArray(partial.linesText) && partial.linesText.length > 0) {
      this.data.lines = partial.linesText.map((raw, idx) => {
        const defaultTemplate = DEFAULT_TREE_DATA.lines[idx];
        if (defaultTemplate && raw.trim() === defaultTemplate.segments.map((s) => s.text).join('').trim()) {
          return structuredClone(defaultTemplate);
        }
        return {
          segments: [{ text: raw.trim() || '✦', tone: idx % 3 === 2 ? 'accent' : 'normal' }],
          action: defaultTemplate?.action || 'chime',
          giftIcon: defaultTemplate?.giftIcon || false,
        };
      });
    }
  }

  resetDefaultData() {
    this.data = structuredClone(DEFAULT_TREE_DATA);
  }

  _computeMetrics(frame) {
    const { cx, top, width, height } = frame;
    const minDim = Math.min(width, height);
    const fontSize = Math.max(12, Math.min(18, Math.round(minDim * 0.032)));
    const rowSpacing = Math.max(22, Math.min(34, Math.round(height * 0.052)));
    const totalTreeHeight = rowSpacing * (this.data.lines.length + 2.4);
    const startY = top + Math.max(24, (height - totalTreeHeight) * 0.46);
    const yearY = startY;
    const starY = yearY + rowSpacing * 1.15;
    const firstRowY = starY + rowSpacing * 1.18;
    const trunkY = firstRowY + this.data.lines.length * rowSpacing - rowSpacing * 0.12;
    const footerY = trunkY + rowSpacing * 1.18;
    return {
      cx,
      fontSize,
      rowSpacing,
      yearY,
      starY,
      firstRowY,
      trunkY,
      footerY,
      treeTopY: firstRowY - 12,
      treeBottomY: trunkY + 12,
    };
  }

  toggleOpen(world, audio) {
    this.isOpen = !this.isOpen;
    if (audio) {
      this.isOpen ? audio.playOpen() : audio.playClose();
    }
    if (world && this.lastMetrics) {
      world.emitStarParticles(this.lastMetrics.cx, this.lastMetrics.starY, 10, 90, 150, 'gold');
    }
  }

  onPrimaryAction(world, audio) {
    this.toggleOpen(world, audio);
  }

  update(dt, frame, world) {
    this.time += dt;
    const metrics = this._computeMetrics(frame);
    this.lastMetrics = metrics;

    if (this.autoCycle) {
      this.cycleTimer += dt;
      if (this.cycleTimer > 6.5) {
        this.cycleTimer = 0;
        this.isOpen = !this.isOpen;
      }
    }

    const target = this.isOpen ? 1.0 : 0.0;
    const speed = this.isOpen ? 2.6 : 2.8;
    const diff = target - this.openProgress;
    this.prevOpenProgress = this.openProgress;
    this.openProgress += diff * Math.min(1, dt * speed * 2.4);
    if (Math.abs(diff) < 0.002) this.openProgress = target;

    // Aerodynamic parenthesis push / pull coupling with snowfall!
    const deltaOpen = this.openProgress - this.prevOpenProgress;
    if (Math.abs(deltaOpen) > 0.0005 && world) {
      world.applyParenthesisImpulse(
        metrics.treeTopY,
        metrics.treeBottomY,
        metrics.cx,
        deltaOpen * 520,
        1.15
      );
    }

    // Subtle breathing aerodynamic wave when autoBreathe is on
    if (this.autoBreathe && this.openProgress > 0.9 && world) {
      const breathSlope = Math.cos(this.time * 1.45) * 1.45;
      world.applyParenthesisImpulse(
        metrics.treeTopY,
        metrics.treeBottomY,
        metrics.cx,
        breathSlope * dt * 18,
        0.55
      );
    }

    // Star topper continuously emits golden particles & pushes snowflakes away
    if (world) {
      this.emitAccum += dt * (this.starPulse > 0 ? 18 : 5.5);
      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        world.emitStarParticles(metrics.cx, metrics.starY, 1, 24, 118, 'gold');
      }
      // Continuous soft repulsion aura around the glowing star
      world.applyRadialBlast(metrics.cx, metrics.starY, 92, 46 * dt);
    }

    if (this.starPulse > 0) this.starPulse = Math.max(0, this.starPulse - dt * 2.2);
    if (this.kaomojiBounce > 0) this.kaomojiBounce = Math.max(0, this.kaomojiBounce - dt * 2.8);
    if (this.blushPulse > 0) this.blushPulse = Math.max(0, this.blushPulse - dt * 2.2);
    if (this.giftPop > 0) this.giftPop = Math.max(0, this.giftPop - dt * 2.5);

    // Update rising cocoa ASCII steam
    const nextSteam = [];
    for (const s of this.steamParticles) {
      s.life += dt;
      if (s.life < s.maxLife) {
        s.y -= dt * 26;
        s.x += Math.sin(this.time * 5 + s.phase) * dt * 10;
        nextSteam.push(s);
      }
    }
    this.steamParticles = nextSteam;
  }

  _drawStarTopper(ctx, x, y, radius, theme) {
    ctx.save();
    const glowR = radius * (2.6 + this.starPulse * 1.4);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    grad.addColorStop(0, theme.goldGlow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 6-point crisp typographic asterisk star `*`
    ctx.translate(x, y);
    ctx.rotate(Math.sin(this.time * 0.8) * 0.06);
    ctx.strokeStyle = theme.goldColor;
    ctx.lineWidth = Math.max(1.8, radius * 0.19);
    ctx.lineCap = 'round';
    ctx.shadowColor = theme.goldGlow;
    ctx.shadowBlur = 10;

    const r = radius * (1 + Math.sin(this.time * 3.1) * 0.07 + this.starPulse * 0.25);
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * -r, Math.sin(angle) * -r);
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawMiniGiftIcon(ctx, x, y, size, theme, scaleBoost = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleBoost, scaleBoost);
    const w = size;
    const h = size * 0.88;
    // Box body
    ctx.fillStyle = theme.accentColor;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    // Lid slightly wider
    ctx.fillRect(-w / 2 - 1.5, -h / 2 - 2, w + 3, 4);
    // Gold ribbon cross
    ctx.fillStyle = theme.goldColor;
    ctx.fillRect(-1.5, -h / 2 - 2, 3, h + 2);
    ctx.fillRect(-w / 2, -1.2, w, 2.4);
    // Tiny bow ears
    ctx.strokeStyle = theme.goldColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-3, -h / 2 - 4, 3, 2, -0.4, 0, Math.PI * 2);
    ctx.ellipse(3, -h / 2 - 4, 3, 2, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  render(ctx, frame, theme, hitboxes) {
    const metrics = this._computeMetrics(frame);
    this.lastMetrics = metrics;
    const { cx, fontSize, rowSpacing, yearY, starY, firstRowY, trunkY, footerY } = metrics;

    ctx.save();
    ctx.textBaseline = 'middle';

    // Top year header (`2026`)
    ctx.font = `500 ${Math.round(fontSize * 0.92)}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.goldColor;
    ctx.globalAlpha = 0.92;
    ctx.fillText(this.data.year, cx, yearY);

    // Star topper
    const starR = Math.max(9, fontSize * 0.72);
    this._drawStarTopper(ctx, cx, starY, starR, theme);
    hitboxes.push({
      id: 'tree-star',
      x: cx - 24,
      y: starY - 24,
      w: 48,
      h: 48,
      cursor: 'pointer',
    });

    // Render each tree tier (either as rotating 3D gift cube OR expanded parentheses line)
    const lines = this.data.lines;
    const lineFont = `500 ${fontSize}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
    ctx.font = lineFont;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const rowY = firstRowY + i * rowSpacing;

      // Staggered progress from top to bottom
      const staggerStart = (i / lines.length) * 0.28;
      const localRaw = Math.max(0, Math.min(1, (this.openProgress - staggerStart) / 0.72));
      const openT = easeInOutCubic(localRaw);
      const breath = this.autoBreathe ? Math.sin(this.time * 1.45 - i * 0.38) * 3.5 * openT : 0;

      // Measure text content width
      let contentWidth = 0;
      for (const seg of line.segments) {
        contentWidth += ctx.measureText(seg.text).width;
      }

      // Draw 3D rotating gift cube state when closed or partially closed
      if (openT < 0.78) {
        const cubeAlpha = 1 - Math.max(0, (openT - 0.12) / 0.66);
        // Group consecutive rows or draw pyramid of 4 distinct stacked gift cubes
        const cubeHalfW = Math.max(18, (contentWidth * 0.42 + 12) * (1 - openT * 0.25));
        const cubeHalfH = Math.max(9, rowSpacing * 0.36);
        const cubeHalfD = Math.max(14, cubeHalfW * 0.72);
        const rx = 0.36 + Math.sin(this.time * 0.9 + i * 0.6) * 0.08 + (frame.tiltY || 0) * 0.35;
        const ry = this.time * (0.55 + (i % 2 === 0 ? 0.18 : -0.14)) + i * 0.65 + (frame.tiltX || 0) * 0.45;

        ctx.save();
        ctx.globalAlpha = cubeAlpha;
        drawGiftCube3D(ctx, {
          cx,
          cy: rowY,
          halfW: cubeHalfW,
          halfH: cubeHalfH,
          halfD: cubeHalfD,
          rx,
          ry,
          cubeColor: theme.cubeColor,
          cubeBackColor: theme.cubeBackColor,
          ribbonColor: theme.ribbonColor,
          ribbonGlow: theme.ribbonGlow,
          showBow: i === 0 || i === 2 || i === 4 || i === 7,
          lineWidth: 1.25,
        });
        ctx.restore();
      }

      // Draw expanded parentheses text state
      if (openT > 0.08) {
        const textAlpha = Math.min(1, (openT - 0.08) / 0.55);
        const pad = 11 + breath;
        const expandedSpan = (contentWidth + pad * 2) * easeOutBack(Math.min(1, openT));
        const leftParenX = cx - expandedSpan * 0.5;
        const rightParenX = cx + expandedSpan * 0.5;

        let bounceY = 0;
        if (line.action === 'heart' && this.kaomojiBounce > 0) {
          bounceY = -Math.sin(this.kaomojiBounce * Math.PI) * 5;
        }

        ctx.save();
        ctx.globalAlpha = textAlpha;
        ctx.font = lineFont;

        // Parentheses `( ... )`
        ctx.textAlign = 'center';
        ctx.fillStyle = theme.bracketColor;
        ctx.fillText('(', leftParenX, rowY + bounceY);
        ctx.fillText(')', rightParenX, rowY + bounceY);

        // Inner segments (clipped gracefully as brackets expand)
        if (openT > 0.35) {
          const innerAlpha = Math.min(1, (openT - 0.35) / 0.45);
          ctx.globalAlpha = textAlpha * innerAlpha;
          let cursorX = cx - contentWidth * 0.5;
          ctx.textAlign = 'left';

          for (const seg of line.segments) {
            if (seg.tone === 'accent') ctx.fillStyle = theme.accentColor;
            else if (seg.tone === 'gold') ctx.fillStyle = theme.goldColor;
            else ctx.fillStyle = theme.textColor;

            if (line.action === 'blush' && this.blushPulse > 0 && seg.tone === 'accent') {
              ctx.shadowColor = theme.accentGlow;
              ctx.shadowBlur = 10 * this.blushPulse;
            } else {
              ctx.shadowBlur = 0;
            }

            ctx.fillText(seg.text, cursorX, rowY + bounceY);
            cursorX += ctx.measureText(seg.text).width;
          }
        }

        // Miniature floating gift box icon outside line 3 `( a gift ) 🎁`
        if (line.giftIcon && openT > 0.55) {
          const iconAlpha = Math.min(1, (openT - 0.55) / 0.4);
          ctx.globalAlpha = iconAlpha;
          const iconX = rightParenX + 26;
          const iconScale = 1 + Math.sin(this.giftPop * Math.PI) * 0.45;
          this._drawMiniGiftIcon(ctx, iconX, rowY, Math.max(12, fontSize * 0.85), theme, iconScale);
        }

        ctx.restore();
      }

      // Register hitbox for every row (clicking `< open >` toggles, others trigger micro-delights!)
      const boxW = Math.max(90, contentWidth + 46);
      hitboxes.push({
        id: `tree-row-${i}`,
        rowIndex: i,
        action: line.action || 'chime',
        x: cx - boxW * 0.5,
        y: rowY - rowSpacing * 0.45,
        w: boxW,
        h: rowSpacing * 0.9,
        cursor: 'pointer',
      });
    }

    // ASCII Steam from cocoa line
    for (const s of this.steamParticles) {
      const a = (1 - s.life / s.maxLife) * 0.72;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = theme.goldColor;
      ctx.font = `500 ${Math.round(fontSize * 0.82)}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(s.glyph, s.x, s.y);
      ctx.restore();
    }

    // Trunk `|||`
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.55 * this.openProgress;
    ctx.fillStyle = theme.mutedText;
    ctx.font = lineFont;
    ctx.textAlign = 'center';
    ctx.fillText('|||', cx, trunkY);
    ctx.restore();

    // Footer `Merry Christmas`
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = theme.goldColor;
    ctx.font = `500 ${Math.round(fontSize * 0.98)}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(this.data.footer, cx, footerY);
    ctx.restore();

    // Subtle interactive hint caption at very bottom of card if in closed gift mode
    if (this.openProgress < 0.25) {
      ctx.save();
      ctx.globalAlpha = (1 - this.openProgress * 4) * 0.65;
      ctx.fillStyle = theme.mutedText;
      ctx.font = `400 ${Math.max(10, Math.round(fontSize * 0.72))}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('( click gifts or press Space to unwrap )', cx, footerY + rowSpacing * 0.85);
      ctx.restore();
    }

    ctx.restore();
  }

  onPointerDown(x, y, hitboxes, world, audio) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'tree-star') {
          this.starPulse = 1.0;
          world.emitStarParticles(x, y, 24, 175, 165, 'gold');
          if (audio) audio.playSparkle(2);
          return true;
        }
        if (h.id.startsWith('tree-row-')) {
          if (!this.isOpen || h.action === 'toggle') {
            this.toggleOpen(world, audio);
            return true;
          }
          if (h.action === 'cocoa') {
            for (let k = 0; k < 5; k++) {
              this.steamParticles.push({
                x: x + (Math.random() - 0.5) * 28,
                y: y - 4,
                life: 0,
                maxLife: 1.4 + Math.random() * 0.7,
                phase: Math.random() * Math.PI * 2,
                glyph: Math.random() > 0.5 ? '~' : '(',
              });
            }
            if (audio) audio.playNote(523.25, 'sine', 0.28, 0.08);
          } else if (h.action === 'heart' || h.action === 'hug') {
            this.kaomojiBounce = 1.0;
            world.emitStarParticles(x, y, 12, 85, 110, 'accent');
            if (audio) audio.playChord([523.25, 659.25, 783.99]);
          } else if (h.action === 'blush') {
            this.blushPulse = 1.0;
            world.emitStarParticles(x, y, 10, 75, 100, 'accent');
            if (audio) audio.playSparkle(1);
          } else {
            this.giftPop = 1.0;
            world.emitStarParticles(x, y, 14, 95, 120, 'gold');
            if (audio) audio.playSparkle(0);
          }
          return true;
        }
      }
    }
    return false;
  }
}
