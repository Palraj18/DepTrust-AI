import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  RingGeometry,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

/**
 * Creates a rounded-chamfer octagonal 2D Shape centered at (0,0).
 */
export function createChamferRectShape(halfW, halfH, chamfer) {
  const s = new Shape();
  const c = Math.min(chamfer, halfW * 0.45, halfH * 0.45);
  s.moveTo(-halfW + c, -halfH);
  s.lineTo(halfW - c, -halfH);
  s.lineTo(halfW, -halfH + c);
  s.lineTo(halfW, halfH - c);
  s.lineTo(halfW - c, halfH);
  s.lineTo(-halfW + c, halfH);
  s.lineTo(-halfW, halfH - c);
  s.lineTo(-halfW, -halfH + c);
  s.closePath();
  return s;
}

/**
 * Builds the precision engraved titanium faceplate texture with DepTrust shield emblem
 * and brushed metallic "DepTrust AI" lettering + subtle cyan/violet under-glow.
 */
function createProcessorBrandTexture() {
  const w = 640;
  const h = 210;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const em = document.createElement('canvas');
  em.width = w;
  em.height = h;
  const eCtx = em.getContext('2d');

  // Anodized dark brushed titanium baseplate
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#101524');
  grad.addColorStop(0.5, '#1b2439');
  grad.addColorStop(1, '#0e1320');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Machined brushed hairline grain
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, w, 1);
  }

  // Engraved metallic perimeter trim
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Small DepTrust Shield Logo centered ABOVE the branding lettering
  const sx = w / 2;
  const sy = 56;
  const drawShield = (targetCtx, strokeCol, fillCol, lineW) => {
    targetCtx.beginPath();
    targetCtx.moveTo(sx, sy - 34);
    targetCtx.lineTo(sx + 30, sy - 20);
    targetCtx.lineTo(sx + 25, sy + 12);
    targetCtx.lineTo(sx, sy + 34);
    targetCtx.lineTo(sx - 25, sy + 12);
    targetCtx.lineTo(sx - 30, sy - 20);
    targetCtx.closePath();
    if (fillCol) {
      targetCtx.fillStyle = fillCol;
      targetCtx.fill();
    }
    targetCtx.strokeStyle = strokeCol;
    targetCtx.lineWidth = lineW;
    targetCtx.stroke();

    targetCtx.beginPath();
    targetCtx.moveTo(sx, sy - 16);
    targetCtx.lineTo(sx + 14, sy + 10);
    targetCtx.lineTo(sx - 14, sy + 10);
    targetCtx.closePath();
    targetCtx.stroke();
  };

  drawShield(ctx, '#e2e8f0', 'rgba(15, 23, 42, 0.95)', 4);
  drawShield(eCtx, '#22d3ee', null, 3.2);

  // Brushed titanium lettering centered beneath the shield logo: "DepTrust AI"
  const textGrad = ctx.createLinearGradient(80, 100, 560, 175);
  textGrad.addColorStop(0, '#f8fafc');
  textGrad.addColorStop(0.5, '#cbd5e1');
  textGrad.addColorStop(1, '#a5f3fc');

  ctx.font = '700 72px "Space Grotesk", Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  ctx.fillStyle = 'rgba(2, 6, 23, 0.95)';
  ctx.fillText('DepTrust AI', sx + 2, 134);

  ctx.fillStyle = textGrad;
  ctx.fillText('DepTrust AI', sx, 132);

  const emGrad = eCtx.createLinearGradient(80, 100, 560, 175);
  emGrad.addColorStop(0, '#a78bfa');
  emGrad.addColorStop(0.55, '#38bdf8');
  emGrad.addColorStop(1, '#22d3ee');
  eCtx.font = '700 72px "Space Grotesk", Inter, system-ui, sans-serif';
  eCtx.textBaseline = 'middle';
  eCtx.textAlign = 'center';
  eCtx.fillStyle = emGrad;
  eCtx.fillText('DepTrust AI', sx, 132);

  ctx.font = '700 17px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SECURITY INTELLIGENCE CORE', sx, 182);

  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new CanvasTexture(em);
  emissiveMap.colorSpace = SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

/**
 * Generates high-detail procedural PBR textures in memory:
 * - brushed titanium micro-grain roughness map
 * - obsidian-black PCB motherboard with copper pads, differential micro-traces & vias
 * - brushed DepTrust AI processor engraved nameplate textures
 * - miniature internal dependency module PCB map
 */
