import { THEMES, THEME_ORDER, getTheme } from './themes.js';
import { SoundEngine } from './audio.js';
import { SnowWorld } from './physics.js';
import { MasterRenderer } from './renderer.js';
import { MobileSensors } from './sensors.js';
import { GestureController } from './gestures.js';
import { renderQrSvg } from './qr.js';
import { exportSnapshotPng, shareSnapshotMobile, recordLiveCard } from './exporter.js';

import { TreeScene, DEFAULT_TREE_DATA } from './scenes/treeScene.js';
import { LetterScene } from './scenes/letterScene.js';
import { WreathScene } from './scenes/wreathScene.js';
import { IfElseScene } from './scenes/ifelseScene.js';
import { CubesScene } from './scenes/cubesScene.js';
import { CapsuleScene } from './scenes/capsuleScene.js';

const SCENE_META = {
  tree: {
    cta: '🎁 合拢礼物 / 打开树',
    hint: '点击括号彩蛋 · 长按聚拢星光 · 左右滑切换卡片',
  },
  letter: {
    cta: '✉ 封蜡寄给圣诞老人',
    hint: '点击切换来信模板 · 封蜡后立体礼物盒升空',
  },
  wreath: {
    cta: '🌀 加速旋转花环',
    hint: '单指拨动花环产生雪花漩涡 · 晃动手机倾斜视角',
  },
  ifelse: {
    cta: '▶ 运行圣诞逻辑',
    hint: '点按代码中 snow / glow / withYou 开关改变雪景',
  },
  cubes: {
    cta: '✨ 拆开 / 合上全部礼物',
    hint: '点击每个旋转礼物盒拆盲盒 · 对应八音盒音阶',
  },
  capsule: {
    cta: '★ 许愿发射流星',
    hint: '点击星盘节点读取 2026 记忆 · 定制页可存入新愿望',
  },
};

class MobileAppController {
  constructor() {
    this.stage = document.getElementById('stage');
    this.phoneDevice = document.getElementById('phone-device');
    this.canvas = document.getElementById('art-canvas');
    this.ctx = this.canvas.getContext('2d');

    this.themeId = 'pine';
    this.viewMode = 'phone'; // 'phone' | 'desktop-4-3' | 'desktop-9-16'
    this.zenMode = false;
    this.isRecording = false;

    this.audio = new SoundEngine();
    this.world = new SnowWorld(390, 844, { flakeCount: 145 });
    this.renderer = new MasterRenderer();

    this.sensors = new MobileSensors({
      onShake: () => {
        this.world.shakeAllRibbons();
        if (this.audio.enabled) this.audio.playPluck(0.75);
        this.showToast('摇一摇触发！红丝带积雪飘落中 ❄');
      },
      onTilt: (tx, ty) => {
        this.world.setTilt(tx, ty);
      },
    });

    this.scenes = [
      new TreeScene(),
      new LetterScene(),
      new WreathScene(),
      new IfElseScene(),
      new CubesScene(),
      new CapsuleScene(),
    ];
    this.activeSceneIdx = 0;
    this.lastHitboxes = [];
    this.lastFrame = null;

    this.cssWidth = 390;
    this.cssHeight = 844;
    this.dpr = 1;

    this.gestures = new GestureController({
      shouldYieldSwipe: () => this.activeScene.id === 'wreath' && this.activeScene.isDragging,
      onMove: (x, y, active) => {
        this.world.setPointer(x, y, active);
        if (this.activeScene.onPointerMove && this.lastFrame) {
          this.activeScene.onPointerMove(x, y, this.lastFrame);
        }
      },
      onTap: (x, y) => this._handleCanvasTap(x, y),
      onSwipe: (dir) => {
        const nextIdx = (this.activeSceneIdx + dir + this.scenes.length) % this.scenes.length;
        this.sensors.vibrate(10);
        this.setScene(nextIdx);
      },
      onLongPressBurst: (x, y, power) => {
        this.sensors.vibrate([15, 25, 20]);
        this.world.emitStarParticles(x, y, Math.round(22 * power), 185 * power, 175, 'gold');
        if (this.audio.enabled) this.audio.playSparkle(2);
      },
    });

    this._initUI();
    this._bindEvents();
    this._applyThemeCss();
    this._resizeCanvas();
    this._syncCustomizerFields();
    this._updateSceneHUD();
    this._loadLanQr();
    this._startLoop();
  }

