import { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Clock,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  QuadraticBezierCurve3,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export default function HeroDependencyScene3D({
  nodes,
  selectedId,
  hoveredId,
  onSelectNode,
  onHoverNode,
  isDark,
  onUnavailable,
}) {
  const mountRef = useRef(null);
  const labelLayerRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  const hoveredIdRef = useRef(hoveredId);
  const onSelectRef = useRef(onSelectNode);
  const onHoverRef = useRef(onHoverNode);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    onSelectRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    onHoverRef.current = onHoverNode;
  }, [onHoverNode]);

  useEffect(() => {
    const container = mountRef.current;
    const labelLayer = labelLayerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailable?.(true);
      return undefined;
    }

    const rawDpr = window.devicePixelRatio || 1;
    const width = container.clientWidth || 580;
    const height = container.clientHeight || 390;
    const dpr = Math.min(rawDpr, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.12 : 1.0;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const aspect = width / height;
    const camera = new PerspectiveCamera(37, aspect, 0.1, 80);
    camera.position.set(0, 0.25, aspect < 1 ? 8.8 : 7.0);

    // Metallic titanium & glass studio reflections via RoomEnvironment PMREM
    let envTarget = null;
    try {
      const pmrem = new PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = isDark ? 0.78 : 0.92;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Optional reflection fallback on restricted contexts
    }

    const ambient = new AmbientLight(0xffffff, isDark ? 0.55 : 0.9);
    scene.add(ambient);

    const keyLight = new DirectionalLight(isDark ? 0xe2e8f0 : 0xffffff, 1.65);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const violetLight = new PointLight(0x8b5cf6, 2.1, 18);
    violetLight.position.set(-3.8, 2.2, 3.2);
    scene.add(violetLight);

    const cyanLight = new PointLight(0x22d3ee, 1.6, 18);
    cyanLight.position.set(3.8, -2.5, 3.0);
    scene.add(cyanLight);

    const rootGroup = new Group();
    scene.add(rootGroup);

    // Restrained ambient atmospheric dust (96 points)
    const particleCount = 96;
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 10.5;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 7.0;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5.2 - 1.2;
      const isCyan = i % 3 === 0;
      pColors[i * 3] = isCyan ? 0.25 : 0.68;
      pColors[i * 3 + 1] = isCyan ? 0.85 : 0.62;
      pColors[i * 3 + 2] = 0.98;
    }
    const particleGeo = new BufferGeometry();
    particleGeo.setAttribute('position', new Float32BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new Float32BufferAttribute(pColors, 3));
    const particleMat = new PointsMaterial({
      size: 0.028,
      vertexColors: true,
      transparent: true,
      opacity: isDark ? 0.42 : 0.24,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const particles = new Points(particleGeo, particleMat);
    scene.add(particles);

    // 1. Inner Quantum Circuitry Chamber (Custom GLSL Shader)
    const circuitGeo = new SphereGeometry(0.46, 36, 36);
    const circuitMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new Color(isDark ? 0x8b5cf6 : 0x6d28d9) },
        uColorB: { value: new Color(0x22d3ee) },
      },
      vertexShader: `
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vPos = position;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec3 nPos = normalize(vPos);
          float traceX = abs(fract(nPos.x * 6.0) - 0.5);
          float traceY = abs(fract(nPos.y * 6.0) - 0.5);
          float traceZ = abs(fract(nPos.z * 6.0) - 0.5);
          float grid = smoothstep(0.06, 0.0, min(traceX, min(traceY, traceZ)));
          float pulse = 0.55 + 0.45 * sin(nPos.y * 10.0 - uTime * 3.2);
          float fresnel = pow(1.0 - max(dot(normalize(vView), vNormal), 0.0), 2.4);
          vec3 col = mix(uColorA * 0.45, uColorB * 1.4, grid * pulse + fresnel * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const circuitCore = new Mesh(circuitGeo, circuitMat);
    rootGroup.add(circuitCore);

    // 2. Machined Brushed Titanium Chassis (Stator Rings + 6 Radial Sensor Fins)
    const titaniumMat = new MeshStandardMaterial({
      color: isDark ? 0x94a3b8 : 0x475569,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 1.45,
    });
    const chassisGroup = new Group();
    rootGroup.add(chassisGroup);

    const statorGeo = new TorusGeometry(0.66, 0.026, 14, 72);
    const statorA = new Mesh(statorGeo, titaniumMat);
    statorA.rotation.x = Math.PI / 2;
    chassisGroup.add(statorA);

    const statorB = new Mesh(statorGeo, titaniumMat);
    statorB.rotation.y = Math.PI / 2;
    chassisGroup.add(statorB);

    const finGeo = new BoxGeometry(0.065, 0.14, 0.18);
    for (let f = 0; f < 6; f += 1) {
      const fin = new Mesh(finGeo, titaniumMat);
      const ang = (f / 6) * Math.PI * 2;
      fin.position.set(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68);
      fin.rotation.y = -ang + Math.PI / 2;
      chassisGroup.add(fin);
    }

    // 3. Refractive Glass Containment Chamber + Architectural Silver Wireframe
    const glassShellGeo = new IcosahedronGeometry(0.92, 1);
    const glassShellMat = new MeshPhysicalMaterial({
      color: isDark ? 0xa78bfa : 0x7c3aed,
      transmission: 0.58,
      thickness: 1.1,
      ior: 1.54,
      iridescence: 0.72,
      iridescenceIOR: 1.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: isDark ? 0.62 : 0.72,
    });
    const glassShell = new Mesh(glassShellGeo, glassShellMat);
    rootGroup.add(glassShell);

    const shellWireGeo = new EdgesGeometry(glassShellGeo);
    const shellWireMat = new LineBasicMaterial({
      color: isDark ? 0xc4b5fd : 0x5b21b6,
      transparent: true,
      opacity: 0.42,
    });
    const shellWire = new LineSegments(shellWireGeo, shellWireMat);
    glassShell.add(shellWire);

    // 4. Outer Telemetry Gyroscopes & Fresnel Atmospheric Halo
    const outerGimbalGeo = new TorusGeometry(1.42, 0.01, 12, 96);
    const outerGimbalMat = new MeshBasicMaterial({
      color: isDark ? 0xa78bfa : 0x6d28d9,
      transparent: true,
      opacity: 0.36,
    });
    const outerGimbal = new Mesh(outerGimbalGeo, outerGimbalMat);
    outerGimbal.rotation.x = Math.PI / 2.35;
    outerGimbal.rotation.y = 0.28;
    rootGroup.add(outerGimbal);

    const haloGeo = new SphereGeometry(1.18, 28, 28);
    const haloMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: new Color(isDark ? 0x7c3aed : 0x6d28d9) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float fresnel = pow(1.0 - max(dot(normalize(vView), vNormal), 0.0), 3.4);
          float wave = 0.8 + 0.2 * sin(uTime * 1.5);
          gl_FragColor = vec4(uColor, fresnel * 0.34 * wave);
        }
      `,
    });
    const haloMesh = new Mesh(haloGeo, haloMat);
    rootGroup.add(haloMesh);

    const disposableGeos = [
      particleGeo,
      circuitGeo,
      statorGeo,
      finGeo,
      glassShellGeo,
      shellWireGeo,
      outerGimbalGeo,
      haloGeo,
    ];
    const disposableMats = [
      particleMat,
      circuitMat,
      titaniumMat,
      glassShellMat,
      shellWireMat,
      outerGimbalMat,
      haloMat,
    ];

    // 5. Hexagonal Package Capsule Nodes + Curved Fiber-Optic Conduits
    const clickableMeshes = [];
    const conduitMeshes = [];
    const pulsePackets = [];
    const hexBodyGeo = new CylinderGeometry(0.16, 0.16, 0.24, 6);
    const hexCapGeo = new CylinderGeometry(0.19, 0.19, 0.036, 6);
    const hexCageGeo = new EdgesGeometry(new CylinderGeometry(0.21, 0.21, 0.29, 6));
    const nodeRingGeo = new TorusGeometry(0.32, 0.007, 8, 42);
    const pulseGeo = new SphereGeometry(0.045, 10, 10);
    disposableGeos.push(hexBodyGeo, hexCapGeo, hexCageGeo, nodeRingGeo, pulseGeo);

    nodes.forEach((node, idx) => {
      const capsuleGroup = new Group();
      capsuleGroup.position.set(node.pos[0], node.pos[1], node.pos[2]);

      const coreGlowMat = new MeshPhysicalMaterial({
        color: node.colorHex,
        roughness: 0.18,
        metalness: 0.25,
        clearcoat: 1.0,
        emissive: node.colorHex,
        emissiveIntensity: 0.35,
      });
      const bodyMesh = new Mesh(hexBodyGeo, coreGlowMat);
      bodyMesh.userData = { nodeId: node.id };
      capsuleGroup.add(bodyMesh);
      clickableMeshes.push(bodyMesh);

      const topCap = new Mesh(hexCapGeo, titaniumMat);
      topCap.position.y = 0.135;
      capsuleGroup.add(topCap);

      const bottomCap = new Mesh(hexCapGeo, titaniumMat);
      bottomCap.position.y = -0.135;
      capsuleGroup.add(bottomCap);

      const cageMat = new LineBasicMaterial({
        color: isDark ? 0xf1f5f9 : 0x1e293b,
        transparent: true,
        opacity: 0.38,
      });
      const cage = new LineSegments(hexCageGeo, cageMat);
      capsuleGroup.add(cage);

      const ringMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.42,
      });
      const nodeRing = new Mesh(nodeRingGeo, ringMat);
      nodeRing.rotation.x = Math.PI / 2.25;
      capsuleGroup.add(nodeRing);

      capsuleGroup.userData = {
        nodeId: node.id,
        basePos: [...node.pos],
        bodyMesh,
        nodeRing,
      };
      rootGroup.add(capsuleGroup);

      // Curved Optical-Fiber Tube Conduit
      const startVec = new Vector3(0, 0, 0);
      const endVec = new Vector3(node.pos[0], node.pos[1], node.pos[2]);
      const midVec = new Vector3(
        node.pos[0] * 0.5,
        node.pos[1] * 0.5 + (idx % 2 === 0 ? 0.34 : -0.32),
        node.pos[2] * 0.5 + 0.35
      );
      const curve = new QuadraticBezierCurve3(startVec, midVec, endVec);
      const tubeGeo = new TubeGeometry(curve, 24, 0.011, 6, false);
      const tubeMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: isDark ? 0.36 : 0.46,
      });
      const conduit = new Mesh(tubeGeo, tubeMat);
      conduit.userData = { nodeId: node.id };
      rootGroup.add(conduit);
      conduitMeshes.push(conduit);

      const pulseMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.92,
        blending: AdditiveBlending,
      });
      const pulse = new Mesh(pulseGeo, pulseMat);
      pulse.userData = { nodeId: node.id, offset: idx * 0.17, curve };
      rootGroup.add(pulse);
      pulsePackets.push(pulse);

      disposableGeos.push(tubeGeo);
      disposableMats.push(coreGlowMat, cageMat, ringMat, tubeMat, pulseMat);
    });

    // Optional Lightweight Selective Bloom on Desktop (auto-disables if slow)
    const highTierDesktop =
      width >= 480 &&
      Number.isInteger(rawDpr) &&
      (typeof navigator === 'undefined' || !navigator.hardwareConcurrency || navigator.hardwareConcurrency >= 4);
    let composer = null;
    let bloomPass = null;
    let useBloom = false;
    if (highTierDesktop) {
      try {
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(1);
        composer.setSize(width, height);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.28, 0.42, 0.78);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        useBloom = true;
      } catch {
        useBloom = false;
      }
    }

    const raycaster = new Raycaster();
    const pointer = new Vector2(0, 0);
    let targetRotX = 0.04;
    let targetRotY = -0.05;
    let isVisible = true;
    let rafId = 0;
    let slowFrameCount = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetRotY = nx * 0.22;
      targetRotX = -ny * 0.13;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.nodeId : null;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId !== hoveredIdRef.current) {
        onHoverRef.current?.(hitId);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIdRef.current) onHoverRef.current?.(null);
    };

    const onClick = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId;
        if (hitId) onSelectRef.current?.(hitId);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);
    const onContextLost = (event) => {
      event.preventDefault();
      onUnavailable?.(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 580;
      const h = container.clientHeight || 390;
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.position.z = nextAspect < 1 ? 8.8 : 7.0;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const clock = new Clock();
    const scaleTarget = new Vector3();
    const projVec = new Vector3();
    const chipEls = new Map();
    if (labelLayer) {
      labelLayer.querySelectorAll('[data-node-chip]').forEach((el) => {
        chipEls.set(el.getAttribute('data-node-chip'), el);
      });
    }

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      const t0 = performance.now();
      const elapsed = clock.getElapsedTime();
      const cw = container.clientWidth || 580;
      const ch = container.clientHeight || 390;

      circuitMat.uniforms.uTime.value = elapsed;
      haloMat.uniforms.uTime.value = elapsed;
      particles.rotation.y = elapsed * 0.022;

      rootGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.22) * 0.08 - rootGroup.rotation.y) * 0.05;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;

      chassisGroup.rotation.y = elapsed * 0.28;
      chassisGroup.rotation.z = Math.sin(elapsed * 0.4) * 0.14;
      glassShell.rotation.y = -elapsed * 0.18;
      glassShell.rotation.x = elapsed * 0.1;
      outerGimbal.rotation.z = elapsed * 0.16;

      const activeFocusId = hoveredIdRef.current || selectedIdRef.current;

      clickableMeshes.forEach((bodyMesh, idx) => {
        const grp = bodyMesh.parent;
        const [bx, by, bz] = grp.userData.basePos;
        grp.position.y = by + Math.sin(elapsed * 1.15 + idx * 1.35) * 0.065;
        grp.position.x = bx;
        grp.position.z = bz;
        grp.rotation.y = elapsed * 0.45 + idx;

        const isFocused = grp.userData.nodeId === activeFocusId;
        const targetScale = isFocused ? 1.28 : 1.0;
        scaleTarget.set(targetScale, targetScale, targetScale);
        grp.scale.lerp(scaleTarget, 0.14);
        bodyMesh.material.emissiveIntensity = isFocused ? 0.72 + Math.sin(elapsed * 4) * 0.16 : 0.28;
        grp.userData.nodeRing.rotation.z = elapsed * (isFocused ? 1.3 : 0.35);
        grp.userData.nodeRing.material.opacity = isFocused ? 0.92 : 0.34;

        const chipEl = chipEls.get(grp.userData.nodeId);
        if (chipEl) {
          grp.getWorldPosition(projVec);
          projVec.project(camera);
          const px = Math.max(54, Math.min(cw - 54, (projVec.x * 0.5 + 0.5) * cw));
          const py = Math.max(20, Math.min(ch - 26, (-projVec.y * 0.5 + 0.5) * ch + 26));
          chipEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, 0)`;
          chipEl.style.opacity = projVec.z < 1 ? '1' : '0';
        }
      });

      pulsePackets.forEach((pulse) => {
        const isFocused = pulse.userData.nodeId === activeFocusId;
        const speed = isFocused ? 0.65 : 0.26;
        const t = 1 - ((elapsed * speed + pulse.userData.offset) % 1);
        pulse.userData.curve.getPoint(t, pulse.position);
        pulse.material.opacity = isFocused ? 0.98 : 0.48;
        const s = isFocused ? 1.45 : 0.85;
        pulse.scale.set(s, s, s);
      });

      conduitMeshes.forEach((conduit) => {
        const isFocused = conduit.userData.nodeId === activeFocusId;
        conduit.material.opacity = isFocused ? 0.9 : isDark ? 0.24 : 0.34;
      });

      if (useBloom && composer) {
        composer.render();
        const frameMs = performance.now() - t0;
        if (frameMs > 34) {
          slowFrameCount += 1;
          if (slowFrameCount > 24) useBloom = false;
        } else {
          slowFrameCount = Math.max(0, slowFrameCount - 1);
        }
      } else {
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      bloomPass?.dispose?.();
      composer?.dispose?.();
      envTarget?.dispose?.();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [nodes, isDark, onUnavailable]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <div
        ref={mountRef}
        role="img"
        className="h-full w-full"
        aria-label="Interactive 3D dependency network visualization"
      />
      <div
        ref={labelLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {nodes.map((node) => {
          const active = node.id === (hoveredId || selectedId);
          return (
            <button
              key={node.id}
              type="button"
              tabIndex={-1}
              data-node-chip={node.id}
              onMouseEnter={() => onHoverRef.current?.(node.id)}
              onMouseLeave={() => onHoverRef.current?.(null)}
              onClick={() => onSelectRef.current?.(node.id)}
              className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] backdrop-blur-md transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] font-semibold shadow-lg'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)]/78 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {node.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
