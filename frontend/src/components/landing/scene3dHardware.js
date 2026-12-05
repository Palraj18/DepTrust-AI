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
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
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
 * Create a chamfered octagonal 2D Shape centered at (0,0).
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
 * Generates lightweight procedural PBR textures in memory:
 * - brushed titanium roughness map
 * - etched PCB motherboard backplane (color + emissive circuit traces)
 * - miniature internal module PCB texture
 */
export function createHardwareTextures(isDark) {
  // 1. Brushed titanium hairline grain map
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = 256;
  brushCanvas.height = 256;
  const bCtx = brushCanvas.getContext('2d');
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 1) {
    const shade = 110 + ((y * 37) % 52);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i += 1) {
    const rx = (i * 73) % 256;
    const ry = (i * 29) % 256;
    const rw = 24 + ((i * 19) % 90);
    const v = 96 + (i % 80);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bCtx.fillRect(rx, ry, rw, 1);
  }
  const brushedMap = new CanvasTexture(brushCanvas);
  brushedMap.wrapS = RepeatWrapping;
  brushedMap.wrapT = RepeatWrapping;
  brushedMap.repeat.set(2, 2);

  // 2. Precision Motherboard Backplane Texture (Color + Emissive)
  const pcbSize = 1024;
  const pcbCanvas = document.createElement('canvas');
  pcbCanvas.width = pcbSize;
  pcbCanvas.height = pcbSize;
  const pCtx = pcbCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = pcbSize;
  emCanvas.height = pcbSize;
  const eCtx = emCanvas.getContext('2d');

  pCtx.fillStyle = isDark ? '#0b0f1c' : '#cbd5e1';
  pCtx.fillRect(0, 0, pcbSize, pcbSize);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, pcbSize, pcbSize);

  const cx = pcbSize / 2;
  const cy = pcbSize / 2;

  // Fine architectural calibration grid + concentric rings
  pCtx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.09)';
  pCtx.lineWidth = 1;
  for (let g = 64; g < pcbSize; g += 64) {
    pCtx.beginPath();
    pCtx.moveTo(g, 0);
    pCtx.lineTo(g, pcbSize);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, g);
    pCtx.lineTo(pcbSize, g);
    pCtx.stroke();
  }

  [170, 250, 340, 425].forEach((r, idx) => {
    pCtx.strokeStyle = idx % 2 === 0 ? 'rgba(139, 92, 246, 0.22)' : 'rgba(34, 211, 238, 0.16)';
    pCtx.lineWidth = idx === 1 ? 2 : 1;
    pCtx.beginPath();
    pCtx.arc(cx, cy, r, 0, Math.PI * 2);
    pCtx.stroke();

    if (idx === 1) {
      eCtx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
      eCtx.lineWidth = 1.5;
      eCtx.beginPath();
      eCtx.arc(cx, cy, r, 0, Math.PI * 2);
      eCtx.stroke();
    }
  });

  // 45-degree PCB bus traces + copper/cyan/violet vias
  const traceAngles = [0, 28, 56, 124, 152, 180, 208, 236, 304, 332];
  traceAngles.forEach((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const r0 = 160;
    const r1 = 285 + (idx % 3) * 45;
    const x0 = cx + Math.cos(rad) * r0;
    const y0 = cy + Math.sin(rad) * r0;
    const xm = cx + Math.cos(rad) * ((r0 + r1) * 0.55);
    const ym = cy + Math.sin(rad) * ((r0 + r1) * 0.55);
    const x1 = cx + Math.cos(rad + 0.08) * r1;
    const y1 = cy + Math.sin(rad + 0.08) * r1;

    const strokeHex = idx % 2 === 0 ? '#22d3ee' : '#8b5cf6';
    pCtx.strokeStyle = isDark ? `${strokeHex}55` : `${strokeHex}88`;
    pCtx.lineWidth = 2;
    pCtx.beginPath();
    pCtx.moveTo(x0, y0);
    pCtx.lineTo(xm, ym);
    pCtx.lineTo(x1, y1);
    pCtx.stroke();

    eCtx.strokeStyle = idx % 2 === 0 ? '#164e63' : '#4c1d95';
    eCtx.lineWidth = 1.8;
    eCtx.beginPath();
    eCtx.moveTo(x0, y0);
    eCtx.lineTo(xm, ym);
    eCtx.lineTo(x1, y1);
    eCtx.stroke();

    pCtx.fillStyle = strokeHex;
    pCtx.beginPath();
    pCtx.arc(x1, y1, 4, 0, Math.PI * 2);
    pCtx.fill();
  });

  // Technical engraved silkscreen labels on motherboard rim
  pCtx.font = '600 13px monospace';
  pCtx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.38)' : 'rgba(30, 41, 59, 0.48)';
  pCtx.fillText('DEPTRUST // CORE-09', 96, 86);
  pCtx.fillText('STATIC-AST · OSV-SYNC', 748, 86);
  pCtx.fillText('SFP+ OPTICAL BACKPLANE', 96, 944);
  pCtx.fillText('NO-EXEC ISOLATION', 776, 944);

  const backplaneMap = new CanvasTexture(pcbCanvas);
  backplaneMap.colorSpace = SRGBColorSpace;
  const backplaneEmissive = new CanvasTexture(emCanvas);

  // 3. Miniature internal PCB substrate for inside each dependency cartridge
  const modCanvas = document.createElement('canvas');
  modCanvas.width = 256;
  modCanvas.height = 128;
  const mCtx = modCanvas.getContext('2d');
  mCtx.fillStyle = '#090d16';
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

  return {
    brushedMap,
    backplaneMap,
    backplaneEmissive,
    modulePcbMap,
    dispose() {
      brushedMap.dispose();
      backplaneMap.dispose();
      backplaneEmissive.dispose();
      modulePcbMap.dispose();
    },
  };
}

