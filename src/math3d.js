/**
 * Lightweight 3D projection & procedural wireframe gift-cube geometry helpers.
 */

export function rotatePoint(p, rx, ry, rz = 0) {
  let { x, y, z } = p;

  if (rx !== 0) {
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const ny = y * cx - z * sx;
    const nz = y * sx + z * cx;
    y = ny;
    z = nz;
  }

  if (ry !== 0) {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const nx = x * cy + z * sy;
    const nz = -x * sy + z * cy;
    x = nx;
    z = nz;
  }

  if (rz !== 0) {
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    const nx = x * cz - y * sz;
    const ny = x * sz + y * cz;
    x = nx;
    y = ny;
  }

  return { x, y, z };
}

export function projectPoint(p, centerX, centerY, fov = 420, cameraDist = 260) {
  const denom = Math.max(20, cameraDist + p.z);
  const scale = fov / denom;
  return {
    x: centerX + p.x * scale,
    y: centerY + p.y * scale,
    z: p.z,
    scale,
  };
}

/**
 * Generates vertices and edges for a 3D wireframe gift box with wrapped ribbons and top bow loops.
 */
export function buildGiftCubeGeometry(halfW, halfH, halfD) {
  const vertices = [
    { x: -halfW, y: -halfH, z: -halfD }, // 0: top back left
    { x: halfW, y: -halfH, z: -halfD },  // 1: top back right
    { x: halfW, y: halfH, z: -halfD },   // 2: bottom back right
    { x: -halfW, y: halfH, z: -halfD },  // 3: bottom back left
    { x: -halfW, y: -halfH, z: halfD },  // 4: top front left
    { x: halfW, y: -halfH, z: halfD },   // 5: top front right
    { x: halfW, y: halfH, z: halfD },    // 6: bottom front right
    { x: -halfW, y: halfH, z: halfD },   // 7: bottom front left
  ];

  const boxEdges = [
    [0, 1], [1, 2], [2, 3], [3, 0], // back face
    [4, 5], [5, 6], [6, 7], [7, 4], // front face
    [0, 4], [1, 5], [2, 6], [3, 7], // depth connectors
  ];

  // Ribbon loops wrapping around X=0 and Z=0 planes
  const ribbonPoints = [
    // Loop around Z axis (X = 0)
    { x: 0, y: -halfH, z: -halfD }, // 8
    { x: 0, y: -halfH, z: halfD },  // 9
    { x: 0, y: halfH, z: halfD },   // 10
    { x: 0, y: halfH, z: -halfD },  // 11
    // Loop around X axis (Z = 0)
    { x: -halfW, y: -halfH, z: 0 }, // 12
    { x: halfW, y: -halfH, z: 0 },  // 13
    { x: halfW, y: halfH, z: 0 },   // 14
    { x: -halfW, y: halfH, z: 0 },  // 15
  ];

  const ribbonEdges = [
    [8, 9], [9, 10], [10, 11], [11, 8],
    [12, 13], [13, 14], [14, 15], [15, 12],
  ];

  // Bow loops rising from top center (0, -halfH, 0)
  const bowH = Math.max(8, halfH * 0.72);
  const bowW = Math.max(10, halfW * 0.42);
  const bowPoints = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    // Figure-8 ribbon bow tilted gently in 3D
    const bx = Math.sin(t) * bowW;
    const by = -halfH - Math.abs(Math.sin(t)) * bowH * 0.9 - Math.cos(t * 2) * (bowH * 0.12);
    const bz = Math.sin(t * 2) * (bowW * 0.25);
    bowPoints.push({ x: bx, y: by, z: bz });
  }

  return {
    vertices,
    boxEdges,
    ribbonPoints,
    ribbonEdges,
    bowPoints,
  };
}

/**
 * Draw a 3D wireframe gift cube onto a 2D canvas context.
 */
export function drawGiftCube3D(ctx, opts) {
  const {
    cx,
    cy,
    halfW,
    halfH,
    halfD,
    rx,
    ry,
    rz = 0,
    fov = 440,
    cameraDist = 280,
    cubeColor,
    cubeBackColor,
    ribbonColor,
    ribbonGlow,
    showBow = true,
    lineWidth = 1.35,
    label = '',
    labelColor = '',
  } = opts;

  const geom = buildGiftCubeGeometry(halfW, halfH, halfD);

  const projVerts = geom.vertices.map((v) =>
    projectPoint(rotatePoint(v, rx, ry, rz), cx, cy, fov, cameraDist)
  );
  const projRibbon = geom.ribbonPoints.map((v) =>
    projectPoint(rotatePoint(v, rx, ry, rz), cx, cy, fov, cameraDist)
  );

  // Collect edges with average depth for back-to-front painter sorting
  const drawables = [];

  for (const [a, b] of geom.boxEdges) {
    const p1 = projVerts[a];
    const p2 = projVerts[b];
    const avgZ = (p1.z + p2.z) * 0.5;
    drawables.push({
      p1,
      p2,
      z: avgZ,
      kind: 'box',
    });
  }

  for (const [a, b] of geom.ribbonEdges) {
    const p1 = projRibbon[a - 8];
    const p2 = projRibbon[b - 8];
    const avgZ = (p1.z + p2.z) * 0.5;
    drawables.push({
      p1,
      p2,
      z: avgZ,
      kind: 'ribbon',
    });
  }

  drawables.sort((u, v) => v.z - u.z); // larger z is further away

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const edge of drawables) {
    const isBack = edge.z > 2;
    ctx.beginPath();
    ctx.moveTo(edge.p1.x, edge.p1.y);
    ctx.lineTo(edge.p2.x, edge.p2.y);

    if (edge.kind === 'ribbon') {
      ctx.strokeStyle = ribbonColor;
      ctx.globalAlpha = isBack ? 0.35 : 0.95;
      ctx.lineWidth = lineWidth * (isBack ? 1.05 : 1.35);
      if (!isBack && ribbonGlow) {
        ctx.shadowColor = ribbonGlow;
        ctx.shadowBlur = 6;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = isBack ? cubeBackColor : cubeColor;
      ctx.globalAlpha = isBack ? 0.6 : 0.95;
      ctx.lineWidth = lineWidth;
      ctx.shadowBlur = 0;
      ctx.setLineDash(isBack ? [3, 3] : []);
    }
    ctx.stroke();
  }

  // Draw corner parenthesis brackets on the front-most vertices for signature style
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.85;

  if (showBow) {
    const projBow = geom.bowPoints.map((v) =>
      projectPoint(rotatePoint(v, rx, ry, rz), cx, cy, fov, cameraDist)
    );
    ctx.beginPath();
    for (let i = 0; i < projBow.length; i++) {
      const pt = projBow[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = ribbonColor;
    ctx.lineWidth = lineWidth * 1.45;
    if (ribbonGlow) {
      ctx.shadowColor = ribbonGlow;
      ctx.shadowBlur = 8;
    }
    ctx.stroke();

    // Small center knot dot
    const knot = projectPoint(rotatePoint({ x: 0, y: -halfH, z: 0 }, rx, ry, rz), cx, cy, fov, cameraDist);
    ctx.beginPath();
    ctx.arc(knot.x, knot.y, Math.max(2, lineWidth * 1.7), 0, Math.PI * 2);
    ctx.fillStyle = ribbonColor;
    ctx.fill();
  }

  if (label) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = labelColor || cubeColor;
    ctx.font = `500 ${Math.max(10, Math.round(halfH * 0.62))}px "SF Mono", Menlo, Monaco, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 1);
  }

  ctx.restore();
}
