import { drawGiftCube3D } from '../math3d.js';

const KEEPSAKES = [
  { glyph: '⋆｡°✩', label: 'starlight', tone: 'gold' },
  { glyph: '(つ˘▾˘)つ', label: 'warm hug', tone: 'accent' },
  { glyph: '☕ ~ ~', label: 'hot cocoa', tone: 'gold' },
  { glyph: '♡ 12.25', label: 'saved love', tone: 'accent' },
  { glyph: '✧ ♪ ✧', label: 'carol chime', tone: 'gold' },
  { glyph: '🧦 * 🧦', label: 'wool socks', tone: 'accent' },
  { glyph: '❄ 2026', label: 'first snow', tone: 'text' },
  { glyph: '🕯 glow', label: 'window lamp', tone: 'gold' },
  { glyph: '( >﹏< )', label: 'for you!', tone: 'accent' },
];

export class CubesScene {
  constructor() {
    this.id = 'cubes';
    this.index = 5;
    this.title = '礼物立方体矩阵';
    this.shortTitle = '礼物矩阵';

    this.time = 0;
    this.pointer = { x: 0, y: 0, active: false };
    this.cubes = KEEPSAKES.map((k, idx) => ({
      id: idx,
      keepsake: k,
      isOpen: false,
      openT: 0,
      prevOpenT: 0,
      targetDelay: 0,
      phase: idx * 0.72,
      speed: 0.52 + (idx % 3) * 0.14,
    }));
  }

  toggleAll(world, audio) {
    const anyClosed = this.cubes.some((c) => !c.isOpen);
    this.cubes.forEach((c, idx) => {
      c.isOpen = anyClosed;
      c.targetDelay = idx * 0.065;
    });
    if (audio) {
      anyClosed ? audio.playOpen() : audio.playClose();
    }
    if (world && this.lastFrame) {
      world.emitStarParticles(this.lastFrame.cx, this.lastFrame.cy, 16, 130, 170, 'gold');
    }
  }

  onPrimaryAction(world, audio) {
    this.toggleAll(world, audio);
  }

  update(dt, frame, world) {
    this.time += dt;
    this.lastFrame = frame;

    for (const c of this.cubes) {
      if (c.targetDelay > 0) {
        c.targetDelay = Math.max(0, c.targetDelay - dt);
        continue;
      }
      c.prevOpenT = c.openT;
      const target = c.isOpen ? 1 : 0;
      c.openT += (target - c.openT) * Math.min(1, dt * 7.5);
      if (Math.abs(target - c.openT) < 0.002) c.openT = target;

      const delta = c.openT - c.prevOpenT;
      if (Math.abs(delta) > 0.002 && world && c.lastPos) {
        world.applyParenthesisImpulse(c.lastPos.y - 24, c.lastPos.y + 24, c.lastPos.x, delta * 220, 0.85);
      }
    }
  }

