import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { rotatePoint, projectPoint, buildGiftCubeGeometry, drawGiftCube3D } from '../src/math3d.js';
import { SnowWorld } from '../src/physics.js';
import { THEMES, THEME_ORDER, getTheme } from '../src/themes.js';
import { SoundEngine } from '../src/audio.js';
import { GestureController } from '../src/gestures.js';
import { MobileSensors } from '../src/sensors.js';
import { generateQrMatrix, renderQrSvg } from '../src/qr.js';
import { MasterRenderer } from '../src/renderer.js';
import { TreeScene } from '../src/scenes/treeScene.js';
import { LetterScene } from '../src/scenes/letterScene.js';
import { WreathScene } from '../src/scenes/wreathScene.js';
import { IfElseScene } from '../src/scenes/ifelseScene.js';
import { CubesScene } from '../src/scenes/cubesScene.js';
import { CapsuleScene } from '../src/scenes/capsuleScene.js';

function createMockCanvasCtx() {
  const calls = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    calls,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    clip: noop,
    fillRect: noop,
    strokeRect: noop,
    fill: noop,
    stroke: noop,
    setLineDash: noop,
    fillText(text) {
      calls.push(text);
    },
    measureText(text) {
      return { width: String(text).length * 8.5 };
    },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillStyle: '#000',
    strokeStyle: '#000',
    shadowColor: 'transparent',
    shadowBlur: 0,
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  };
}

test('3D rotation preserves vector norm and perspective projects depth correctly', () => {
  const p = { x: 30, y: -20, z: 45 };
  const normBefore = Math.hypot(p.x, p.y, p.z);
  const rotated = rotatePoint(p, 0.7, -1.1, 0.4);
  const normAfter = Math.hypot(rotated.x, rotated.y, rotated.z);
  assert.ok(Math.abs(normBefore - normAfter) < 1e-9);

  const near = projectPoint({ x: 20, y: 0, z: -40 }, 100, 100, 400, 200);
  const far = projectPoint({ x: 20, y: 0, z: 40 }, 100, 100, 400, 200);
  assert.ok(near.scale > far.scale);
  assert.ok(near.x > far.x);
});

test('buildGiftCubeGeometry generates full cube, ribbons, and bow', () => {
  const geom = buildGiftCubeGeometry(20, 14, 18);
  assert.equal(geom.vertices.length, 8);
  assert.equal(geom.boxEdges.length, 12);
  assert.equal(geom.ribbonPoints.length, 8);
  assert.equal(geom.ribbonEdges.length, 8);
  assert.ok(geom.bowPoints.length >= 10);

  const ctx = createMockCanvasCtx();
  drawGiftCube3D(ctx, {
    cx: 200,
    cy: 200,
    halfW: 20,
    halfH: 14,
    halfD: 18,
    rx: 0.3,
    ry: 0.8,
    cubeColor: '#fff',
    cubeBackColor: '#888',
    ribbonColor: '#f00',
    label: '♡',
  });
  assert.ok(ctx.calls.includes('♡'));
});

test('SnowWorld radial blast and parenthesis push/pull forces work accurately', () => {
  const world = new SnowWorld(600, 800, { flakeCount: 0 });
  // Place test flakes left and right of center (300, 300)
  world.flakes = [
    { x: 260, y: 300, vx: 0, vy: 20, baseVy: 20, radius: 2, depth: 1, alpha: 0.8, phase: 0, swayFreq: 1, swayAmp: 0, cooldown: 0 },
    { x: 340, y: 300, vx: 0, vy: 20, baseVy: 20, radius: 2, depth: 1, alpha: 0.8, phase: 0, swayFreq: 1, swayAmp: 0, cooldown: 0 },
  ];

  // Opening parenthesis pushes left flake further left (vx < 0) and right flake further right (vx > 0)
  world.applyParenthesisImpulse(250, 350, 300, 60, 1.0);
  assert.ok(world.flakes[0].vx < -10);
  assert.ok(world.flakes[1].vx > 10);

  // Reset velocities and test closing pull inward
  world.flakes[0].vx = 0;
  world.flakes[1].vx = 0;
  world.applyParenthesisImpulse(250, 350, 300, -60, 1.0);
  assert.ok(world.flakes[0].vx > 5);
  assert.ok(world.flakes[1].vx < -5);

  // Radial star blast pushes downward/outward
  world.flakes = [
    { x: 300, y: 240, vx: 0, vy: 0, baseVy: 20, radius: 2, depth: 1, alpha: 0.8, phase: 0, swayFreq: 1, swayAmp: 0, cooldown: 0 },
  ];
  world.applyRadialBlast(300, 200, 120, 100);
  assert.ok(world.flakes[0].vy > 20);
});

