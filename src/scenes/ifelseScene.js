export class IfElseScene {
  constructor() {
    this.id = 'ifelse';
    this.index = 4;
    this.title = '圣诞节的 If / Else';
    this.shortTitle = 'If / Else';

    this.state = {
      snowFalling: true,
      windowGlow: true,
      withYou: false,
    };

    this.time = 0;
    this.runAnim = 0; // 0..1 execution scanner sweep
    this.bracketPulse = 0;
    this.lastBranch = 'if';
  }

  getActiveBranch() {
    if (this.state.snowFalling && this.state.windowGlow) return 'if';
    if (this.state.withYou) return 'elseif';
    return 'else';
  }

  toggleFlag(key, world, audio, frame) {
    if (!(key in this.state)) return;
    this.state[key] = !this.state[key];
    this.bracketPulse = 1.0;
    this.runAnim = 1.0;

    if (world) {
      world.snowIntensity = this.state.snowFalling ? 1.35 : 0.22;
      if (frame) {
        world.applyParenthesisImpulse(frame.top + 80, frame.top + frame.height - 80, frame.cx, 160, 0.9);
        world.emitStarParticles(frame.cx, frame.cy, 12, 95, 130, this.state.withYou ? 'accent' : 'gold');
      }
    }
    if (audio) {
      const branch = this.getActiveBranch();
      if (branch === 'if') audio.playChord([523.25, 659.25, 783.99]);
      else if (branch === 'elseif') audio.playChord([587.33, 739.99, 880.0]);
      else audio.playClose();
    }
  }

  onPrimaryAction(world, audio, frame) {
    this.runAnim = 1.0;
    this.bracketPulse = 1.0;
    if (audio) audio.playSparkle(1);
    if (world && frame) {
      world.emitStarParticles(frame.cx, frame.cy, 18, 130, 150, 'gold');
    }
  }

  update(dt, frame, world) {
    this.time += dt;
    this.lastFrame = frame;

    if (this.runAnim > 0) {
      this.runAnim = Math.max(0, this.runAnim - dt * 1.1);
    }
    if (this.bracketPulse > 0) {
      this.bracketPulse = Math.max(0, this.bracketPulse - dt * 2.4);
    }

    // Keep SnowWorld intensity synced while in this scene
    if (world) {
      const targetIntensity = this.state.snowFalling ? 1.35 : 0.25;
      world.snowIntensity += (targetIntensity - world.snowIntensity) * Math.min(1, dt * 3);
    }
  }

  render(ctx, frame, theme, hitboxes) {
    const { cx, cy, width, height } = frame;
    const minDim = Math.min(width, height);
    const fontSize = Math.max(10.5, Math.min(14.5, Math.round(minDim * 0.024)));
    const rowH = Math.max(21, Math.min(28, Math.round(height * 0.044)));
    const activeBranch = this.getActiveBranch();

    // Optional warm golden window / fireplace glow when windowGlow is true
    if (this.state.windowGlow) {
      ctx.save();
      const r = minDim * 0.44;
      const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
      g.addColorStop(0, theme.warmWindowGlow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const codeLines = [
      { branch: 'if', tokens: [{ t: 'if', c: 'accent' }, { t: ' ( snow && windowGlow ) {', c: 'text' }] },
      { branch: 'if', tokens: [{ t: '  cocoa = ', c: 'muted' }, { t: '"hot (☕)"', c: 'gold' }, { t: ';', c: 'muted' }] },
      { branch: 'if', tokens: [{ t: '  socks.warm = ', c: 'muted' }, { t: 'true', c: 'accent' }, { t: ';', c: 'muted' }] },
      { branch: 'if', tokens: [{ t: '  play( ', c: 'muted' }, { t: '"silent_night"', c: 'text' }, { t: ' );', c: 'muted' }] },
      { branch: 'elseif', tokens: [{ t: '} ', c: 'text' }, { t: 'else if', c: 'accent' }, { t: ' ( withYou ) {', c: 'text' }] },
      { branch: 'elseif', tokens: [{ t: '  wrap( ', c: 'muted' }, { t: '"a hug"', c: 'gold' }, { t: ', in: "( ♡ )" );', c: 'muted' }] },
      { branch: 'elseif', tokens: [{ t: '  midnight.pause();', c: 'text' }] },
      { branch: 'else', tokens: [{ t: '} ', c: 'text' }, { t: 'else', c: 'accent' }, { t: ' {', c: 'text' }] },
      { branch: 'else', tokens: [{ t: '  keep( ', c: 'muted' }, { t: '"a_light_on"', c: 'gold' }, { t: ' );', c: 'muted' }] },
      { branch: 'else', tokens: [{ t: '  waitFor( ', c: 'muted' }, { t: '"12.25"', c: 'text' }, { t: ' );', c: 'muted' }] },
      { branch: 'close', tokens: [{ t: '}', c: 'text' }] },
    ];

    const blockW = Math.min(width * 0.78, 360);
    const totalH = (codeLines.length + 3.2) * rowH;
    const startY = cy - totalH * 0.5 + rowH * 0.8;
    const codeLeft = cx - blockW * 0.44;

    ctx.save();
    ctx.textBaseline = 'middle';

    // Top title
    ctx.font = `500 ${Math.round(fontSize * 0.92)}px "SF Mono", Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.goldColor;
    ctx.fillText('( christmas.logic.2026 )', cx, startY - rowH * 1.15);

    // Tall outer enclosing parentheses `(    )` pulsing gently
    const pulseOffset = Math.sin(this.bracketPulse * Math.PI) * 14 + Math.sin(this.time * 1.4) * 3;
    const outerLeft = cx - blockW * 0.52 - pulseOffset;
    const outerRight = cx + blockW * 0.52 + pulseOffset;
    const parenMidY = startY + (codeLines.length - 1) * rowH * 0.5;
    const parenH = (codeLines.length + 0.5) * rowH * 0.5;

    ctx.strokeStyle = theme.bracketColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(outerLeft + 10, parenMidY - parenH);
    ctx.quadraticCurveTo(outerLeft - 14, parenMidY, outerLeft + 10, parenMidY + parenH);
    ctx.moveTo(outerRight - 10, parenMidY - parenH);
    ctx.quadraticCurveTo(outerRight + 14, parenMidY, outerRight - 10, parenMidY + parenH);
    ctx.stroke();

    // Render code lines with active branch spotlight
    ctx.font = `500 ${fontSize}px "SF Mono", Menlo, monospace`;
    ctx.textAlign = 'left';

    for (let i = 0; i < codeLines.length; i++) {
      const line = codeLines[i];
      const ly = startY + i * rowH;
      const isActive =
        line.branch === activeBranch ||
        (line.branch === 'close' && activeBranch === 'else') ||
        (line.branch === 'elseif' && i === 4 && activeBranch === 'if') ||
        (line.branch === 'else' && i === 7 && activeBranch === 'elseif');

      // Execution highlight bar
      if (line.branch === activeBranch) {
        ctx.save();
        ctx.fillStyle = theme.glowColor;
        ctx.fillRect(codeLeft - 10, ly - rowH * 0.42, blockW * 0.9, rowH * 0.84);
        // Active dot indicator
        ctx.fillStyle = theme.accentColor;
        ctx.beginPath();
        ctx.arc(codeLeft - 18, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sweep flash when `run( )` is triggered
      let sweepBoost = 0;
      if (this.runAnim > 0) {
        const progressIdx = (1 - this.runAnim) * codeLines.length;
        sweepBoost = Math.max(0, 1 - Math.abs(progressIdx - i) * 0.7);
      }

      let cursorX = codeLeft;
      ctx.globalAlpha = line.branch === activeBranch ? 0.98 : isActive ? 0.72 : 0.36;
      if (sweepBoost > 0) ctx.globalAlpha = Math.min(1, ctx.globalAlpha + sweepBoost * 0.5);

      for (const tok of line.tokens) {
        if (tok.c === 'accent') ctx.fillStyle = theme.accentColor;
        else if (tok.c === 'gold') ctx.fillStyle = theme.goldColor;
        else if (tok.c === 'muted') ctx.fillStyle = theme.mutedText;
        else ctx.fillStyle = theme.textColor;

        ctx.fillText(tok.t, cursorX, ly);
        cursorX += ctx.measureText(tok.t).width;
      }
    }

    // Interactive Condition Toggle Pills at bottom + `run( )`
    const toggleY = startY + (codeLines.length + 0.9) * rowH;
    const pills = [
      { key: 'snowFalling', label: `snow:${this.state.snowFalling ? 'ON' : 'OFF'}`, on: this.state.snowFalling },
      { key: 'windowGlow', label: `glow:${this.state.windowGlow ? 'ON' : 'OFF'}`, on: this.state.windowGlow },
      { key: 'withYou', label: `withYou:${this.state.withYou ? 'ON' : 'OFF'}`, on: this.state.withYou },
      { key: 'run', label: '▶ run( )', on: true, isRun: true },
    ];

    ctx.font = `500 ${Math.max(10, Math.round(fontSize * 0.82))}px "SF Mono", Menlo, monospace`;
    ctx.textAlign = 'center';
    const gap = 8;
    const pillWidths = pills.map((p) => ctx.measureText(`( ${p.label} )`).width + 10);
    const totalW = pillWidths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
    let px = cx - totalW * 0.5;

    for (let i = 0; i < pills.length; i++) {
      const p = pills[i];
      const pw = pillWidths[i];
      const pCx = px + pw * 0.5;
      ctx.globalAlpha = p.on ? 0.95 : 0.48;
      ctx.fillStyle = p.isRun ? theme.goldColor : p.on ? theme.accentColor : theme.mutedText;
      ctx.fillText(`( ${p.label} )`, pCx, toggleY);

      hitboxes.push({
        id: `ifelse-${p.key}`,
        key: p.key,
        x: px,
        y: toggleY - 15,
        w: pw,
        h: 30,
        cursor: 'pointer',
      });
      px += pw + gap;
    }

    // Live Output Kaomoji Footer reflecting active state
    const outY = toggleY + rowH * 1.15;
    ctx.globalAlpha = 0.9;
    ctx.font = `500 ${Math.round(fontSize * 0.92)}px "SF Mono", Menlo, monospace`;
    if (activeBranch === 'if') {
      ctx.fillStyle = theme.goldColor;
      ctx.fillText('→ output: ( ☕ warm cocoa · ❄ soft snow )', cx, outY);
    } else if (activeBranch === 'elseif') {
      ctx.fillStyle = theme.accentColor;
      ctx.fillText('→ output: (づ￣ ³￣)づ ♡ (˘▾˘ʃƪ)', cx, outY);
    } else {
      ctx.fillStyle = theme.bracketColor;
      ctx.fillText('→ output: ( 🕯 a quiet light kept on )', cx, outY);
    }

    ctx.restore();
  }

  onPointerDown(x, y, hitboxes, world, audio, frame) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'ifelse-run') {
          this.onPrimaryAction(world, audio, frame);
          return true;
        }
        if (h.id.startsWith('ifelse-')) {
          this.toggleFlag(h.key, world, audio, frame);
          return true;
        }
      }
    }
    return false;
  }
}
