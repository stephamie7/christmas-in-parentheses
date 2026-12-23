/**
 * Master Canvas composition renderer:
 * 1. Atmospheric gradient & ambient glow
 * 2. Interactive candlelit background poem wall
 * 3. Elastic coral-red ribbon divider grid with 8-point star knots & snow drifts
 * 4. Active interactive parentheses scene
 * 5. Multi-depth snowflakes & star particles
 */

export const DEFAULT_POEM_LINES = [
  "and a little softer tonight... one more glow... light in the",
  "window... a light left on... just for us all tonight... quiet",
  "night... pause before the snow... a light left in the sky...",
  "rain slows down... windows flicker... a light in the house...",
  "by the window... and the smell of pine... warm hearth...",
  "hear the bells... across the snowy lane... embers glowing...",
  "the kitchen... crumbs on the table... cinnamon & tea...",
  "goes still... * familiar laughter inside... warm coats...",
  "stay back, right here... at home, where the firelight waits...",
  "for one more chair, one more plate, one more quiet wish...",
  "of us to you... Merry Christmas... and all our winters...",
  "whole house listens to the snow falling... ( quietly )...",
];

export class MasterRenderer {
  constructor() {
    this.poemLines = [...DEFAULT_POEM_LINES];
    this.customPoemPhrase = '';
    this.ribbonStarKnots = [];
    this.lastWidth = 0;
    this.lastHeight = 0;
  }

  setCustomPoemPhrase(phrase) {
    this.customPoemPhrase = (phrase || '').trim();
  }

  computeRibbonLayout(width, height) {
    // Editorial coral-red ribbon grid matching the visual rhythm of Slide 1
    // Upper-left horizontal ribbon, mid-right horizontal ribbon, lower-left horizontal ribbon
    // Crossing crisp vertical guide threads at 8-point star knots.
    const leftVertX = Math.round(width * 0.145);
    const rightVertX = Math.round(width * 0.855);

    const y1 = Math.round(height * 0.345);
    const y2 = Math.round(height * 0.565);
    const y3 = Math.round(height * 0.695);

    const gapLeft = Math.round(width * 0.33);
    const gapRight = Math.round(width * 0.67);

    const specs = [
      { id: 'rib-top-left', y: y1, xStart: 0, xEnd: gapLeft, maxPile: 10 },
      { id: 'rib-mid-right', y: y2, xStart: gapRight, xEnd: width, maxPile: 11 },
      { id: 'rib-low-left', y: y3, xStart: 0, xEnd: gapLeft, maxPile: 11 },
    ];

    const knots = [
      { id: 'knot-1', x: leftVertX, y: y1, ribbonIndex: 0 },
      { id: 'knot-2', x: rightVertX, y: y2, ribbonIndex: 1 },
      { id: 'knot-3', x: leftVertX, y: y3, ribbonIndex: 2 },
    ];

    const verticals = [
      { x: leftVertX, yStart: Math.round(height * 0.24), yEnd: Math.round(height * 0.80) },
      { x: rightVertX, yStart: Math.round(height * 0.45), yEnd: Math.round(height * 0.72) },
    ];

    return { specs, knots, verticals };
  }

  _drawEightPointStar(ctx, x, y, size, color, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 9;
    ctx.lineCap = 'round';

    // Long cardinal rays
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.lineTo(size, 0);
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.stroke();

    // Shorter diagonal rays
    const diag = size * 0.46;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-diag, -diag);
    ctx.lineTo(diag, diag);
    ctx.moveTo(-diag, diag);
    ctx.lineTo(diag, -diag);
    ctx.stroke();

    // Glowing pinprick center
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawBackgroundAndPoem(ctx, width, height, theme, world) {
    // 1. Rich vertical gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.45, theme.bgMid);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Soft upper radial glow
    const rad = ctx.createRadialGradient(width * 0.5, height * 0.16, 10, width * 0.5, height * 0.16, width * 0.72);
    rad.addColorStop(0, theme.glowColor);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);