test('SnowWorld accumulates snow on horizontal ribbons and sheds it on shake', () => {
  const world = new SnowWorld(600, 800, { flakeCount: 180 });
  world.setRibbons([{ id: 'rib-test', y: 400, xStart: 50, xEnd: 550, maxPile: 10 }]);

  // Simulate several seconds of snow falling
  for (let i = 0; i < 400; i++) {
    world.step(0.03);
  }
  const piledBeforeShake = world.getTotalAccumulatedSnow();
  assert.ok(piledBeforeShake > 2, `Expected snow to pile on ribbon, got ${piledBeforeShake}`);

  world.shakeAllRibbons();
  const piledAfterShake = world.getTotalAccumulatedSnow();
  assert.ok(piledAfterShake < piledBeforeShake, 'Expected shake to shed accumulated snow');
  assert.ok(world.ribbons[0].waveAmp > 0, 'Expected elastic wave vibration on shake');
});

test('All 5 themes contain required color keys', () => {
  const required = [
    'bgTop', 'bgMid', 'bgBottom', 'poemColor', 'bracketColor',
    'textColor', 'accentColor', 'goldColor', 'ribbonColor', 'snowColor',
  ];
  assert.equal(THEME_ORDER.length, 5);
  for (const id of THEME_ORDER) {
    const theme = getTheme(id);
    assert.equal(theme.id, id);
    for (const key of required) {
      assert.ok(typeof theme[key] === 'string' && theme[key].length > 0, `${id} missing ${key}`);
    }
  }
});

test('All 6 scenes and MasterRenderer render cleanly in 3:4 and 4:3 without errors', () => {
  const scenes = [
    new TreeScene(),
    new LetterScene(),
    new WreathScene(),
    new IfElseScene(),
    new CubesScene(),
    new CapsuleScene(),
  ];

  const renderer = new MasterRenderer();
  const world = new SnowWorld(600, 800, { flakeCount: 40 });
  const ctx = createMockCanvasCtx();
  const theme = THEMES.pine;

  for (const [w, h] of [[390, 844], [480, 640], [800, 600]]) {
    world.resize(w, h);
    const ribbonLayout = renderer.computeRibbonLayout(w, h);
    renderer.ribbonLayout = ribbonLayout;
    renderer.lastWidth = w;
    renderer.lastHeight = h;
    world.setRibbons(ribbonLayout.specs);

    for (const scene of scenes) {
      const frame = { left: 0, top: 0, width: w, height: h, cx: w * 0.5, cy: h * 0.5 };
      scene.update(0.016, frame, world, null);
      const result = renderer.renderFrame(ctx, w, h, theme, world, scene);
      assert.ok(Array.isArray(result.hitboxes) && result.hitboxes.length > 0, `${scene.id} should register hitboxes`);
    }
  }
});

