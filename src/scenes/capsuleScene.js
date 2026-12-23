const DEFAULT_CAPSULES = [
  'first snow on the sill',
  'warm socks & cocoa',
  'quiet bells at midnight',
  'a light kept on for you',
  'gentle moments of 2026',
];

export class CapsuleScene {
  constructor() {
    this.id = 'capsule';
    this.index = 6;
    this.title = '2026 圣诞存档星盘';
    this.shortTitle = '2026 存档';

    this.time = 0;
    this.selectedIdx = 0;
    this.meteors = [];
    this.pulse = 0;

    this.memories = [...DEFAULT_CAPSULES];
    this._loadMemories();
  }

  _loadMemories() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('cip_2026_memories');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.memories = parsed.slice(0, 8);
          }
        }
      }
    } catch {
      // ignore storage issues
    }
  }

  _saveMemories() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('cip_2026_memories', JSON.stringify(this.memories));
      }
    } catch {
      // ignore storage issues
    }
  }

  addMemory(text, world, audio) {
    const cleaned = (text || '').trim();
    if (!cleaned) return;
    if (this.memories.length >= 8) {
      this.memories.shift();
    }
    this.memories.push(cleaned);
    this.selectedIdx = this.memories.length - 1;
    this._saveMemories();
    this.launchMeteor(world, audio);
  }

  launchMeteor(world, audio) {
    this.pulse = 1.0;
    const startX = (this.lastFrame ? this.lastFrame.left : 40) + Math.random() * 140;
    const startY = (this.lastFrame ? this.lastFrame.top : 40) + 20 + Math.random() * 80;
    this.meteors.push({
      x: startX,
      y: startY,
      vx: 260 + Math.random() * 120,
      vy: 120 + Math.random() * 60,
      life: 0,
      maxLife: 1.05,
    });
    if (audio) audio.playSparkle(2);
    if (world && this.lastFrame) {
      world.emitStarParticles(this.lastFrame.cx, this.lastFrame.cy, 16, 120, 150, 'gold');
    }
  }

  onPrimaryAction(world, audio) {
    this.selectedIdx = (this.selectedIdx + 1) % this.memories.length;
    this.launchMeteor(world, audio);
  }

  update(dt, frame, world) {
    this.time += dt;
    this.lastFrame = frame;
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 2.0);

    const nextMeteors = [];
    for (const m of this.meteors) {
      m.life += dt;
      if (m.life < m.maxLife) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (world && Math.random() < 0.65) {
          world.emitStarParticles(m.x, m.y, 1, 25, 65, 'gold');
        }
        nextMeteors.push(m);
      }
    }
    this.meteors = nextMeteors;
  }

  render(ctx, frame, theme, hitboxes) {
    const { cx, cy, width, height } = frame;
    const minDim = Math.min(width, height);
    const radius = minDim * 0.29;
    const fontSize = Math.max(10.5, Math.min(14.5, Math.round(minDim * 0.025)));

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    // Compute days to Christmas (Dec 25) & New Year
    const xmas = new Date(now.getFullYear(), 11, 25);
    const diffDays = Math.ceil((xmas - now) / (1000 * 60 * 60 * 24));
    const countdownText =
      diffDays === 0 ? 'TODAY IS CHRISTMAS' : diffDays > 0 ? `${diffDays}D TO CHRISTMAS` : 'HOLIDAY ARCHIVE';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Nested astrolabe orbital rings
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const r = radius * (0.62 + rIdx * 0.24) + Math.sin(this.pulse * Math.PI) * 5;
      ctx.save();
      ctx.strokeStyle = rIdx === 1 ? theme.ribbonColor : theme.bracketDim;
      ctx.lineWidth = rIdx === 1 ? 1.2 : 1;
      ctx.setLineDash(rIdx === 0 ? [3, 5] : rIdx === 2 ? [2, 8] : []);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Giant side parentheses bracketing the dial
    const sideSpan = radius * 1.38 + Math.sin(this.time * 1.3) * 4;
    ctx.strokeStyle = theme.bracketColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, sideSpan, Math.PI * 0.72, Math.PI * 1.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, sideSpan, -Math.PI * 0.28, Math.PI * 0.28);
    ctx.stroke();

    // Center time capsule core `( ( 2026 ) )`
    ctx.fillStyle = theme.goldColor;
    ctx.font = `600 ${Math.round(fontSize * 1.38)}px "SF Mono", Menlo, monospace`;
    ctx.fillText(`( ${now.getFullYear()} )`, cx, cy - 18);

    ctx.fillStyle = theme.textColor;
    ctx.font = `500 ${Math.round(fontSize * 0.88)}px "SF Mono", Menlo, monospace`;
    ctx.fillText(`${hh}:${mm}:${ss}`, cx, cy + 4);

    ctx.fillStyle = theme.accentColor;
    ctx.font = `500 ${Math.max(9.5, Math.round(fontSize * 0.72))}px "SF Mono", Menlo, monospace`;
    ctx.fillText(countdownText, cx, cy + 24);

    // Orbiting memory capsules
    const count = this.memories.length;
    const orbitR = radius * 1.1;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.time * 0.16 - Math.PI * 0.5;
      const mx = cx + Math.cos(a) * orbitR;
      const my = cy + Math.sin(a) * orbitR;
      const isSelected = i === this.selectedIdx;

      ctx.save();
      ctx.fillStyle = isSelected ? theme.goldColor : theme.bracketColor;
      ctx.shadowColor = isSelected ? theme.goldGlow : 'transparent';
      ctx.shadowBlur = isSelected ? 10 : 0;
      ctx.beginPath();
      ctx.arc(mx, my, isSelected ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Tiny capsule index tag
      ctx.font = `500 ${Math.max(9, Math.round(fontSize * 0.68))}px "SF Mono", Menlo, monospace`;
      ctx.fillStyle = isSelected ? theme.goldColor : theme.mutedText;
      ctx.fillText(`(${i + 1})`, mx, my - 13);
      ctx.restore();

      hitboxes.push({
        id: `capsule-node-${i}`,
        nodeIdx: i,
        x: mx - 18,
        y: my - 18,
        w: 36,
        h: 36,
        cursor: 'pointer',
      });
    }

    // Active archived phrase displayed cleanly below the dial
    const activeMemory = this.memories[this.selectedIdx] || '';
    const cardY = cy + radius * 1.48;
    ctx.fillStyle = theme.bracketColor;
    ctx.font = `500 ${Math.round(fontSize * 0.92)}px "SF Mono", Menlo, monospace`;
    ctx.fillText(`( "${activeMemory}" )`, cx, cardY);

    // Meteor trail button
    const btnY = cardY + fontSize * 2.1;
    const btnText = '( ★ make a wish · meteor )';
    ctx.fillStyle = theme.accentColor;
    ctx.font = `500 ${Math.round(fontSize * 0.84)}px "SF Mono", Menlo, monospace`;
    ctx.fillText(btnText, cx, btnY);
    const bw = ctx.measureText(btnText).width + 18;
    hitboxes.push({
      id: 'capsule-meteor',
      x: cx - bw * 0.5,
      y: btnY - 15,
      w: bw,
      h: 30,
      cursor: 'pointer',
    });

    // Draw flying shooting stars
    for (const m of this.meteors) {
      const alpha = 1 - m.life / m.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createLinearGradient(m.x, m.y, m.x - 45, m.y - 20);
      grad.addColorStop(0, theme.goldColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - 45, m.y - 20);
      ctx.stroke();

      ctx.fillStyle = theme.goldColor;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  onPointerDown(x, y, hitboxes, world, audio) {
    for (const h of hitboxes) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.id === 'capsule-meteor') {
          this.launchMeteor(world, audio);
          return true;
        }
        if (h.id.startsWith('capsule-node-')) {
          this.selectedIdx = h.nodeIdx;
          if (audio) audio.playCubeNote(h.nodeIdx);
          if (world) world.emitStarParticles(x, y, 10, 80, 100, 'gold');
          return true;
        }
      }
    }
    return false;
  }
}
