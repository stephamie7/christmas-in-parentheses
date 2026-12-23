import { drawGiftCube3D } from '../math3d.js';

export const LETTER_PRESETS = [
  {
    id: 'cozy',
    label: '暖冬小信',
    to: 'TO: NORTH POLE · 2026',
    lines: [
      'Dear Santa,',
      'please leave the snow on the sill,',
      'keep the cocoa warm inside,',
      'save one chair by the window,',
      'wrap a gentle year ahead,',
      'and sign it with ( ♡ )',
    ],
  },
  {
    id: 'coder',
    label: '程序员来信',
    to: 'TO: SANTA@NORTHPOLE.DEV',
    lines: [
      'Dear Santa,',
      'all tests passed before midnight,',
      'leave no bugs in 2026,',
      'deliver warm socks & dark coffee,',
      'compile a softer December,',
      'commit( "Merry Christmas" )',
    ],
  },
  {
    id: 'stargazer',
    label: '寄给某人',
    to: 'TO: THE ONE READING THIS',
    lines: [
      'Dear Santa,',
      'if the night gets too quiet,',
      'send a pocketful of starlight,',
      'remind them they are loved,',
      'even through cold seasons,',
      'from ( me ) to ( you )',
    ],
  },
];

export class LetterScene {
  constructor() {
    this.id = 'letter';
    this.index = 2;
    this.title = '写给圣诞老人的信';
    this.shortTitle = '圣诞信件';

    this.presetIdx = 0;
    this.customLines = null;
    this.time = 0;

    // States: 'open' | 'folding' | 'flying' | 'unfolding'
    this.state = 'open';
    this.foldProgress = 1.0; // 1 = open readable letter, 0 = sealed parcel cube
    this.prevFoldProgress = 1.0;
    this.flyProgress = 0;
    this.sentCount = 0;
  }

  getActiveLetter() {
    const preset = LETTER_PRESETS[this.presetIdx];
    if (this.customLines && this.customLines.length > 0) {
      return {
        to: preset.to,
        lines: this.customLines,
      };
    }
    return preset;
  }

  setCustomWish(text) {
    if (!text || !text.trim()) {
      this.customLines = null;
      return;
    }
    const rawLines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (rawLines.length > 0) {
      this.customLines = ['Dear Santa,', ...rawLines];
    }
  }

  cyclePreset(audio) {
    this.customLines = null;
    this.presetIdx = (this.presetIdx + 1) % LETTER_PRESETS.length;
    if (audio) audio.playNote(587.33, 'triangle', 0.2, 0.08);
  }

  sealAndSend(world, audio) {
    if (this.state !== 'open') return;
    this.state = 'folding';
    if (audio) audio.playClose();
    if (world && this.lastCenter) {
      world.emitStarParticles(this.lastCenter.cx, this.lastCenter.cy, 12, 85, 130, 'accent');
    }
  }

  onPrimaryAction(world, audio) {
    if (this.state === 'open') {
      this.sealAndSend(world, audio);
    } else {
      this.cyclePreset(audio);
    }
  }

  update(dt, frame, world, audio) {
    this.time += dt;
    this.lastCenter = { cx: frame.cx, cy: frame.cy };

    this.prevFoldProgress = this.foldProgress;

    if (this.state === 'folding') {
      this.foldProgress = Math.max(0, this.foldProgress - dt * 1.45);
      if (this.foldProgress <= 0.01) {
        this.foldProgress = 0;
        this.state = 'flying';
        this.flyProgress = 0;
        this.sentCount += 1;
        if (audio) audio.playSparkle(2);
        if (world) {
          world.emitStarParticles(frame.cx, frame.cy, 22, 160, 165, 'gold');
        }
      }
    } else if (this.state === 'flying') {
      this.flyProgress += dt * 0.72;
      if (world) {
        const yOff = -Math.pow(this.flyProgress, 1.5) * frame.height * 0.55;
        world.emitStarParticles(frame.cx, frame.cy + yOff + 16, 1, 20, 70, 'gold');
      }
      if (this.flyProgress >= 1.0) {
        this.state = 'unfolding';
        this.flyProgress = 0;
      }
    } else if (this.state === 'unfolding') {
      this.foldProgress = Math.min(1, this.foldProgress + dt * 1.6);
      if (this.foldProgress >= 0.995) {
        this.foldProgress = 1;
        this.state = 'open';
        if (audio) audio.playOpen();
      }
    }

    const delta = this.foldProgress - this.prevFoldProgress;
    if (Math.abs(delta) > 0.001 && world) {
      world.applyParenthesisImpulse(
        frame.top + frame.height * 0.2,
        frame.top + frame.height * 0.8,
        frame.cx,
        delta * 460,
        1.0
      );
    }
  }