test('Scene state transitions behave as designed', () => {
  const world = new SnowWorld(480, 640, { flakeCount: 20 });
  const frame = { left: 0, top: 0, width: 480, height: 640, cx: 240, cy: 320 };

  // 1. TreeScene open -> close -> open
  const tree = new TreeScene();
  assert.equal(tree.isOpen, true);
  tree.onPrimaryAction(world, null);
  assert.equal(tree.isOpen, false);
  for (let i = 0; i < 60; i++) tree.update(0.03, frame, world);
  assert.ok(tree.openProgress < 0.05);

  // 2. LetterScene seal & fly lifecycle
  const letter = new LetterScene();
  assert.equal(letter.state, 'open');
  letter.sealAndSend(world, null);
  assert.equal(letter.state, 'folding');
  for (let i = 0; i < 120; i++) letter.update(0.03, frame, world, null);
  assert.equal(letter.sentCount, 1);

  // 3. IfElseScene branch evaluation
  const ifelse = new IfElseScene();
  assert.equal(ifelse.getActiveBranch(), 'if');
  ifelse.toggleFlag('snowFalling', world, null, frame);
  assert.equal(ifelse.getActiveBranch(), 'else');
  ifelse.toggleFlag('withYou', world, null, frame);
  assert.equal(ifelse.getActiveBranch(), 'elseif');

  // 4. CubesScene toggleAll
  const cubes = new CubesScene();
  assert.equal(cubes.cubes.every((c) => !c.isOpen), true);
  cubes.toggleAll(world, null);
  assert.equal(cubes.cubes.every((c) => c.isOpen), true);

  // 5. CapsuleScene archive wish
  const capsule = new CapsuleScene();
  const initialCount = capsule.memories.length;
  capsule.addMemory('new 2026 memory', world, null);
  assert.ok(capsule.memories.includes('new 2026 memory'));
  assert.ok(capsule.memories.length >= Math.min(8, initialCount));
});

test('SoundEngine handles headless/non-browser environments safely and index.html matches app.js IDs', () => {
  const audio = new SoundEngine();
  assert.equal(audio.enabled, false);
  audio.setEnabled(true);
  audio.playOpen();
  audio.playClose();
  audio.playPluck(0.5);
  audio.playCubeNote(3);
  audio.playSparkle(1);
  assert.equal(audio.toggle(), false);

  const rootDir = path.resolve(import.meta.dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'src/app.js'), 'utf8');

  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const requestedIds = [...appJs.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);

  assert.ok(requestedIds.length >= 15);
  for (const id of requestedIds) {
    assert.ok(htmlIds.has(id), `Missing id="${id}" in index.html`);
  }
});

test('GestureController handles tap, horizontal swipe, and yielding correctly', () => {
  let tapped = null;
  let swiped = 0;
  let yieldSwipe = false;

  const g = new GestureController({
    shouldYieldSwipe: () => yieldSwipe,
    onTap: (x, y) => { tapped = { x, y }; },
    onSwipe: (dir) => { swiped = dir; },
  });

  // Tap
  g.pointerDown(100, 200, 1000);
  g.pointerUp(102, 201, 1120);
  assert.deepEqual(tapped, { x: 102, y: 201 });

  // Swipe left -> next (+1)
  g.pointerDown(260, 300, 2000);
  g.pointerMove(180, 305);
  g.pointerUp(170, 305, 2200);
  assert.equal(swiped, 1);

  // Yielding swipe (e.g., while dragging wreath) does not change card
  swiped = 0;
  yieldSwipe = true;
  g.pointerDown(260, 300, 3000);
  g.pointerMove(160, 305);
  g.pointerUp(160, 305, 3200);
  assert.equal(swiped, 0);
});

test('QR generator produces valid finder patterns and SVG markup', () => {
  const qr = generateQrMatrix('http://192.168.1.42:8088');
  assert.equal(qr.size, 25); // Version 2
  // Top-left finder pattern center (3,3) is dark (1), separator at (7,0) is light (0)
  assert.equal(qr.matrix[3][3], 1);
  assert.equal(qr.matrix[7][0], 0);
  // Dark module at (4*V + 9, 8) = (17, 8)
  assert.equal(qr.matrix[17][8], 1);

  const svg = renderQrSvg('http://192.168.1.42:8088');
  assert.ok(svg.startsWith('<svg') && svg.includes('<path'));
});

test('MobileSensors tilt & shake thresholds operate safely in headless env', () => {
  let shaken = false;
  let lastTilt = null;
  const sensors = new MobileSensors({
    onShake: () => { shaken = true; },
    onTilt: (tx, ty) => { lastTilt = { tx, ty }; },
  });
  sensors._handleOrientation({ gamma: 35, beta: 45 });
  assert.ok(lastTilt && lastTilt.tx > 0);
  sensors._handleMotion({ accelerationIncludingGravity: { x: 24, y: 12, z: 8 } });
  assert.equal(shaken, true);
});