/**
 * Builds the central machined cybersecurity processor unit + recessed internal circuitry chamber.
 */
export function buildCentralSecurityCore({ rootGroup, textures, mats, isDark, disposableGeos, disposableMats }) {
  const coreGroup = new Group();
  coreGroup.position.set(0, 0.08, 0);
  rootGroup.add(coreGroup);

  // A. Precision Motherboard Backplane Plinth
  const deckGeo = new CylinderGeometry(3.45, 3.62, 0.08, 8);
  const deckMat = new MeshStandardMaterial({
    color: isDark ? 0x161b2e : 0x94a3b8,
    metalness: 0.72,
    roughness: 0.4,
  });
  const deckRim = new Mesh(deckGeo, deckMat);
  deckRim.position.y = -0.32;
  deckRim.rotation.y = Math.PI / 8;
  coreGroup.add(deckRim);

  const waferBackplaneGeo = new CylinderGeometry(3.32, 3.32, 0.025, 32);
  const waferBackplaneMat = new MeshStandardMaterial({
    map: textures.backplaneMap,
    emissiveMap: textures.backplaneEmissive,
    emissive: new Color(0xffffff),
    emissiveIntensity: isDark ? 0.9 : 0.35,
    metalness: 0.45,
    roughness: 0.55,
  });
  const waferDeck = new Mesh(waferBackplaneGeo, waferBackplaneMat);
  waferDeck.position.y = -0.27;
  coreGroup.add(waferDeck);

  // Soft dark studio contact shadow apron fading radially
  const apronGeo = new PlaneGeometry(10.5, 9.5);
  const apronMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uGlow: { value: new Color(isDark ? 0x4c1d95 : 0x64748b) },
      uOpacity: { value: isDark ? 0.38 : 0.16 },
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float mask = smoothstep(0.92, 0.18, d);
        gl_FragColor = vec4(uGlow * 0.6, mask * uOpacity);
      }
    `,
  });
  const apron = new Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.355;
  coreGroup.add(apron);

  // B. Central Octagonal Gunmetal Processor Housing (ExtrudeGeometry with real bevels!)
  const housingShape = createChamferRectShape(0.86, 0.86, 0.28);
  const housingGeo = new ExtrudeGeometry(housingShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  housingGeo.rotateX(Math.PI / 2);
  housingGeo.translate(0, 0.14, 0);

  const housingMesh = new Mesh(housingGeo, mats.gunmetal);
  coreGroup.add(housingMesh);

  // Upper Titanium Armor Crown Plate with circular bore bezel
  const topCrownShape = createChamferRectShape(0.68, 0.68, 0.22);
  const topCrownGeo = new ExtrudeGeometry(topCrownShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  topCrownGeo.rotateX(Math.PI / 2);
  topCrownGeo.translate(0, 0.23, 0);
  const topCrown = new Mesh(topCrownGeo, mats.titanium);
  coreGroup.add(topCrown);

  // C. Instanced Precision CNC Heat-Dissipation Fins (16 blades along diagonal cooling flanks)
  const finGeo = new BoxGeometry(0.036, 0.19, 0.21);
  const finCount = 16;
  const finInstanced = new InstancedMesh(finGeo, mats.gunmetal, finCount);
  const dummy = new Object3D();
  for (let i = 0; i < finCount; i += 1) {
    const side = i < 8 ? -1 : 1;
    const localIdx = i % 8;
    const offset = -0.45 + localIdx * (0.9 / 7);
    dummy.position.set(side * 0.91, 0.02, offset);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    finInstanced.setMatrixAt(i, dummy.matrix);
  }
  finInstanced.instanceMatrix.needsUpdate = true;
  coreGroup.add(finInstanced);

  // Subtle illuminated thermal exhaust accents on front/rear chassis bevels
  const accentVentGeo = new BoxGeometry(0.46, 0.022, 0.024);
  const accentVentMat = new MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  [-0.86, 0.86].forEach((vz) => {
    const vent = new Mesh(accentVentGeo, accentVentMat);
    vent.position.set(0, 0.04, vz);
    coreGroup.add(vent);
  });

  // 4 Machined Corner Titanium Fastener Bolts on top armor plate
  const boltGeo = new CylinderGeometry(0.032, 0.032, 0.05, 6);
  const boltInstanced = new InstancedMesh(boltGeo, mats.chromeAccent, 4);
  [
    [-0.52, 0.25, -0.52],
    [0.52, 0.25, -0.52],
    [-0.52, 0.25, 0.52],
    [0.52, 0.25, 0.52],
  ].forEach(([bx, by, bz], idx) => {
    dummy.position.set(bx, by, bz);
    dummy.updateMatrix();
    boltInstanced.setMatrixAt(idx, dummy.matrix);
  });
  boltInstanced.instanceMatrix.needsUpdate = true;
  coreGroup.add(boltInstanced);

  // D. Recessed Internal Energy-Processing Chamber + Slotted Rotors
  const wellBezelGeo = new TorusGeometry(0.47, 0.04, 16, 48);
  const wellBezel = new Mesh(wellBezelGeo, mats.titanium);
  wellBezel.rotation.x = Math.PI / 2;
  wellBezel.position.y = 0.245;
  coreGroup.add(wellBezel);

  // Deep anodized cavity floor
  const cavityGeo = new CylinderGeometry(0.45, 0.45, 0.04, 36);
  const cavityMat = new MeshStandardMaterial({
    color: 0x04060c,
    metalness: 0.72,
    roughness: 0.5,
  });
  const cavityFloor = new Mesh(cavityGeo, cavityMat);
  cavityFloor.position.y = 0.145;
  coreGroup.add(cavityFloor);

  // Custom GLSL Silicon Core Wafer inside the recessed chamber (sharp circuitry traces visible through sapphire crystal!)
  const siliconGeo = new CylinderGeometry(0.32, 0.32, 0.028, 32);
  const siliconMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulseBoost: { value: 0 },
      uAccent: { value: new Color(0x22d3ee) },
      uBaseColor: { value: new Color(0x7c3aed) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulseBoost;
      uniform vec3 uAccent;
      uniform vec3 uBaseColor;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vec2 p = vPos.xz * 4.2;
        float r = length(p);
        float traceX = smoothstep(0.055, 0.008, abs(fract(p.x * 2.8) - 0.5));
        float traceY = smoothstep(0.055, 0.008, abs(fract(p.y * 2.8) - 0.5));
        float diag = smoothstep(0.05, 0.008, abs(fract((p.x + p.y) * 2.0) - 0.5));
        float bus = max(max(traceX, traceY), diag * 0.7);
        float pulse = 0.55 + 0.45 * sin(r * 6.0 - uTime * 2.8);
        float ringWave = smoothstep(0.14, 0.0, abs(fract(r * 0.9 - uTime * 0.45) - 0.5));
        float hub = smoothstep(0.38, 0.1, r);
        vec3 baseSubstrate = vec3(0.03, 0.04, 0.09);
        vec3 circuitCol = mix(uBaseColor, uAccent, pulse * 0.8 + hub * 0.4);
        vec3 col = baseSubstrate + circuitCol * (bus * (0.85 + uPulseBoost * 0.7) + ringWave * 0.65 + hub * 0.75);
        gl_FragColor = vec4(col * (1.05 + uPulseBoost * 0.5), 1.0);
      }
    `,
  });
  const siliconWafer = new Mesh(siliconGeo, siliconMat);
  siliconWafer.position.y = 0.176;
  coreGroup.add(siliconWafer);

  // Counter-rotating Mechanical Encoder Rings inside the aperture
  const rotorOuterGroup = new Group();
  rotorOuterGroup.position.y = 0.205;
  coreGroup.add(rotorOuterGroup);

  const rotorTrackGeo = new RingGeometry(0.34, 0.41, 36);
  rotorTrackGeo.rotateX(-Math.PI / 2);
  const rotorTrack = new Mesh(rotorTrackGeo, mats.gunmetal);
  rotorOuterGroup.add(rotorTrack);

  const toothGeo = new BoxGeometry(0.034, 0.028, 0.068);
  const toothInstanced = new InstancedMesh(toothGeo, mats.chromeAccent, 12);
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 0.375, 0.01, Math.sin(ang) * 0.375);
    dummy.rotation.set(0, -ang + Math.PI / 2, 0);
    dummy.updateMatrix();
    toothInstanced.setMatrixAt(i, dummy.matrix);
  }
  toothInstanced.instanceMatrix.needsUpdate = true;
  rotorOuterGroup.add(toothInstanced);

  const rotorInnerRingGeo = new TorusGeometry(0.27, 0.014, 10, 42);
  rotorInnerRingGeo.rotateX(Math.PI / 2);
  const rotorInnerMat = new MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.25,
    metalness: 0.75,
    roughness: 0.22,
  });
  const rotorInner = new Mesh(rotorInnerRingGeo, rotorInnerMat);
  rotorInner.position.y = 0.212;
  coreGroup.add(rotorInner);

  // Precision-cut Anti-Reflective Sapphire Observation Glass Window (clear view of internal rotor & circuits!)
  const lensGeo = new CylinderGeometry(0.435, 0.445, 0.016, 48);
  const lensMat = new MeshPhysicalMaterial({
    color: 0x0f172a,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    roughness: 0.05,
    metalness: 0.12,
    envMapIntensity: 0.55,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const lensPanel = new Mesh(lensGeo, lensMat);
  lensPanel.position.y = 0.252;
  coreGroup.add(lensPanel);

  // 4 Flush Titanium Glass Clamps locking the viewport
  const clampGeo = new BoxGeometry(0.085, 0.03, 0.036);
  const clampInst = new InstancedMesh(clampGeo, mats.chromeAccent, 4);
  for (let c = 0; c < 4; c += 1) {
    const a = (c * Math.PI) / 2 + Math.PI / 4;
    dummy.position.set(Math.cos(a) * 0.45, 0.268, Math.sin(a) * 0.45);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    clampInst.setMatrixAt(c, dummy.matrix);
  }
  clampInst.instanceMatrix.needsUpdate = true;
  coreGroup.add(clampInst);

  disposableGeos.push(
    deckGeo,
    waferBackplaneGeo,
    apronGeo,
    housingGeo,
    topCrownGeo,
    finGeo,
    accentVentGeo,
    boltGeo,
    wellBezelGeo,
    cavityGeo,
    siliconGeo,
    rotorTrackGeo,
    toothGeo,
    rotorInnerRingGeo,
    lensGeo,
    clampGeo
  );
  disposableMats.push(
    deckMat,
    waferBackplaneMat,
    apronMat,
    accentVentMat,
    cavityMat,
    siliconMat,
    rotorInnerMat,
    lensMat
  );

  return {
    coreGroup,
    rotorOuterGroup,
    rotorInner,
    siliconMat,
    waferBackplaneMat,
  };
}

/**
 * Builds one machined SFP+ optical port collar on the central chassis edge + a miniature hardware dependency cartridge + dual-strand fiber pathway.
 */
export function buildDependencyHardwareAssembly({
  node,
  idx,
  rootGroup,
  mats,
  isDark,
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
  // Subtle ergonomic tilt toward camera
  modGroup.rotation.y = sideSign * -0.14;
  modGroup.userData = { nodeId: node.id, basePos: [mx, my, mz] };
  rootGroup.add(modGroup);

  const hitBody = new Mesh(sharedGeos.modBodyGeo, mats.modHousing);
  hitBody.userData = { nodeId: node.id };
  modGroup.add(hitBody);
  clickableMeshes.push(hitBody);

  // Machined metallic upper deck trim
  const upperTrim = new Mesh(sharedGeos.modTrimGeo, mats.titanium);
  upperTrim.position.y = 0.085;
  modGroup.add(upperTrim);

  // Side heat-sink rails
  [-0.31, 0.31].forEach((rx) => {
    const rail = new Mesh(sharedGeos.modRailGeo, mats.chromeAccent);
    rail.position.set(rx, 0.015, 0);
    modGroup.add(rail);
  });

  // Recessed miniature PCB trace plate + flush beveled glass inspection window
  const innerPcb = new Mesh(sharedGeos.modPcbGeo, mats.modPcb);
  innerPcb.position.set(-0.04, 0.114, 0);
  innerPcb.rotation.x = -Math.PI / 2;
  modGroup.add(innerPcb);

  const modWindow = new Mesh(sharedGeos.modWindowGeo, mats.modGlass);
  modWindow.position.set(-0.04, 0.124, 0);
  modGroup.add(modWindow);

  // Illuminated LED status bar on module top right edge (strict semantic status color)
  const statusMat = new MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.3,
  });
  const statusBar = new Mesh(sharedGeos.statusBarGeo, statusMat);
  statusBar.position.set(0.18, 0.128, 0);
  modGroup.add(statusBar);

  // Module-side Optical Transceiver Socket Collar pointing toward core
  const modSocketX = mx >= 0 ? -0.34 : 0.34;
  const modSocket = new Mesh(sharedGeos.socketHousingGeo, mats.chromeAccent);
  modSocket.position.set(modSocketX, 0.02, 0);
  modGroup.add(modSocket);

  // 2. Core-side Optical Port Housing & Reactive LED Collar
  const portDir = new Vector3(mx, 0, mz).normalize();
  const portCenter = portDir.clone().multiplyScalar(0.92);
  portCenter.y = 0.04;

  const portGroup = new Group();
  portGroup.position.copy(portCenter);
  portGroup.lookAt(mx, 0.04, mz);
  rootGroup.add(portGroup);

  const portCage = new Mesh(sharedGeos.portCageGeo, mats.chromeAccent);
  portGroup.add(portCage);

  const portLedMat = new MeshStandardMaterial({
    color: node.colorHex,
    emissive: node.colorHex,
    emissiveIntensity: 0.42,
    roughness: 0.2,
    metalness: 0.35,
  });
  const portLed = new Mesh(sharedGeos.portLedGeo, portLedMat);
  portLed.position.set(0, 0.042, 0.04);
  portGroup.add(portLed);
  portLeds.set(node.id, portLedMat);

  // 3. Multi-Strand Optical-Fiber Conduit Path (Core Port -> Backplane Channel -> Module Socket)
  const startPt = portCenter.clone().add(portDir.clone().multiplyScalar(0.1));
  const endWorld = new Vector3(mx + modSocketX * 0.95, my + 0.02, mz);

  // Mid-waypoints route nicely along the backplane instead of floating like planet spokes
  const midA = startPt
    .clone()
    .lerp(endWorld, 0.32)
    .add(new Vector3(0, -0.18, sideSign * 0.18));
  const midB = startPt
    .clone()
    .lerp(endWorld, 0.7)
    .add(new Vector3(0, -0.14, -sideSign * 0.08));

  const mainCurve = new CatmullRomCurve3([startPt, midA, midB, endWorld]);

  // Outer smoke translucent jacket
  const outerTubeGeo = new TubeGeometry(mainCurve, 34, 0.032, 8, false);
  const outerTubeMat = new MeshPhysicalMaterial({
    color: isDark ? 0x1e293b : 0x64748b,
    roughness: 0.25,
    metalness: 0.15,
    clearcoat: 0.85,
    transparent: true,
    opacity: isDark ? 0.45 : 0.42,
  });
  const outerTube = new Mesh(outerTubeGeo, outerTubeMat);
  rootGroup.add(outerTube);

  // Inner bright semantic optical fiber strand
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

  // Parallel thin secondary micro-strand offset along +0.026 Y
  const auxPts = mainCurve.getPoints(12).map((p, pIdx) =>
    p.clone().add(new Vector3(0, pIdx === 0 || pIdx === 12 ? 0.02 : 0.034, 0.022))
  );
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

  // Directional Optical Light Packet (aligned along curve tangent toward intelligence core)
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
export function buildStudioAtmosphere({ scene, isDark, disposableGeos, disposableMats }) {
  // Subtle circular dust motes catching light above the optical deck
  const count = 88;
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
    uniforms: {
      uOpacity: { value: isDark ? 0.48 : 0.2 },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(24.0 / -mv.z, 1.5, 4.5);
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

  // Subtle localized volumetric beam haze behind core (2 ultra-soft Gaussian shaders)
  const beamGeo = new PlaneGeometry(3.6, 4.8);
  const beamMatA = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(isDark ? 0x7c3aed : 0x8b5cf6) },
      uStrength: { value: isDark ? 0.085 : 0.03 },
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
  beamMatB.uniforms.uColor.value = new Color(isDark ? 0x22d3ee : 0x0ea5e9);
  beamMatB.uniforms.uStrength.value = isDark ? 0.065 : 0.025;
  const beamB = new Mesh(beamGeo, beamMatB);
  beamB.position.set(0.85, 1.35, -1.5);
  beamB.rotation.z = 0.24;
  scene.add(beamB);

  disposableGeos.push(dustGeo, beamGeo);
  disposableMats.push(dustMat, beamMatA, beamMatB);

  return { dust, beamA, beamB };
}

/**
 * Helper to orient an elongated packet mesh along a curve tangent.
 */
const _tmpPos = new Vector3();
const _tmpTan = new Vector3();
const _upAxis = new Vector3(0, 1, 0);
const _lookMat = new Matrix4();
export function alignPacketAlongCurve(mesh, curve, t) {
  curve.getPointAt(t, _tmpPos);
  curve.getTangentAt(t, _tmpTan);
  mesh.position.copy(_tmpPos);
  mesh.quaternion.setFromUnitVectors(_upAxis, _tmpTan.normalize());
  void _lookMat;
}