  render(ctx, frame, theme, hitboxes) {
    const { cx, cy, width, height } = frame;
    const minDim = Math.min(width, height);
    const fontSize = Math.max(11, Math.min(16, Math.round(minDim * 0.027)));
    const letter = this.getActiveLetter();
    const lines = letter.lines;

    const cardW = Math.min(width * 0.82, 420);
    const rowSpacing = Math.max(24, Math.min(34, Math.round(height * 0.056)));
    const totalH = (lines.length + 3) * rowSpacing;
    const topY = cy - totalH * 0.5;

    ctx.save();

    // Rotating North Pole Postmark Stamp in top-right of card frame
    if (this.foldProgress > 0.2) {
      const stampX = cx + cardW * 0.34;
      const stampY = topY - 4;
      const stampR = Math.max(20, fontSize * 1.55);
      ctx.save();
      ctx.globalAlpha = this.foldProgress * 0.72;
      ctx.translate(stampX, stampY);
      ctx.rotate(this.time * 0.35);
      ctx.strokeStyle = theme.accentColor;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, stampR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = theme.accentColor;
      ctx.font = `500 ${Math.round(fontSize * 0.58)}px "SF Mono", Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('12·25', 0, -4);
      ctx.fillText('( ❄ )', 0, 7);
      ctx.restore();
    }

    // Open Letter State
    if (this.foldProgress > 0.12) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (this.foldProgress - 0.12) / 0.55);
      ctx.textBaseline = 'middle';

      // Header address pill
      ctx.font = `500 ${Math.round(fontSize * 0.82)}px "SF Mono", Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = theme.goldColor;
      ctx.fillText(`( ${letter.to} )`, cx, topY);

      // Subtle airmail bracket rails
      const openScale = this.foldProgress;
      const leftRailX = cx - (cardW * 0.48) * openScale;
      const rightRailX = cx + (cardW * 0.48) * openScale;

      ctx.strokeStyle = theme.bracketDim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftRailX, topY + rowSpacing * 0.65);
      ctx.lineTo(leftRailX, topY + (lines.length + 1.2) * rowSpacing);
      ctx.moveTo(rightRailX, topY + rowSpacing * 0.65);
      ctx.lineTo(rightRailX, topY + (lines.length + 1.2) * rowSpacing);
      ctx.stroke();

      // Letter lines each tucked inside breathing parentheses
      ctx.font = `400 ${fontSize}px "SF Mono", Menlo, monospace`;
      for (let i = 0; i < lines.length; i++) {
        const ly = topY + (i + 1.45) * rowSpacing;
        const lineText = lines[i];
        const breath = Math.sin(this.time * 1.5 - i * 0.45) * 3 * openScale;
        const textW = ctx.measureText(lineText).width;
        const span = Math.max(40, (textW + 26 + breath) * openScale);

        ctx.textAlign = 'center';
        ctx.fillStyle = theme.bracketColor;
        ctx.fillText('(', cx - span * 0.5, ly);
        ctx.fillText(')', cx + span * 0.5, ly);

        if (openScale > 0.45) {
          ctx.fillStyle = i === 0 ? theme.goldColor : i === lines.length - 1 ? theme.accentColor : theme.textColor;
          ctx.fillText(lineText, cx, ly);
        }
      }

      // Interactive Action Buttons inside letter footer: `( switch )` and `( seal & send ♡ )`
      const btnY = topY + (lines.length + 2.35) * rowSpacing;
      const btnFont = `500 ${Math.round(fontSize * 0.88)}px "SF Mono", Menlo, monospace`;
      ctx.font = btnFont;

      const switchLabel = `( ${LETTER_PRESETS[this.presetIdx].label} ↻ )`;
      const sealLabel = `( seal & send ♡ )`;
      const switchW = ctx.measureText(switchLabel).width + 16;
      const sealW = ctx.measureText(sealLabel).width + 16;

      const totalBtnW = switchW + 14 + sealW;
      const switchX = cx - totalBtnW * 0.5 + switchW * 0.5;
      const sealX = cx + totalBtnW * 0.5 - sealW * 0.5;

      // Switch preset pill
      ctx.fillStyle = theme.bracketColor;
      ctx.textAlign = 'center';
      ctx.fillText(switchLabel, switchX, btnY);
      hitboxes.push({
        id: 'letter-switch',
        x: switchX - switchW * 0.5,
        y: btnY - 16,
        w: switchW,
        h: 32,
        cursor: 'pointer',
      });

      // Seal & send pill
      ctx.fillStyle = theme.accentColor;
      ctx.fillText(sealLabel, sealX, btnY);
      hitboxes.push({
        id: 'letter-seal',
        x: sealX - sealW * 0.5,
        y: btnY - 16,
        w: sealW,
        h: 32,
        cursor: 'pointer',
      });

      if (this.sentCount > 0) {
        ctx.fillStyle = theme.mutedText;
        ctx.font = `400 ${Math.round(fontSize * 0.72)}px "SF Mono", Menlo, monospace`;
        ctx.fillText(`sent to North Pole × ${this.sentCount}`, cx, btnY + rowSpacing * 0.8);
      }

      ctx.restore();
    }

    // Folded Parcel Cube State (shown during folding & flying)
    if (this.foldProgress < 0.75) {
      const parcelAlpha =
        this.state === 'flying'
          ? Math.max(0, 1 - this.flyProgress * 0.85)
          : 1 - Math.max(0, (this.foldProgress - 0.15) / 0.6);

      const flyY = this.state === 'flying' ? -Math.pow(this.flyProgress, 1.45) * height * 0.62 : 0;
      const flyScale = this.state === 'flying' ? 1 - this.flyProgress * 0.45 : 1;

      ctx.save();
      ctx.globalAlpha = parcelAlpha;
      drawGiftCube3D(ctx, {
        cx,
        cy: cy + flyY,
        halfW: 52 * flyScale,
        halfH: 30 * flyScale,
        halfD: 40 * flyScale,
        rx: 0.38 + Math.sin(this.time * 2) * 0.08,
        ry: this.time * 1.4,
        cubeColor: theme.goldColor,
        cubeBackColor: theme.bracketDim,
        ribbonColor: theme.ribbonColor,
        ribbonGlow: theme.ribbonGlow,
        showBow: true,
        lineWidth: 1.5,
        label: '♡',
        labelColor: theme.accentColor,
      });
      ctx.restore();
    }

    ctx.restore();
  }

  onPointerDown(x, y, hitboxes, world, audio) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'letter-switch') {
          this.cyclePreset(audio);
          return true;
        }
        if (h.id === 'letter-seal') {
          this.sealAndSend(world, audio);
          return true;
        }
      }
    }
    return false;
  }
}