  get activeScene() {
    return this.scenes[this.activeSceneIdx];
  }

  get activeTheme() {
    return getTheme(this.themeId);
  }

  _isMobileViewport() {
    return window.innerWidth <= 768;
  }

  _initUI() {
    // 1. Stories top progress bars
    const storiesBars = document.getElementById('stories-bars');
    storiesBars.innerHTML = '';
    this.scenes.forEach((sc, idx) => {
      const bar = document.createElement('button');
      bar.className = 'story-bar';
      bar.title = `${sc.index}/6 ${sc.title}`;
      bar.addEventListener('click', () => {
        this.sensors.vibrate(8);
        this.setScene(idx);
      });
      storiesBars.appendChild(bar);
    });

    // 2. Theme carousel in bottom sheet
    const themeList = document.getElementById('sheet-theme-list');
    themeList.innerHTML = '';
    for (const id of THEME_ORDER) {
      const t = THEMES[id];
      const card = document.createElement('button');
      card.className = `theme-card${id === this.themeId ? ' active' : ''}`;
      card.dataset.theme = id;
      card.innerHTML = `
        <span class="theme-swatch" style="background:linear-gradient(160deg, ${t.bgTop}, ${t.bgBottom});border-color:${t.accentColor}"></span>
        <span>${t.name}</span>
      `;
      card.addEventListener('click', () => {
        this.sensors.vibrate(8);
        this.setTheme(id);
      });
      themeList.appendChild(card);
    }

    // 3. 6-Scene grid in bottom sheet
    const sceneGrid = document.getElementById('sheet-scene-grid');
    sceneGrid.innerHTML = '';
    this.scenes.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.className = `scene-card-btn${idx === this.activeSceneIdx ? ' active' : ''}`;
      btn.dataset.sceneIdx = String(idx);
      btn.innerHTML = `<span>( ${sc.index}/6 )</span><span>${sc.shortTitle}</span>`;
      btn.addEventListener('click', () => {
        this.sensors.vibrate(8);
        this.setScene(idx);
        this.closeSheet();
      });
      sceneGrid.appendChild(btn);
    });
  }

  _applyThemeCss() {
    const t = this.activeTheme;
    const root = document.documentElement.style;
    root.setProperty('--ui-bg', t.uiBg);
    root.setProperty('--ui-border', t.uiBorder);
    root.setProperty('--ui-text', t.uiText);
    root.setProperty('--ui-accent', t.accentColor);
    root.setProperty('--ui-gold', t.goldColor);
    root.setProperty('--ui-sheet', t.isLight ? 'rgba(244, 240, 229, 0.96)' : 'rgba(12, 22, 18, 0.94)');

    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', t.bgMid);

    document.body.style.background = t.isLight
      ? 'radial-gradient(circle at 50% 25%, #e3e6dc 0%, #c8cec1 80%)'
      : `radial-gradient(circle at 50% 25%, ${t.bgMid} 0%, #070b09 80%)`;
  }

  setTheme(id) {
    if (!THEMES[id]) return;
    this.themeId = id;
    document.querySelectorAll('#sheet-theme-list .theme-card').forEach((el) => {
      el.classList.toggle('active', el.dataset.theme === id);
    });
    this._applyThemeCss();
    this.showToast(`配色：${THEMES[id].name}`);
    if (this.audio.enabled) this.audio.playNote(659.25, 'sine', 0.25, 0.05);
  }

  cycleTheme() {
    const cur = THEME_ORDER.indexOf(this.themeId);
    const next = THEME_ORDER[(cur + 1) % THEME_ORDER.length];
    this.setTheme(next);
  }

  setViewMode(mode) {
    this.viewMode = mode;
    document.querySelectorAll('#view-mode-group .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === mode);
    });
    this.phoneDevice.classList.toggle('desktop-frame', mode === 'desktop-4-3');
    this._resizeCanvas();
  }

  setScene(idx) {
    if (idx < 0 || idx >= this.scenes.length) return;
    this.activeSceneIdx = idx;
    this._updateSceneHUD();
    if (this.audio.enabled) this.audio.playCubeNote(idx);
    if (this.lastFrame) {
      this.world.emitStarParticles(this.lastFrame.cx, this.lastFrame.cy, 12, 95, 140, 'gold');
    }
  }

  _updateSceneHUD() {
    const sc = this.activeScene;
    const meta = SCENE_META[sc.id] || {};
    document.getElementById('hud-scene-label').textContent = `LIVE · ${sc.index}/6 · ${sc.shortTitle}`;
    document.getElementById('btn-primary-action').textContent = meta.cta || '交互';
    document.getElementById('scene-hint').textContent = meta.hint || '';

    const bars = document.querySelectorAll('#stories-bars .story-bar');
    bars.forEach((bar, i) => {
      bar.classList.toggle('active', i === this.activeSceneIdx);
      bar.classList.toggle('past', i < this.activeSceneIdx);
    });

    document.querySelectorAll('#sheet-scene-grid .scene-card-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.sceneIdx) === this.activeSceneIdx);
    });
  }

  openSheet(tabName = 'style') {
    document.getElementById('sheet-backdrop').classList.add('open');
    const sheet = document.getElementById('bottom-sheet');
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    this.switchSheetTab(tabName);
  }

  closeSheet() {
    document.getElementById('sheet-backdrop').classList.remove('open');
    const sheet = document.getElementById('bottom-sheet');
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
  }

  switchSheetTab(tabName) {
    document.querySelectorAll('.sheet-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach((p) => {
      p.classList.toggle('active', p.dataset.pane === tabName);
    });
  }

  toggleZenMode(force) {
    this.zenMode = force !== undefined ? Boolean(force) : !this.zenMode;
    this.phoneDevice.classList.toggle('zen', this.zenMode);
    if (this.zenMode) this.showToast('纯享模式已开启（右下角退出）');
  }

  showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  _resizeCanvas() {
    if (this._isMobileViewport()) {
      this.cssWidth = window.innerWidth;
      this.cssHeight = window.innerHeight;
      this.phoneDevice.classList.remove('desktop-frame');
    } else {
      const rect = this.stage.getBoundingClientRect();
      const maxW = Math.max(300, rect.width - 28);
      const maxH = Math.max(460, rect.height - 20);

      if (this.viewMode === 'desktop-4-3') {
        const ratio = 4 / 3;
        if (maxW / maxH > ratio) {
          this.cssHeight = Math.round(maxH);
          this.cssWidth = Math.round(maxH * ratio);
        } else {
          this.cssWidth = Math.round(maxW);
          this.cssHeight = Math.round(maxW / ratio);
        }
      } else {
        // Sleek mobile portrait frame (`390x844` proportions)
        const ratio = this.viewMode === 'desktop-9-16' ? 9 / 16 : 390 / 844;
        const targetH = Math.min(820, maxH);
        const targetW = Math.min(maxW, targetH * ratio);
        this.cssWidth = Math.round(targetW);
        this.cssHeight = Math.round(targetW / ratio);
      }

      this.phoneDevice.style.width = `${this.cssWidth}px`;
      this.phoneDevice.style.height = `${this.cssHeight}px`;
    }

    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);

    this.world.resize(this.cssWidth, this.cssHeight);
    const ribbonLayout = this.renderer.computeRibbonLayout(this.cssWidth, this.cssHeight);
    this.renderer.ribbonLayout = ribbonLayout;
    this.renderer.lastWidth = this.cssWidth;
    this.renderer.lastHeight = this.cssHeight;
    this.world.setRibbons(ribbonLayout.specs);
  }

  async _loadLanQr() {
    const urlEl = document.getElementById('lan-url-text');
    const qrWrap = document.getElementById('qr-svg-wrap');
    const qrTitle = document.querySelector('.qr-title');
    const qrTip = document.querySelector('.qr-tip');
    let targetUrl = window.location.href.split('#')[0];

    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.protocol === 'http:';

    if (isLocalHost) {
      try {
        const resp = await fetch('./api/network-info');
        if (resp.ok) {
          const info = await resp.json();
          if (Array.isArray(info.lanUrls) && info.lanUrls.length > 0) {
            targetUrl = info.lanUrls[0];
          }
        }
      } catch {
        // Fallback to window.location.href
      }
    } else {
      if (qrTitle) qrTitle.textContent = '🌐 手机扫码打开 / 复制网址分享';
      if (qrTip) qrTip.textContent = '手机扫码或发送链接给好友即可打开，支持 HTTPS 陀螺仪体感与「添加到主屏幕」。';
    }

    urlEl.textContent = targetUrl;
    try {
      qrWrap.innerHTML = renderQrSvg(targetUrl, '#0d1b15', '#ffffff');
    } catch {
      qrWrap.textContent = targetUrl;
    }
  }

  _canvasPoint(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top,
    };
  }

  _handleCanvasTap(x, y) {
    // 1. Check 8-point ribbon star knots
    for (const h of this.lastHitboxes) {
      if (h.id.startsWith('ribbon-knot-') && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.sensors.vibrate(14);
        this.world.shakeRibbon(h.ribbonIndex, 8, x);
        this.world.emitStarParticles(x, y, 10, 95, 110, 'accent');
        if (this.audio.enabled) this.audio.playPluck(0.3 + h.ribbonIndex * 0.22);
        return;
      }
    }

    // 2. Active scene interaction
    const handled = this.activeScene.onPointerDown(
      x,
      y,
      this.lastHitboxes,
      this.world,
      this.audio.enabled ? this.audio : null,
      this.lastFrame
    );

    if (handled) {
      this.sensors.vibrate(10);
      return;
    }

    // 3. Tap empty snow -> gentle sparkle burst
    this.sensors.vibrate(6);
    this.world.emitStarParticles(x, y, 10, 120, 125, 'gold');
    if (this.audio.enabled) this.audio.playNote(783.99, 'sine', 0.25, 0.03);
  }

  async _toggleSensors() {
    const btn = document.getElementById('btn-sensor');
    if (this.sensors.enabled) {
      this.sensors.disable();
      btn.classList.remove('active');
      this.showToast('手机体感传感已关闭');
      return;
    }
    const ok = await this.sensors.enable();
    if (ok) {
      btn.classList.add('active');
      this.sensors.vibrate(16);
      this.showToast('体感已开启：倾斜手机控制雪风，摇一摇抖落积雪 📳');
    } else {
      this.showToast('浏览器未授予传感器权限，仍可使用触控手势');
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resizeCanvas());

    // Desktop view switch
    document.querySelectorAll('#view-mode-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setViewMode(btn.dataset.view));
    });

    document.getElementById('btn-open-qr').addEventListener('click', () => this.openSheet('share'));

    // Top HUD icons
    const soundBtn = document.getElementById('btn-sound');
    soundBtn.addEventListener('click', () => {
      const on = this.audio.toggle();
      soundBtn.textContent = on ? '♪' : '🔇';
      soundBtn.classList.toggle('active', on);
      this.sensors.vibrate(8);
      this.showToast(on ? '八音盒音效已开启' : '已静音');
    });

    document.getElementById('btn-sensor').addEventListener('click', () => this._toggleSensors());
    document.getElementById('btn-sensor-sheet').addEventListener('click', () => this._toggleSensors());
    document.getElementById('btn-zen').addEventListener('click', () => this.toggleZenMode(true));
    document.getElementById('btn-exit-zen').addEventListener('click', () => this.toggleZenMode(false));

    // Bottom thumb controls
    document.getElementById('btn-prev-scene').addEventListener('click', () => {
      this.sensors.vibrate(8);
      this.setScene((this.activeSceneIdx - 1 + this.scenes.length) % this.scenes.length);
    });
    document.getElementById('btn-next-scene').addEventListener('click', () => {
      this.sensors.vibrate(8);
      this.setScene((this.activeSceneIdx + 1) % this.scenes.length);
    });
    document.getElementById('btn-primary-action').addEventListener('click', () => {
      this.sensors.vibrate(14);
      if (this.activeScene.onPrimaryAction) {
        this.activeScene.onPrimaryAction(this.world, this.audio.enabled ? this.audio : null, this.lastFrame);
      }
    });

    document.getElementById('btn-quick-theme').addEventListener('click', () => {
      this.sensors.vibrate(8);
      this.cycleTheme();
    });
    document.getElementById('btn-shake').addEventListener('click', () => {
      this.sensors.vibrate([16, 28, 16]);
      this.world.shakeAllRibbons();
      if (this.audio.enabled) this.audio.playPluck(0.75);
      this.showToast('红丝带已弹动，积雪飘落中 ❄');
    });
    document.getElementById('btn-open-custom').addEventListener('click', () => this.openSheet('edit'));
    document.getElementById('btn-open-share').addEventListener('click', () => this.openSheet('share'));

    // Bottom sheet wiring
    document.getElementById('sheet-backdrop').addEventListener('click', () => this.closeSheet());
    document.getElementById('sheet-handle').addEventListener('click', () => this.closeSheet());
    document.getElementById('btn-close-sheet').addEventListener('click', () => this.closeSheet());
    document.querySelectorAll('.sheet-tab').forEach((tab) => {
      tab.addEventListener('click', () => this.switchSheetTab(tab.dataset.tab));
    });

    // Settings & Customizer inputs
    document.getElementById('input-snow').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.world.snowIntensity = val;
      document.getElementById('snow-val').textContent = `${val.toFixed(1)}x`;
    });

    document.getElementById('chk-breathe').addEventListener('change', (e) => {
      this.scenes[0].autoBreathe = e.target.checked;
    });

    document.getElementById('chk-autocycle').addEventListener('change', (e) => {
      this.scenes[0].autoCycle = e.target.checked;
    });

    document.getElementById('chk-haptics').addEventListener('change', (e) => {
      this.sensors.hapticsEnabled = e.target.checked;
    });

    document.getElementById('btn-apply-custom').addEventListener('click', () => {
      const year = document.getElementById('input-year').value;
      const footer = document.getElementById('input-footer').value;
      const linesRaw = document.getElementById('input-tree-lines').value.split('\n');
      const poemPhrase = document.getElementById('input-poem-phrase').value;
      const letterText = document.getElementById('input-letter').value;

      this.scenes[0].setCustomData({ year, footer, linesText: linesRaw });
      this.renderer.setCustomPoemPhrase(poemPhrase);
      this.scenes[1].setCustomWish(letterText);
      this.sensors.vibrate(12);
      this.showToast('定制内容已应用 ✦');
      this.closeSheet();
    });

    document.getElementById('btn-add-archive').addEventListener('click', () => {
      const input = document.getElementById('input-archive');
      const val = input.value.trim();
      if (!val) return;
      this.scenes[5].addMemory(val, this.world, this.audio.enabled ? this.audio : null);
      input.value = '';
      this.setScene(5);
      this.closeSheet();
      this.showToast('已存入 2026 星盘 ✦');
    });

    document.getElementById('btn-reset-defaults').addEventListener('click', () => {
      this.scenes[0].resetDefaultData();
      this.scenes[1].setCustomWish('');
      this.renderer.setCustomPoemPhrase('');
      this.world.snowIntensity = 1.0;
      this._syncCustomizerFields();
      this.showToast('已恢复默认文案');
    });

    // Share / Export actions
    document.getElementById('btn-share-native').addEventListener('click', async () => {
      try {
        const res = await shareSnapshotMobile(this.canvas, this.activeScene.id, this.themeId);
        this.showToast(res === 'shared' ? '已调起系统分享' : '已保存高清 PNG 卡片');
      } catch (err) {
        if (err && err.name !== 'AbortError') this.showToast(err.message || '分享失败');
      }
    });

    document.getElementById('btn-png').addEventListener('click', async () => {
      try {
        await exportSnapshotPng(this.canvas, this.activeScene.id, this.themeId);
        this.showToast('高清 PNG 卡片已保存');
      } catch (err) {
        this.showToast(err.message || '导出失败');
      }
    });

    const liveTitle = document.getElementById('live-btn-title');
    document.getElementById('btn-live').addEventListener('click', async () => {
      if (this.isRecording) return;
      this.isRecording = true;
      liveTitle.textContent = '录制中 5s...';
      try {
        await recordLiveCard(this.canvas, 5000, (rem) => {
          liveTitle.textContent = `录制中 ${rem}s...`;
        });
        this.showToast('5 秒 Live 动图视频已导出');
      } catch (err) {
        this.showToast(err.message || 'Live 导出受限');
      } finally {
        this.isRecording = false;
        liveTitle.textContent = '录制 5s Live';
      }
    });

    // Canvas touch & pointer gestures
    this.canvas.addEventListener('pointerdown', (ev) => {
      const { x, y } = this._canvasPoint(ev);
      if (this.activeScene.id === 'wreath' && this.activeScene.tryStartDrag && this.lastFrame) {
        this.activeScene.tryStartDrag(x, y, this.lastHitboxes, this.lastFrame);
      }
      this.gestures.pointerDown(x, y);
    });

    this.canvas.addEventListener('pointermove', (ev) => {
      const { x, y } = this._canvasPoint(ev);
      this.gestures.pointerMove(x, y);

      // On desktop preview without device gyro, gentle tilt parallax follows cursor subtly
      if (!this.sensors.enabled && !this._isMobileViewport() && this.cssWidth > 0) {
        const nx = (x / this.cssWidth - 0.5) * 0.6;
        const ny = (y / this.cssHeight - 0.5) * 0.6;
        this.world.setTilt(nx, ny);
      }
    });

    this.canvas.addEventListener('pointerup', (ev) => {
      const { x, y } = this._canvasPoint(ev);
      if (this.activeScene.onPointerUp) this.activeScene.onPointerUp();
      this.gestures.pointerUp(x, y);
    });

    this.canvas.addEventListener('pointercancel', () => {
      if (this.activeScene.onPointerUp) this.activeScene.onPointerUp();
      this.gestures.cancel();
      this.world.setPointer(-9999, -9999, false);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.world.setPointer(-9999, -9999, false);
      if (!this.sensors.enabled) this.world.setTilt(0, 0);
    });

    // Keyboard shortcuts (convenient during desktop mobile preview)
    window.addEventListener('keydown', (ev) => {
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (ev.key >= '1' && ev.key <= '6') {
        this.setScene(Number(ev.key) - 1);
      } else if (ev.key === 'ArrowRight') {
        this.setScene((this.activeSceneIdx + 1) % this.scenes.length);
      } else if (ev.key === 'ArrowLeft') {
        this.setScene((this.activeSceneIdx - 1 + this.scenes.length) % this.scenes.length);
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        if (this.activeScene.onPrimaryAction) {
          this.activeScene.onPrimaryAction(this.world, this.audio.enabled ? this.audio : null, this.lastFrame);
        }
      } else if (ev.key === 't' || ev.key === 'T') {
        this.cycleTheme();
      } else if (ev.key === 'h' || ev.key === 'H') {
        this.toggleZenMode();
      } else if (ev.key === 'Escape') {
        if (this.zenMode) this.toggleZenMode(false);
        this.closeSheet();
      } else if (ev.key === 's' || ev.key === 'S') {
        this.world.shakeAllRibbons();
      } else if (ev.key === 'm' || ev.key === 'M') {
        soundBtn.click();
      }
    });
  }

  _syncCustomizerFields() {
    document.getElementById('input-year').value = DEFAULT_TREE_DATA.year;
    document.getElementById('input-footer').value = DEFAULT_TREE_DATA.footer;
    document.getElementById('input-tree-lines').value = DEFAULT_TREE_DATA.lines
      .map((l) => l.segments.map((s) => s.text).join(''))
      .join('\n');
    document.getElementById('input-poem-phrase').value = '';
    document.getElementById('input-letter').value = '';
    document.getElementById('input-snow').value = '1.0';
    document.getElementById('snow-val').textContent = '1.0x';
  }

  _startLoop() {
    let prevTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const frameInfo = this.lastFrame || {
        left: 0,
        top: 0,
        width: this.cssWidth,
        height: this.cssHeight,
        cx: this.cssWidth * 0.5,
        cy: this.cssHeight * 0.5,
      };

      this.activeScene.update(dt, frameInfo, this.world, this.audio.enabled ? this.audio : null);
      this.world.step(dt);

      this.ctx.save();
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const rendered = this.renderer.renderFrame(
        this.ctx,
        this.cssWidth,
        this.cssHeight,
        this.activeTheme,
        this.world,
        this.activeScene,
        {
          dragOffsetX: this.gestures.dragOffsetX,
          charge: this.gestures.getChargeState(),
        }
      );
      this.ctx.restore();

      this.lastFrame = rendered.frame;
      this.lastHitboxes = rendered.hitboxes;

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }
}

new MobileAppController();