  render(ctx, frame, theme, hitboxes) {
    const { cx, cy, width, height } = frame;
    const minDim = Math.min(width, height);
    const fontSize = Math.max(10.5, Math.min(14, Math.round(minDim * 0.024)));

    const cols = 3;
    const rows = 3;
    const cellW = Math.min(118, width * 0.27);
    const cellH = Math.min(104, height * 0.21);
    const gridW = cols * cellW;
    const gridH = rows * cellH;
    const startX = cx - gridW * 0.5 + cellW * 0.5;
    const startY = cy - gridH * 0.5 + cellH * 0.45;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Header
    ctx.fillStyle = theme.goldColor;
    ctx.font = `500 ${Math.round(fontSize * 0.95)}px "SF Mono", Menlo, monospace`;
    ctx.fillText('( 3×3 gift cube choir )', cx, startY - cellH * 0.72);

    for (let i = 0; i < this.cubes.length; i++) {
      const c = this.cubes[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * cellW;
      const y = startY + row * cellH;
      c.lastPos = { x, y };

      // Pointer proximity magnetic tilt
      let tiltRx = 0;
      let tiltRy = 0;
      if (this.pointer.active) {
        const dx = this.pointer.x - x;
        const dy = this.pointer.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < 140) {
          const factor = 1 - dist / 140;
          tiltRy = (dx / 140) * 0.45 * factor;
          tiltRx = -(dy / 140) * 0.45 * factor;
        }
      }

      // Rotating 3D Gift Cube
      if (c.openT < 0.85) {
        const alpha = 1 - Math.max(0, (c.openT - 0.1) / 0.75);
        const s = Math.min(cellW, cellH) * 0.22 * (1 - c.openT * 0.25);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawGiftCube3D(ctx, {
          cx: x,
          cy: y,
          halfW: s,
          halfH: s,
          halfD: s,
          rx: 0.42 + Math.sin(this.time * 0.9 + c.phase) * 0.12 + tiltRx + (frame.tiltY || 0) * 0.32,
          ry: this.time * c.speed + c.phase + tiltRy + (frame.tiltX || 0) * 0.42,
          cubeColor: theme.cubeColor,
          cubeBackColor: theme.cubeBackColor,
          ribbonColor: theme.ribbonColor,
          ribbonGlow: theme.ribbonGlow,
          showBow: true,
          lineWidth: 1.25,
        });
        ctx.restore();
      }

      // Unboxed Keepsake inside `( ... )`
      if (c.openT > 0.1) {
        const alpha = Math.min(1, (c.openT - 0.1) / 0.6);
        const span = (cellW * 0.76) * c.openT;
        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.fillStyle = theme.bracketColor;
        ctx.font = `500 ${Math.round(fontSize * 1.1)}px "SF Mono", Menlo, monospace`;
        ctx.fillText('(', x - span * 0.5, y - 4);
        ctx.fillText(')', x + span * 0.5, y - 4);

        const k = c.keepsake;
        ctx.fillStyle =
          k.tone === 'accent' ? theme.accentColor : k.tone === 'gold' ? theme.goldColor : theme.textColor;
        ctx.font = `500 ${Math.round(fontSize * 0.95)}px "SF Mono", Menlo, monospace`;
        ctx.fillText(k.glyph, x, y - 6);

        ctx.fillStyle = theme.mutedText;
        ctx.font = `400 ${Math.max(9, Math.round(fontSize * 0.7))}px "SF Mono", Menlo, monospace`;
        ctx.fillText(k.label, x, y + 14);
        ctx.restore();
      }

      hitboxes.push({
        id: `cube-${i}`,
        cubeIndex: i,
        x: x - cellW * 0.42,
        y: y - cellH * 0.42,
        w: cellW * 0.84,
        h: cellH * 0.84,
        cursor: 'pointer',
      });
    }

    // Toggle all button
    const btnY = startY + (rows - 1) * cellH + cellH * 0.72;
    const allOpen = this.cubes.every((c) => c.isOpen);
    const btnLabel = allOpen ? '( wrap all gifts )' : '( < open all > )';
    ctx.fillStyle = theme.accentColor;
    ctx.font = `500 ${Math.round(fontSize * 0.9)}px "SF Mono", Menlo, monospace`;
    ctx.fillText(btnLabel, cx, btnY);
    const btnW = ctx.measureText(btnLabel).width + 20;
    hitboxes.push({
      id: 'cubes-toggle-all',
      x: cx - btnW * 0.5,
      y: btnY - 16,
      w: btnW,
      h: 32,
      cursor: 'pointer',
    });

    ctx.restore();
  }

  onPointerMove(x, y) {
    this.pointer = { x, y, active: true };
  }

  onPointerDown(x, y, hitboxes, world, audio) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'cubes-toggle-all') {
          this.toggleAll(world, audio);
          return true;
        }
        if (h.id.startsWith('cube-')) {
          const cube = this.cubes[h.cubeIndex];
          cube.isOpen = !cube.isOpen;
          cube.targetDelay = 0;
          if (audio) audio.playCubeNote(h.cubeIndex);
          if (world && cube.lastPos) {
            world.emitStarParticles(
              cube.lastPos.x,
              cube.lastPos.y,
              12,
              cube.isOpen ? 90 : 40,
              105,
              cube.keepsake.tone === 'accent' ? 'accent' : 'gold'
            );
          }
          return true;
        }
      }
    }
    return false;
  }
}