    // 3. Ambient breathing poetry wall with subtle pointer candlelight shimmer
    ctx.save();
    const lines = this.poemLines;
    const rowStep = height / (lines.length + 1.5);
    const fontSize = Math.max(11, Math.min(16, Math.round(Math.min(width, height) * 0.025)));
    ctx.font = `400 ${fontSize}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    const px = world.pointer.x;
    const py = world.pointer.y;
    const pActive = world.pointer.active;

    for (let i = 0; i < lines.length; i++) {
      const y = rowStep * (i + 0.9);
      let lineText = lines[i];
      if (this.customPoemPhrase && i === 5) {
        lineText = `... ${this.customPoemPhrase} ... ${lineText}`;
      }
      // Subtle slow horizontal drift
      const drift = Math.sin(world.elapsed * 0.18 + i * 0.7) * 8;
      ctx.fillStyle = theme.poemColor;
      ctx.fillText(lineText, width * 0.5 + drift, y);

      // Gentle cursor proximity illumination
      if (pActive && Math.abs(py - y) < 85) {
        const proximity = 1 - Math.abs(py - y) / 85;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 105, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = proximity * 0.75;
        ctx.fillStyle = theme.poemHighlightColor;
        ctx.fillText(lineText, width * 0.5 + drift, y);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawRibbonsAndSnowPiles(ctx, width, height, theme, world, layout, hitboxes) {
    ctx.save();

    // Vertical thin red ribbon threads
    ctx.strokeStyle = theme.ribbonColor;
    ctx.lineWidth = 0.95;
    ctx.globalAlpha = 0.75;
    for (const v of layout.verticals) {
      ctx.beginPath();
      ctx.moveTo(v.x, v.yStart);
      ctx.lineTo(v.x, v.yEnd);
      ctx.stroke();
    }

    // Horizontal elastic red ribbons + accumulated snow drifts on top!
    for (let rIdx = 0; rIdx < world.ribbons.length; rIdx++) {
      const r = world.ribbons[rIdx];
      const span = r.xEnd - r.xStart;
      const segs = 24;

      // Draw ribbon thread with elastic wave oscillation
      ctx.save();
      ctx.strokeStyle = theme.ribbonColor;
      ctx.shadowColor = theme.ribbonGlow;
      ctx.shadowBlur = 5;
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const rx = r.xStart + t * span;
        const env = Math.sin(t * Math.PI);
        const dy = r.waveAmp > 0.01 ? Math.sin(r.wavePhase + t * Math.PI * 2) * r.waveAmp * env : 0;
        if (s === 0) ctx.moveTo(rx, r.y + dy);
        else ctx.lineTo(rx, r.y + dy);
      }
      ctx.stroke();
      ctx.restore();

      // Draw accumulated frosted snow pillow sitting on top of the ribbon
      const bins = r.bins;
      let hasSnow = false;
      for (let i = 0; i < bins.length; i++) {
        if (bins[i] > 0.22) {
          hasSnow = true;
          break;
        }
      }

      if (hasSnow) {
        ctx.save();
        ctx.fillStyle = theme.snowPileColor;
        ctx.shadowColor = theme.snowPileShadow;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.moveTo(r.xStart, r.y);
        const pts = [];
        for (let i = 0; i < bins.length; i++) {
          const t = (i + 0.5) / bins.length;
          const bx = r.xStart + t * span;
          const env = Math.sin(t * Math.PI);
          const waveDy = r.waveAmp > 0.01 ? Math.sin(r.wavePhase + t * Math.PI * 2) * r.waveAmp * env : 0;
          pts.push({ x: bx, y: r.y + waveDy - bins[i] });
        }
        ctx.lineTo(pts[0].x, pts[0].y);
        for (let i = 0; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i + 1].x) * 0.5;
          const my = (pts[i].y + pts[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
        }
        const lastPt = pts[pts.length - 1];
        ctx.lineTo(lastPt.x, lastPt.y);
        ctx.lineTo(r.xEnd, r.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 8-point star knots at intersections (clickable to pluck ribbon & shake snow!)
    for (const knot of layout.knots) {
      const r = world.ribbons[knot.ribbonIndex];
      const t = r ? (knot.x - r.xStart) / Math.max(1, r.xEnd - r.xStart) : 0.5;
      const dy = r && r.waveAmp > 0.01 ? Math.sin(r.wavePhase + t * Math.PI * 2) * r.waveAmp * Math.sin(t * Math.PI) : 0;
      this._drawEightPointStar(ctx, knot.x, knot.y + dy, 13, theme.ribbonColor, theme.ribbonGlow);

      hitboxes.push({
        id: `ribbon-knot-${knot.ribbonIndex}`,
        ribbonIndex: knot.ribbonIndex,
        x: knot.x - 16,
        y: knot.y - 16,
        w: 32,
        h: 32,
        cursor: 'pointer',
      });
    }

    ctx.restore();
  }

  _drawSnowAndSparks(ctx, theme, world) {
    ctx.save();

    // Snowflakes
    for (const f of world.flakes) {
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = theme.snowColor;

      if (f.isCrystal) {
        // Tiny delicate 6-ray snow crystal for foreground highlights
        ctx.strokeStyle = theme.snowColor;
        ctx.lineWidth = 0.85;
        const r = f.radius * 1.1;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3 + f.phase * 0.2;
          ctx.moveTo(f.x - Math.cos(a) * r, f.y - Math.sin(a) * r);
          ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Star & celebratory particles
    for (const s of world.sparks) {
      const progress = s.life / s.maxLife;
      const alpha = Math.sin((1 - progress) * Math.PI * 0.5) * (0.65 + 0.35 * Math.sin(world.elapsed * 14 + s.twinkle));
      ctx.globalAlpha = Math.max(0, alpha);
      const col = s.kind === 'accent' ? theme.accentColor : theme.goldColor;
      ctx.fillStyle = col;
      ctx.shadowColor = s.kind === 'accent' ? theme.accentGlow : theme.goldGlow;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (1 - progress * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  renderFrame(ctx, width, height, theme, world, activeScene, extra = {}) {
    if (width !== this.lastWidth || height !== this.lastHeight || world.ribbons.length === 0) {
      this.lastWidth = width;
      this.lastHeight = height;
      const ribbonLayout = this.computeRibbonLayout(width, height);
      this.ribbonLayout = ribbonLayout;
      world.setRibbons(ribbonLayout.specs);
    }

    const hitboxes = [];
    const frame = {
      left: 0,
      top: 0,
      width,
      height,
      cx: width * 0.5,
      cy: height * 0.5,
      tiltX: world.tiltWindX,
      tiltY: world.tiltWindY,
    };

    // 1. Gradient + Poem
    this._drawBackgroundAndPoem(ctx, width, height, theme, world);

    // 2. Ribbons + Accumulated Snow
    this._drawRibbonsAndSnowPiles(ctx, width, height, theme, world, this.ribbonLayout, hitboxes);

    // 3. Active Interactive Scene (with subtle horizontal swipe follow)
    const dragX = extra.dragOffsetX || 0;
    if (Math.abs(dragX) > 0.5) {
      ctx.save();
      ctx.translate(dragX, 0);
      activeScene.render(ctx, frame, theme, hitboxes);
      ctx.restore();
    } else {
      activeScene.render(ctx, frame, theme, hitboxes);
    }

    // 4. Snowflakes & Star Particles on top
    this._drawSnowAndSparks(ctx, theme, world);

    // 5. Long-press charge starlight ring (mobile interaction)
    if (extra.charge) {
      const { x, y, progress } = extra.charge;
      ctx.save();
      const r = 16 + progress * 28;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r * 1.4);
      grad.addColorStop(0, theme.goldGlow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = theme.goldColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    return { frame, hitboxes };
  }
}