export function createHardwareTextures() {
  // 1. Brushed titanium hairline grain map
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = 256;
  brushCanvas.height = 256;
  const bCtx = brushCanvas.getContext('2d');
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 1) {
    const shade = 104 + ((y * 41) % 56);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 480; i += 1) {
    const rx = (i * 73) % 256;
    const ry = (i * 29) % 256;
    const rw = 20 + ((i * 19) % 96);
    const v = 88 + (i % 92);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    bCtx.fillRect(rx, ry, rw, 1);
  }
  const brushedMap = new CanvasTexture(brushCanvas);
  brushedMap.wrapS = RepeatWrapping;
  brushedMap.wrapT = RepeatWrapping;
  brushedMap.repeat.set(2, 2);

  // 2. Obsidian-Black Detailed Motherboard Texture (Albedo + Emissive)
  const pcbW = 1024;
  const pcbH = 768;
  const pcbCanvas = document.createElement('canvas');
  pcbCanvas.width = pcbW;
  pcbCanvas.height = pcbH;
  const pCtx = pcbCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = pcbW;
  emCanvas.height = pcbH;
  const eCtx = emCanvas.getContext('2d');

  // Deep matte obsidian solder-mask (#05070e)
  pCtx.fillStyle = '#05070e';
  pCtx.fillRect(0, 0, pcbW, pcbH);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, pcbW, pcbH);

  // Woven carbon / fiberglass micro-grid texture
  pCtx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
  pCtx.lineWidth = 1;
  for (let x = 32; x < pcbW; x += 32) {
    pCtx.beginPath();
    pCtx.moveTo(x, 0);
    pCtx.lineTo(x, pcbH);
    pCtx.stroke();
  }
  for (let y = 32; y < pcbH; y += 32) {
    pCtx.beginPath();
    pCtx.moveTo(0, y);
    pCtx.lineTo(pcbW, y);
    pCtx.stroke();
  }

  const cx = pcbW / 2;
  const cy = pcbH / 2;

  // Copper BGA socket pad collar around central processor zone
  pCtx.strokeStyle = 'rgba(217, 119, 6, 0.42)';
  pCtx.lineWidth = 2;
  pCtx.strokeRect(cx - 172, cy - 152, 344, 304);

  // Differential 45-degree PCB copper, cyan & violet trace buses across the obsidian deck
  const drawBusRun = (pts, baseCol, glowCol, width = 2.2) => {
    pCtx.strokeStyle = baseCol;
    pCtx.lineWidth = width;
    pCtx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? pCtx.moveTo(x, y) : pCtx.lineTo(x, y)));
    pCtx.stroke();

    if (glowCol) {
      eCtx.strokeStyle = glowCol;
      eCtx.lineWidth = width * 0.72;
      eCtx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? eCtx.moveTo(x, y) : eCtx.lineTo(x, y)));
      eCtx.stroke();
    }

    // Copper solder pad vias at endpoints
    [pts[0], pts[pts.length - 1]].forEach(([vx, vy]) => {
      pCtx.fillStyle = '#d97706';
      pCtx.beginPath();
      pCtx.arc(vx, vy, 4.2, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#04060c';
      pCtx.beginPath();
      pCtx.arc(vx, vy, 1.8, 0, Math.PI * 2);
      pCtx.fill();
    });
  };

  // Multi-lane traces radiating from central socket to left & right bays + SMD arrays
  for (let i = -3; i <= 3; i += 1) {
    const dy = i * 44;
    const isCyan = Math.abs(i) % 2 === 0;
    const copperTint = 'rgba(180, 120, 48, 0.46)';
    const glowTint = isCyan ? 'rgba(34, 211, 238, 0.42)' : 'rgba(139, 92, 246, 0.42)';

    // Left lanes
    drawBusRun(
      [
        [cx - 165, cy + dy * 0.55],
        [cx - 235, cy + dy * 0.55],
        [cx - 285, cy + dy * 1.1],
        [105, cy + dy * 1.1],
      ],
      copperTint,
      glowTint,
      2.2
    );
    // Right lanes
    drawBusRun(
      [
        [cx + 165, cy + dy * 0.55],
        [cx + 235, cy + dy * 0.55],
        [cx + 285, cy + dy * 1.1],
        [pcbW - 105, cy + dy * 1.1],
      ],
      copperTint,
      glowTint,
      2.2
    );
  }

  // Front & rear secondary clock/telemetry buses
  [-1, 1].forEach((dir) => {
    for (let k = -2; k <= 2; k += 1) {
      drawBusRun(
        [
          [cx + k * 42, cy + dir * 140],
          [cx + k * 42, cy + dir * 210],
          [cx + k * 68, cy + dir * 275],
          [cx + k * 68, cy + dir * 335],
        ],
        'rgba(148, 163, 184, 0.34)',
        dir > 0 ? 'rgba(56, 189, 248, 0.3)' : 'rgba(167, 139, 250, 0.3)',
        1.8
      );
    }
  });

  // Edge gold PCIe-style contact fingers along front edge
  pCtx.fillStyle = '#ca8a04';
  for (let fx = cx - 220; fx <= cx + 220; fx += 14) {
    pCtx.fillRect(fx, pcbH - 36, 7, 20);
  }

  // Subtle manufacturing silkscreen markings on obsidian solder-mask
  pCtx.font = '600 13px monospace';
  pCtx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  pCtx.fillText('DEPTRUST AI // BACKPLANE REV-11.3.2', 52, 46);
  pCtx.fillText('OPTIC-BUS X6 · ESD-SHIELDED', 710, 46);
  pCtx.fillText('NO-EXEC STATIC KERNEL', 52, pcbH - 28);
  pCtx.fillText('OSV + SHAP TELEMETRY LANE', 728, pcbH - 28);

  const backplaneMap = new CanvasTexture(pcbCanvas);
  backplaneMap.colorSpace = SRGBColorSpace;
  backplaneMap.anisotropy = 4;

  const backplaneEmissive = new CanvasTexture(emCanvas);
  backplaneEmissive.anisotropy = 4;

  // 3. Miniature internal PCB substrate for inside each dependency cartridge
  const modCanvas = document.createElement('canvas');
  modCanvas.width = 256;
  modCanvas.height = 128;
  const mCtx = modCanvas.getContext('2d');
  mCtx.fillStyle = '#060911';
  mCtx.fillRect(0, 0, 256, 128);
  mCtx.strokeStyle = '#38bdf8';
  mCtx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const yy = 18 + i * 18;
    mCtx.beginPath();
    mCtx.moveTo(16, yy);
    mCtx.lineTo(96 + (i % 3) * 24, yy);
    mCtx.lineTo(126 + (i % 3) * 24, yy + (i % 2 === 0 ? 10 : -10));
    mCtx.lineTo(238, yy + (i % 2 === 0 ? 10 : -10));
    mCtx.stroke();
    mCtx.fillStyle = i % 2 === 0 ? '#a78bfa' : '#22d3ee';
    mCtx.fillRect(28 + i * 18, yy - 3, 6, 6);
  }
  const modulePcbMap = new CanvasTexture(modCanvas);
  modulePcbMap.colorSpace = SRGBColorSpace;

  const brandTex = createProcessorBrandTexture();

  return {
    brushedMap,
    backplaneMap,
    backplaneEmissive,
    modulePcbMap,
    brandMap: brandTex.map,
    brandEmissive: brandTex.emissiveMap,
    dispose() {
      brushedMap.dispose();
      backplaneMap.dispose();
      backplaneEmissive.dispose();
      modulePcbMap.dispose();
      brandTex.map.dispose();
      brandTex.emissiveMap.dispose();
    },
  };
}

/**
 * Builds the Obsidian-Black Motherboard with instanced microchips, capacitors,
 * resistors, mounting standoffs, and animated PCB trace signals.
 */
function buildObsidianMotherboard({ coreGroup, textures, mats, disposableGeos, disposableMats }) {
  const boardGroup = new Group();
  boardGroup.position.y = -0.26;
  coreGroup.add(boardGroup);

  // Beveled dark titanium motherboard chassis frame
  const boardShape = createChamferRectShape(3.25, 2.28, 0.28);
  const boardBodyGeo = new ExtrudeGeometry(boardShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 6,
  });
  boardBodyGeo.rotateX(Math.PI / 2);
  const boardEdgeMesh = new Mesh(boardBodyGeo, mats.gunmetal);
  boardEdgeMesh.position.y = -0.02;
  boardGroup.add(boardEdgeMesh);

  // Obsidian PCB top laminate with etched copper/cyan/violet circuit traces
  const pcbPlaneGeo = new PlaneGeometry(6.32, 4.42);
  const pcbPlaneMat = new MeshStandardMaterial({
    map: textures.backplaneMap,
    emissiveMap: textures.backplaneEmissive,
    emissive: new Color(0xffffff),
    emissiveIntensity: 0.95,
    metalness: 0.38,
    roughness: 0.56,
  });
  const pcbSurface = new Mesh(pcbPlaneGeo, pcbPlaneMat);
  pcbSurface.rotation.x = -Math.PI / 2;
  pcbSurface.position.y = 0.005;
  boardGroup.add(pcbSurface);

  // Soft dark studio contact shadow apron underneath the motherboard
  const shadowGeo = new PlaneGeometry(9.6, 7.6);
  const shadowMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uGlow: { value: new Color(0x02040a) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uGlow;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float a = smoothstep(0.95, 0.16, d) * 0.72;
        gl_FragColor = vec4(uGlow, a);
      }
    `,
  });
  const shadowApron = new Mesh(shadowGeo, shadowMat);
  shadowApron.rotation.x = -Math.PI / 2;
  shadowApron.position.y = -0.115;
  boardGroup.add(shadowApron);

  const dummy = new Object3D();

  // Instanced SMD Microchips (16 obsidian IC packages flanking PCB buses)
  const icGeo = new BoxGeometry(0.18, 0.032, 0.14);
  const icMat = new MeshStandardMaterial({
    color: 0x0b0f1a,
    metalness: 0.45,
    roughness: 0.42,
  });
  const icLocations = [
    [-1.42, -0.78], [-1.42, 0.68], [1.42, -0.78], [1.42, 0.68],
    [-1.12, -1.52], [1.12, -1.52], [-1.05, 1.54], [1.05, 1.54],
    [-2.58, -0.52], [-2.58, 0.58], [2.58, -0.52], [2.58, 0.58],
    [-0.55, -1.78], [0.55, -1.78], [-0.48, 1.8], [0.48, 1.8],
  ];
  const icInst = new InstancedMesh(icGeo, icMat, icLocations.length);
  icLocations.forEach(([ix, iz], idx) => {
    dummy.position.set(ix, 0.02, iz);
    dummy.rotation.set(0, (idx % 2) * (Math.PI / 2), 0);
    dummy.updateMatrix();
    icInst.setMatrixAt(idx, dummy.matrix);
  });
  icInst.instanceMatrix.needsUpdate = true;
  boardGroup.add(icInst);

  // Instanced Cylindrical Solid-State Capacitors (24 brushed aluminum + copper caps)
  const capGeo = new CylinderGeometry(0.036, 0.036, 0.056, 12);
  const capLocations = [
    [-1.18, -0.35], [-1.18, -0.2], [-1.18, 0.22], [-1.18, 0.37],
    [1.18, -0.35], [1.18, -0.2], [1.18, 0.22], [1.18, 0.37],
    [-0.36, -1.32], [-0.2, -1.32], [0.2, -1.32], [0.36, -1.32],
    [-0.36, 1.46], [-0.2, 1.46], [0.2, 1.46], [0.36, 1.46],
    [-2.78, -0.92], [-2.78, -0.78], [2.78, -0.92], [2.78, -0.78],
    [-2.62, 1.05], [-2.48, 1.05], [2.62, 1.05], [2.48, 1.05],
  ];
  const capInst = new InstancedMesh(capGeo, mats.copperAccent, capLocations.length);
  capLocations.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, 0.032, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);
  });
  capInst.instanceMatrix.needsUpdate = true;
  boardGroup.add(capInst);

  // Instanced Gold Mounting Standoffs (8 perimeter motherboard fasteners)
  const standoffGeo = new CylinderGeometry(0.055, 0.062, 0.04, 8);
  const standoffs = [
    [-2.96, -1.98], [2.96, -1.98], [-2.96, 1.98], [2.96, 1.98],
    [0, -2.06], [0, 2.06], [-3.04, 0], [3.04, 0],
  ];
  const standoffInst = new InstancedMesh(standoffGeo, mats.goldAccent, standoffs.length);
  standoffs.forEach(([sx, sz], idx) => {
    dummy.position.set(sx, 0.02, sz);
    dummy.updateMatrix();
    standoffInst.setMatrixAt(idx, dummy.matrix);
  });
  standoffInst.instanceMatrix.needsUpdate = true;
  boardGroup.add(standoffInst);

  // Animated PCB trace light signals feeding radially toward the central processor
  const pcbSignalGeo = new BoxGeometry(0.11, 0.014, 0.022);
  const pcbSignalMatCyan = new MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const pcbSignalMatViolet = new MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x8b5cf6,
    emissiveIntensity: 1.75,
    roughness: 0.15,
  });
  const pcbSignals = [];
  const laneSpecs = [
    { start: new Vector3(-2.6, 0.012, -0.55), end: new Vector3(-0.98, 0.012, -0.34), mat: pcbSignalMatCyan },
    { start: new Vector3(-2.6, 0.012, 0.55), end: new Vector3(-0.98, 0.012, 0.34), mat: pcbSignalMatViolet },
    { start: new Vector3(2.6, 0.012, -0.55), end: new Vector3(0.98, 0.012, -0.34), mat: pcbSignalMatCyan },
    { start: new Vector3(2.6, 0.012, 0.55), end: new Vector3(0.98, 0.012, 0.34), mat: pcbSignalMatViolet },
    { start: new Vector3(0, 0.012, -1.9), end: new Vector3(0, 0.012, -1.0), mat: pcbSignalMatCyan },
    { start: new Vector3(0, 0.012, 1.9), end: new Vector3(0, 0.012, 1.0), mat: pcbSignalMatViolet },
  ];
  laneSpecs.forEach((lane, idx) => {
    const sig = new Mesh(pcbSignalGeo, lane.mat);
    sig.lookAt(lane.end);
    sig.userData = { start: lane.start, end: lane.end, offset: idx * 0.19 };
    boardGroup.add(sig);
    pcbSignals.push(sig);
  });

  disposableGeos.push(boardBodyGeo, pcbPlaneGeo, shadowGeo, icGeo, capGeo, standoffGeo, pcbSignalGeo);
  disposableMats.push(pcbPlaneMat, shadowMat, icMat, pcbSignalMatCyan, pcbSignalMatViolet);

  return { boardGroup, pcbSignals };
}

/**
 * Builds the flagship machined DepTrust AI Central Processor Unit mounted at motherboard center:
 * - Layered black titanium & brushed gunmetal beveled housing
 * - Engraved "DepTrust AI" nameplate with brushed shield logo physically integrated on top surface
 * - 24 CNC heatsink fins, 8 bezel Torx screws, corner fasteners
 * - Sapphire observation window clearly revealing illuminated internal GLSL silicon wafer & rotor
 */
export function buildCentralSecurityCore({ rootGroup, textures, mats, disposableGeos, disposableMats }) {
  const coreGroup = new Group();
  coreGroup.position.set(0, 0.06, 0);
  rootGroup.add(coreGroup);

  const mobo = buildObsidianMotherboard({
    coreGroup,
    textures,
    mats,
    disposableGeos,
    disposableMats,
  });

  // A. Central Layered Black Titanium Chassis Base (high-segment ExtrudeGeometry bevels)
  const wellCenterZ = -0.2;
  const housingShape = createChamferRectShape(0.94, 0.96, 0.3);
  const housingGeo = new ExtrudeGeometry(housingShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 8,
  });
  housingGeo.rotateX(Math.PI / 2);
  housingGeo.translate(0, 0.105, 0);
  const housingMesh = new Mesh(housingGeo, mats.blackTitanium);
  coreGroup.add(housingMesh);

  // Stepped Brushed Gunmetal Upper Armor Plate WITH TRUE CIRCULAR OBSERVATION BORE HOLE
  const topCrownShape = createChamferRectShape(0.76, 0.78, 0.24);
  const wellHole = new Path();
  wellHole.absarc(0, wellCenterZ, 0.345, 0, Math.PI * 2, true);
  topCrownShape.holes.push(wellHole);

  const topCrownGeo = new ExtrudeGeometry(topCrownShape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 10,
  });
  topCrownGeo.rotateX(Math.PI / 2);
  topCrownGeo.translate(0, 0.245, 0);
  const topCrown = new Mesh(topCrownGeo, mats.gunmetal);
  coreGroup.add(topCrown);

  // B. Physically Integrated Brushed Titanium Branding Plate ("DepTrust AI" + Shield Emblem ABOVE)
  // Proudly mounted flush ABOVE topCrown's top surface (y=0.270) facing camera at Z=+0.44
  const brandPlateGeo = new BoxGeometry(1.06, 0.026, 0.34);
  const brandPlateMat = new MeshStandardMaterial({
    map: textures.brandMap,
    emissiveMap: textures.brandEmissive,
    emissive: new Color(0xffffff),
    emissiveIntensity: 1.05,
    metalness: 0.78,
    roughness: 0.26,
    roughnessMap: textures.brushedMap,
    envMapIntensity: 1.05,
  });
  const brandPlate = new Mesh(brandPlateGeo, brandPlateMat);
  brandPlate.position.set(0, 0.292, 0.44);
  brandPlate.rotation.x = 0.08;
  coreGroup.add(brandPlate);

  // Precision machined collar frame cradling the nameplate
  const plateTrimGeo = new BoxGeometry(1.12, 0.018, 0.38);
  const plateTrim = new Mesh(plateTrimGeo, mats.chromeAccent);
  plateTrim.position.set(0, 0.276, 0.44);
  plateTrim.rotation.x = 0.08;
  coreGroup.add(plateTrim);

  // C. Instanced CNC Heat-Dissipation Fins (24 precision cooling blades on left/right/rear flanks)
  const finGeo = new BoxGeometry(0.028, 0.195, 0.21);
  const finCount = 24;
  const finInstanced = new InstancedMesh(finGeo, mats.titanium, finCount);
  const dummy = new Object3D();
  for (let i = 0; i < 16; i += 1) {
    const side = i < 8 ? -1 : 1;
    const localIdx = i % 8;
    const offset = -0.49 + localIdx * (0.98 / 7);
    dummy.position.set(side * 0.99, 0.015, offset);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    finInstanced.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 8; i += 1) {
    const offset = -0.45 + i * (0.9 / 7);
    dummy.position.set(offset, 0.015, -1.01);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    finInstanced.setMatrixAt(16 + i, dummy.matrix);
  }
  finInstanced.instanceMatrix.needsUpdate = true;
  coreGroup.add(finInstanced);

  // Front illuminated ventilation louvers (subtle cyan edge kick)
  const accentVentGeo = new BoxGeometry(0.56, 0.02, 0.022);
  const accentVentMat = new MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const frontVent = new Mesh(accentVentGeo, accentVentMat);
  frontVent.position.set(0, 0.02, 0.97);
  coreGroup.add(frontVent);

  // 4 Heavy Corner Hex Bolts + 8 Precision Aperture Retaining Screws
  const boltGeo = new CylinderGeometry(0.032, 0.032, 0.048, 6);
  const boltInstanced = new InstancedMesh(boltGeo, mats.chromeAccent, 12);
  [
    [-0.58, 0.268, -0.6], [0.58, 0.268, -0.6],
    [-0.58, 0.268, 0.6], [0.58, 0.268, 0.6],
  ].forEach(([bx, by, bz], idx) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    boltInstanced.setMatrixAt(idx, dummy.matrix);
  });
  for (let s = 0; s < 8; s += 1) {
    const a = (s / 8) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.395, 0.275, wellCenterZ + Math.sin(a) * 0.395);
    dummy.scale.set(0.52, 0.72, 0.52);
    dummy.updateMatrix();
    boltInstanced.setMatrixAt(4 + s, dummy.matrix);
  }
  boltInstanced.instanceMatrix.needsUpdate = true;
  coreGroup.add(boltInstanced);

  // D. Recessed Energy-Processing Chamber positioned behind engraved nameplate (z = -0.20)
  const wellBezelGeo = new TorusGeometry(0.365, 0.034, 18, 56);
  const wellBezel = new Mesh(wellBezelGeo, mats.titanium);
  wellBezel.rotation.x = Math.PI / 2;
  wellBezel.position.set(0, 0.272, wellCenterZ);
  coreGroup.add(wellBezel);

  // Deep anodized cavity floor inside true bore opening
  const cavityGeo = new CylinderGeometry(0.35, 0.35, 0.03, 42);
  const cavityMat = new MeshStandardMaterial({
    color: 0x020409,
    metalness: 0.75,
    roughness: 0.55,
  });
  const cavityFloor = new Mesh(cavityGeo, cavityMat);
  cavityFloor.position.set(0, 0.168, wellCenterZ);
  coreGroup.add(cavityFloor);

  // Custom GLSL Silicon Core Wafer (high-contrast animated cyan/violet circuitry clearly visible!)
  const siliconGeo = new CylinderGeometry(0.305, 0.305, 0.024, 42);
  const siliconMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulseBoost: { value: 0 },
      uAccent: { value: new Color(0x22d3ee) },
      uBaseColor: { value: new Color(0x8b5cf6) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulseBoost;
      uniform vec3 uAccent;
      uniform vec3 uBaseColor;
      varying vec3 vPos;
      void main() {
        vec2 p = vPos.xz * 4.5;
        float r = length(p);
        float traceX = smoothstep(0.065, 0.01, abs(fract(p.x * 2.6) - 0.5));
        float traceY = smoothstep(0.065, 0.01, abs(fract(p.y * 2.6) - 0.5));
        float diag = smoothstep(0.055, 0.01, abs(fract((p.x + p.y) * 2.0) - 0.5));
        float bus = max(max(traceX, traceY), diag * 0.78);
        float pulse = 0.5 + 0.5 * sin(r * 6.0 - uTime * 3.2);
        float ringWave = smoothstep(0.16, 0.0, abs(fract(r * 0.85 - uTime * 0.48) - 0.5));
        float hub = smoothstep(0.42, 0.06, r);
        vec3 baseSubstrate = vec3(0.02, 0.03, 0.075);
        vec3 circuitCol = mix(uBaseColor * 1.15, uAccent * 1.35, pulse * 0.75 + hub * 0.45);
        vec3 col = baseSubstrate + circuitCol * (bus * (1.2 + uPulseBoost * 0.8) + ringWave * 0.85 + hub * 0.95);
        gl_FragColor = vec4(col * (1.15 + uPulseBoost * 0.55), 1.0);
      }
    `,
  });
  const siliconWafer = new Mesh(siliconGeo, siliconMat);
  siliconWafer.position.set(0, 0.208, wellCenterZ);
  coreGroup.add(siliconWafer);

  // Counter-rotating Mechanical Encoder Rings inside sunken chamber
  const rotorOuterGroup = new Group();
  rotorOuterGroup.position.set(0, 0.236, wellCenterZ);
  coreGroup.add(rotorOuterGroup);

  const rotorTrackGeo = new RingGeometry(0.265, 0.33, 36);
  rotorTrackGeo.rotateX(-Math.PI / 2);
  const rotorTrack = new Mesh(rotorTrackGeo, mats.blackTitanium);
  rotorOuterGroup.add(rotorTrack);

  const toothGeo = new BoxGeometry(0.028, 0.022, 0.052);
  const toothInstanced = new InstancedMesh(toothGeo, mats.chromeAccent, 12);
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 0.298, 0.01, Math.sin(ang) * 0.298);
    dummy.rotation.set(0, -ang + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    toothInstanced.setMatrixAt(i, dummy.matrix);
  }
  toothInstanced.instanceMatrix.needsUpdate = true;
  rotorOuterGroup.add(toothInstanced);

  const rotorInnerRingGeo = new TorusGeometry(0.21, 0.012, 12, 48);
  rotorInnerRingGeo.rotateX(Math.PI / 2);
  const rotorInnerMat = new MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
    metalness: 0.75,
    roughness: 0.2,
  });
  const rotorInner = new Mesh(rotorInnerRingGeo, rotorInnerMat);
  rotorInner.position.set(0, 0.244, wellCenterZ);
  coreGroup.add(rotorInner);

  // Anti-Reflective Sapphire Observation Window flush over aperture (opacity 0.14 so internal circuits shine!)
  const lensGeo = new CylinderGeometry(0.34, 0.345, 0.012, 48);
  const lensMat = new MeshPhysicalMaterial({
    color: 0x0f172a,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    roughness: 0.03,
    metalness: 0.08,
    envMapIntensity: 0.45,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const lensPanel = new Mesh(lensGeo, lensMat);
  lensPanel.position.set(0, 0.275, wellCenterZ);
  coreGroup.add(lensPanel);

  disposableGeos.push(
    housingGeo,
    topCrownGeo,
    brandPlateGeo,
    plateTrimGeo,
    finGeo,
    accentVentGeo,
    boltGeo,
    wellBezelGeo,
    cavityGeo,
    siliconGeo,
    rotorTrackGeo,
    toothGeo,
    rotorInnerRingGeo,
    lensGeo
  );
  disposableMats.push(brandPlateMat, accentVentMat, cavityMat, siliconMat, rotorInnerMat, lensMat);

  return {
    coreGroup,
    rotorOuterGroup,
    rotorInner,
    siliconMat,
    pcbSignals: mobo.pcbSignals,
  };
}

/**
 * Builds machined SFP+ optical port collar + beveled dependency cartridge + multi-strand conduit.
 */
export function buildDependencyHardwareAssembly({
  node,
  idx,
  rootGroup,
  mats,
  sharedGeos,
  clickableMeshes,
  conduitEntries,
  pulsePackets,
  portLeds,
  disposableGeos,
  disposableMats,
}) {
  const [mx, my, mz] = node.pos;
  const sideSign = mx < -0.1 ? -1 : mx > 0.1 ? 1 : 0;

  // 1. Hardware Dependency Cartridge Group
  const modGroup = new Group();
  modGroup.position.set(mx, my, mz);
  modGroup.rotation.y = sideSign * -0.12;
  modGroup.userData = { nodeId: node.id, basePos: [mx, my, mz] };
  rootGroup.add(modGroup);

  const hitBody = new Mesh(sharedGeos.modBodyGeo, mats.modHousing);
  hitBody.userData = { nodeId: node.id };
  modGroup.add(hitBody);
  clickableMeshes.push(hitBody);

  // Stepped brushed titanium upper trim
  const upperTrim = new Mesh(sharedGeos.modTrimGeo, mats.titanium);
  upperTrim.position.y = 0.088;
  modGroup.add(upperTrim);

  // Brushed side rails + gold contact fingers
  [-0.31, 0.31].forEach((rx) => {
    const rail = new Mesh(sharedGeos.modRailGeo, mats.chromeAccent);
    rail.position.set(rx, 0.015, 0);
    modGroup.add(rail);
  });

  // Recessed miniature PCB die + inspection glass
  const innerPcb = new Mesh(sharedGeos.modPcbGeo, mats.modPcb);
  innerPcb.position.set(-0.04, 0.118, 0);
  innerPcb.rotation.x = -Math.PI / 2;
  modGroup.add(innerPcb);

  const modWindow = new Mesh(sharedGeos.modWindowGeo, mats.modGlass);
  modWindow.position.set(-0.04, 0.128, 0);
  modGroup.add(modWindow);

  // Semantic Status LED bar + twin diagnostic pips
  const statusMat = new MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.72,
    roughness: 0.2,
    metalness: 0.3,
  });
  const statusBar = new Mesh(sharedGeos.statusBarGeo, statusMat);
  statusBar.position.set(0.18, 0.132, 0);
  modGroup.add(statusBar);

  // Module-side SFP+ Optical Socket Collar
  const modSocketX = mx >= 0 ? -0.34 : 0.34;
  const modSocket = new Mesh(sharedGeos.socketHousingGeo, mats.chromeAccent);
  modSocket.position.set(modSocketX, 0.02, 0);
  modGroup.add(modSocket);

  // 2. Core-side Optical Port Housing & Reactive LED Collar
  const portDir = new Vector3(mx, 0, mz).normalize();
  const portCenter = portDir.clone().multiplyScalar(0.98);
  portCenter.y = 0.03;

  const portGroup = new Group();
  portGroup.position.copy(portCenter);
  portGroup.lookAt(mx, 0.03, mz);
  rootGroup.add(portGroup);

  const portCage = new Mesh(sharedGeos.portCageGeo, mats.chromeAccent);
  portGroup.add(portCage);

  const portLedMat = new MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.35,
  });
  const portLed = new Mesh(sharedGeos.portLedGeo, portLedMat);
  portLed.position.set(0, 0.042, 0.04);
  portGroup.add(portLed);
  portLeds.set(node.id, portLedMat);

  // 3. Multi-Strand Optical-Fiber Conduit Path
  const startPt = portCenter.clone().add(portDir.clone().multiplyScalar(0.1));
  const endWorld = new Vector3(mx + modSocketX * 0.95, my + 0.02, mz);

  const midA = startPt.clone().lerp(endWorld, 0.32).add(new Vector3(0, -0.17, sideSign * 0.16));
  const midB = startPt.clone().lerp(endWorld, 0.7).add(new Vector3(0, -0.12, -sideSign * 0.08));
  const mainCurve = new CatmullRomCurve3([startPt, midA, midB, endWorld]);

  const outerTubeGeo = new TubeGeometry(mainCurve, 34, 0.032, 8, false);
  const outerTubeMat = new MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.46,
  });
  const outerTube = new Mesh(outerTubeGeo, outerTubeMat);
  rootGroup.add(outerTube);

  const innerTubeGeo = new TubeGeometry(mainCurve, 34, 0.013, 6, false);
  const innerTubeMat = new MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const innerTube = new Mesh(innerTubeGeo, innerTubeMat);
  rootGroup.add(innerTube);

  const auxPts = mainCurve
    .getPoints(12)
    .map((p, pIdx) => p.clone().add(new Vector3(0, pIdx === 0 || pIdx === 12 ? 0.02 : 0.032, 0.02)));
  const auxCurve = new CatmullRomCurve3(auxPts);
  const auxTubeGeo = new TubeGeometry(auxCurve, 28, 0.008, 6, false);
  const auxTubeMat = new MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.42,
  });
  const auxTube = new Mesh(auxTubeGeo, auxTubeMat);
  rootGroup.add(auxTube);

  conduitEntries.push({
    nodeId: node.id,
    innerMat: innerTubeMat,
    outerMat: outerTubeMat,
    auxMat: auxTubeMat,
    statusMat,
    modGroup,
  });

  // Directional Optical Light Packet traveling toward intelligence core
  const packetMat = new MeshStandardMaterial({
    color: 0xffffff,
    emissive: node.colorHex,
    emissiveIntensity: 2.0,
    roughness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const packetMesh = new Mesh(sharedGeos.packetGeo, packetMat);
  packetMesh.userData = {
    nodeId: node.id,
    offset: idx * 0.17,
    curve: mainCurve,
  };
  rootGroup.add(packetMesh);
  pulsePackets.push(packetMesh);

  disposableGeos.push(outerTubeGeo, innerTubeGeo, auxTubeGeo);
  disposableMats.push(statusMat, portLedMat, outerTubeMat, innerTubeMat, auxTubeMat, packetMat);
}

/**
 * Adds restrained atmospheric dust motes & subtle studio volumetric light shafts behind core.
 */
export function buildStudioAtmosphere({ scene, disposableGeos, disposableMats }) {
  const count = 80;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (Math.random() - 0.5) * 9.0;
    pos[i * 3 + 1] = Math.random() * 3.4 - 0.4;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 6.5;
    const isCyan = i % 3 === 0;
    col[i * 3] = isCyan ? 0.3 : 0.72;
    col[i * 3 + 1] = isCyan ? 0.85 : 0.62;
    col[i * 3 + 2] = 0.98;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  dustGeo.setAttribute('color', new Float32BufferAttribute(col, 3));

  const dustMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uOpacity: { value: 0.44 } },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(24.0 / -mv.z, 1.5, 4.2);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vColor, a * uOpacity);
      }
    `,
  });
  const dust = new Points(dustGeo, dustMat);
  scene.add(dust);

  const beamGeo = new PlaneGeometry(3.6, 4.8);
  const beamMatA = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(0x7c3aed) },
      uStrength: { value: 0.08 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float horiz = exp(-pow((vUv.x - 0.5) * 3.6, 2.0));
        float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        gl_FragColor = vec4(uColor, horiz * vert * uStrength);
      }
    `,
  });
  const beamA = new Mesh(beamGeo, beamMatA);
  beamA.position.set(-0.7, 1.4, -1.6);
  beamA.rotation.z = -0.26;
  scene.add(beamA);

  const beamMatB = beamMatA.clone();
  beamMatB.uniforms.uColor.value = new Color(0x22d3ee);
  beamMatB.uniforms.uStrength.value = 0.06;
  const beamB = new Mesh(beamGeo, beamMatB);
  beamB.position.set(0.85, 1.35, -1.5);
  beamB.rotation.z = 0.24;
  scene.add(beamB);

  disposableGeos.push(dustGeo, beamGeo);
  disposableMats.push(dustMat, beamMatA, beamMatB);

  return { dust, beamA, beamB };
}

const _tmpPos = new Vector3();
const _tmpTan = new Vector3();
const _upAxis = new Vector3(0, 1, 0);
export function alignPacketAlongCurve(mesh, curve, t) {
  curve.getPointAt(t, _tmpPos);
  curve.getTangentAt(t, _tmpTan);
  mesh.position.copy(_tmpPos);
  mesh.quaternion.setFromUnitVectors(_upAxis, _tmpTan.normalize());
}
