import { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  CapsuleGeometry,
  Clock,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  Group,
  HemisphereLight,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  PerspectiveCamera,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  alignPacketAlongCurve,
  buildCentralSecurityCore,
  buildDependencyHardwareAssembly,
  buildStudioAtmosphere,
  createChamferRectShape,
  createHardwareTextures,
} from './scene3dHardware';

/**
 * Photorealistic Industrial 3D Security Processor Engine & Optical-Fiber Backplane.
 * Features brushed titanium & dark gunmetal machined hardware, internal GLSL silicon
 * circuitry behind beveled observation glass, 6 miniature hardware dependency cartridges,
 * dual-strand optical fiber conduits, studio 3-point + violet/cyan rim lighting,
 * adaptive FPS post-processing, and DOM-projected accessible node chips.
 */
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
  const pulseSurgeRef = useRef(0);

  useEffect(() => {
    if (selectedIdRef.current !== selectedId) {
      // Trigger brief internal silicon circuitry & core illumination surge on selection
      pulseSurgeRef.current = 1.0;
    }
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
    const height = container.clientHeight || 330;
    const dpr = Math.min(rawDpr, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.08 : 1.02;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.fog = new FogExp2(0x060813, 0.042);

    const aspect = width / height;
    const camera = new PerspectiveCamera(34, aspect, 0.1, 80);
    const computeCameraZ = (nextAspect) => (nextAspect < 1.05 ? 6.85 : 5.55);
    const baseCamY = 3.05;
    const baseCamX = 0.06;
    camera.position.set(baseCamX, baseCamY, computeCameraZ(aspect));
    camera.lookAt(0, -0.05, 0.12);

    // Physical Studio Reflection Environment via PMREM + RoomEnvironment
    let envTarget = null;
    try {
      const pmrem = new PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.045);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = isDark ? 0.58 : 0.65;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Optional reflection fallback on restricted WebGL contexts
    }

    // 3-Point Studio Product Lighting + Localized Violet & Cyan Rim Kick
    const hemi = new HemisphereLight(0xe2e8f0, 0x090d1a, 0.45);
    scene.add(hemi);

    const ambient = new AmbientLight(0xffffff, 0.24);
    scene.add(ambient);

    const keyLight = new DirectionalLight(0xf8fafc, 1.38);
    keyLight.position.set(-4.2, 6.8, 4.4);
    scene.add(keyLight);

    const fillLight = new DirectionalLight(0x94a3b8, 0.72);
    fillLight.position.set(4.8, 3.6, 3.2);
    scene.add(fillLight);

    const violetRim = new PointLight(0x8b5cf6, 2.8, 14);
    violetRim.position.set(-3.4, 1.9, -2.6);
    scene.add(violetRim);

    const cyanRim = new PointLight(0x22d3ee, 2.4, 14);
    cyanRim.position.set(3.4, 1.8, -2.4);
    scene.add(cyanRim);

    const chamberGlow = new PointLight(0x38bdf8, 1.9, 4.5);
    chamberGlow.position.set(0, 0.55, 0);
    scene.add(chamberGlow);

    const rootGroup = new Group();
    scene.add(rootGroup);

    const disposableGeos = [];
    const disposableMats = [];
    const textures = createHardwareTextures(true);

    // Shared Hardware PBR Materials
    const mats = {
      gunmetal: new MeshStandardMaterial({
        color: 0x1a2030,
        metalness: 0.9,
        roughness: 0.34,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.85,
      }),
      titanium: new MeshStandardMaterial({
        color: 0x56647a,
        metalness: 0.92,
        roughness: 0.28,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.95,
      }),
      chromeAccent: new MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.94,
        roughness: 0.2,
        envMapIntensity: 1.05,
      }),
      modHousing: new MeshStandardMaterial({
        color: 0x222b40,
        metalness: 0.88,
        roughness: 0.3,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.95,
      }),
      modPcb: new MeshStandardMaterial({
        map: textures.modulePcbMap,
        emissiveMap: textures.modulePcbMap,
        emissive: new Color(0x38bdf8),
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.45,
      }),
      modGlass: new MeshPhysicalMaterial({
        color: 0x1e293b,
        clearcoat: 1.0,
        roughness: 0.06,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    };
    disposableMats.push(
      mats.gunmetal,
      mats.titanium,
      mats.chromeAccent,
      mats.modHousing,
      mats.modPcb,
      mats.modGlass
    );

    // 1. Central Machined Cybersecurity Intelligence Processor & Backplane
    const coreRefs = buildCentralSecurityCore({
      rootGroup,
      textures,
      mats,
      isDark,
      disposableGeos,
      disposableMats,
    });

    // 2. Shared Hardware Module & Optical Conduits Geometries
    const modBodyShape = createChamferRectShape(0.28, 0.2, 0.055);
    const modBodyGeo = new ExtrudeGeometry(modBodyShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    modBodyGeo.rotateX(Math.PI / 2);
    modBodyGeo.translate(0, 0.085, 0);

    const modTrimShape = createChamferRectShape(0.24, 0.16, 0.04);
    const modTrimGeo = new ExtrudeGeometry(modTrimShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 1,
    });
    modTrimGeo.rotateX(Math.PI / 2);

    const sharedGeos = {
      modBodyGeo,
      modTrimGeo,
      modRailGeo: new BoxGeometry(0.036, 0.11, 0.34),
      modPcbGeo: new PlaneGeometry(0.24, 0.2),
      modWindowGeo: new BoxGeometry(0.26, 0.016, 0.22),
      statusBarGeo: new BoxGeometry(0.055, 0.022, 0.24),
      socketHousingGeo: new BoxGeometry(0.11, 0.085, 0.12),
      portCageGeo: new BoxGeometry(0.16, 0.11, 0.18),
      portLedGeo: new BoxGeometry(0.11, 0.022, 0.035),
      packetGeo: new CapsuleGeometry(0.022, 0.085, 4, 8),
    };
    disposableGeos.push(...Object.values(sharedGeos));

    const clickableMeshes = [];
    const conduitEntries = [];
    const pulsePackets = [];
    const portLeds = new Map();

    nodes.forEach((node, idx) => {
      buildDependencyHardwareAssembly({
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
      });
    });

    // 3. Restrained Studio Dust Motes & Subtle Volumetric Light Beams
    const atmos = buildStudioAtmosphere({
      scene,
      isDark: true,
      disposableGeos,
      disposableMats,
    });

    // Adaptive Selective Bloom: active on desktop >=4 cores & integer DPR (safe across browser zooms)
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
        bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.18, 0.34, 0.94);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        useBloom = true;
      } catch {
        useBloom = false;
      }
    }

    const raycaster = new Raycaster();
    const pointer = new Vector2(0, 0);
    let targetYaw = 0.0;
    let targetPitch = 0.0;
    let isVisible = true;
    let rafId = 0;
    let slowFrameCount = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      // Restrained product-studio parallax instead of planetary tumbling
      targetYaw = nx * 0.14;
      targetPitch = -ny * 0.08;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.nodeId : null;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'default';
      if (hitId !== hoveredIdRef.current) {
        onHoverRef.current?.(hitId);
      }
    };

    const onPointerLeave = () => {
      targetYaw = 0;
      targetPitch = 0;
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
      const h = container.clientHeight || 330;
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.position.z = computeCameraZ(nextAspect);
      camera.lookAt(0, -0.05, 0.12);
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
    const projVec = new Vector3();
    const scaleVec = new Vector3();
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
      const ch = container.clientHeight || 330;

      // Decay circuit surge boost smoothly after dependency selection
      pulseSurgeRef.current = Math.max(0, pulseSurgeRef.current - 0.018);
      coreRefs.siliconMat.uniforms.uTime.value = elapsed;
      coreRefs.siliconMat.uniforms.uPulseBoost.value = pulseSurgeRef.current;
      chamberGlow.intensity = (isDark ? 1.8 : 0.9) + pulseSurgeRef.current * 1.4;

      // Smooth counter-rotating internal mechanical processing encoder rings
      coreRefs.rotorOuterGroup.rotation.y = elapsed * 0.28;
      coreRefs.rotorInner.rotation.z = -elapsed * 0.42;

      // Slow cinematic camera breathing + subtle pointer parallax
      const nextAspect = cw / ch;
      const targetCamZ = computeCameraZ(nextAspect) + Math.sin(elapsed * 0.24) * 0.12;
      const targetCamX = baseCamX + targetYaw * 1.15 + Math.sin(elapsed * 0.18) * 0.14;
      const targetCamY = baseCamY + targetPitch * 0.95 + Math.cos(elapsed * 0.21) * 0.08;
      camera.position.x += (targetCamX - camera.position.x) * 0.045;
      camera.position.y += (targetCamY - camera.position.y) * 0.045;
      camera.position.z += (targetCamZ - camera.position.z) * 0.045;
      camera.lookAt(0, -0.05, 0.12);

      // Gentle atmospheric particle drift
      atmos.dust.rotation.y = elapsed * 0.015;

      const activeFocusId = hoveredIdRef.current || selectedIdRef.current;

      // Synchronize hardware modules, status LEDs, central edge ports & projected chips
      conduitEntries.forEach((entry) => {
        const isFocused = entry.nodeId === activeFocusId;
        const targetScale = isFocused ? 1.09 : 1.0;
        scaleVec.set(targetScale, targetScale, targetScale);
        entry.modGroup.scale.lerp(scaleVec, 0.12);

        entry.statusMat.emissiveIntensity = isFocused ? 1.55 + Math.sin(elapsed * 4.5) * 0.25 : 0.62;
        entry.innerMat.emissiveIntensity = isFocused ? 1.45 : 0.42;
        entry.innerMat.opacity = isFocused ? 0.96 : 0.52;
        entry.outerMat.opacity = isFocused ? 0.68 : isDark ? 0.44 : 0.36;
        entry.auxMat.opacity = isFocused ? 0.82 : 0.34;

        const ledMat = portLeds.get(entry.nodeId);
        if (ledMat) {
          ledMat.emissiveIntensity = isFocused ? 1.85 + pulseSurgeRef.current * 0.8 : 0.35;
        }

        const chipEl = chipEls.get(entry.nodeId);
        if (chipEl) {
          entry.modGroup.getWorldPosition(projVec);
          projVec.y += 0.28;
          projVec.project(camera);
          const px = Math.max(58, Math.min(cw - 58, (projVec.x * 0.5 + 0.5) * cw));
          const py = Math.max(16, Math.min(ch - 28, (-projVec.y * 0.5 + 0.5) * ch - 10));
          chipEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
          chipEl.style.opacity = projVec.z < 1 ? '1' : '0';
        }
      });

      // Elongated optical light packets traveling from dependency cartridge -> intelligence core
      pulsePackets.forEach((packet) => {
        const isFocused = packet.userData.nodeId === activeFocusId;
        const speed = isFocused ? 0.68 : 0.22;
        const t = 1 - ((elapsed * speed + packet.userData.offset) % 1);
        alignPacketAlongCurve(packet, packet.userData.curve, Math.max(0.02, Math.min(0.98, t)));
        packet.material.opacity = isFocused ? 0.98 : 0.42;
        const s = isFocused ? 1.32 : 0.72;
        packet.scale.set(s, s, s);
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
      textures.dispose();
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
        aria-label="Interactive 3D mechanical security intelligence processor and optical-fiber dependency modules"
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
              className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[9.5px] backdrop-blur-md transition-colors cursor-pointer ${
                active
                  ? 'border-violet-400/80 bg-slate-950/92 text-slate-50 font-semibold shadow-lg'
                  : 'border-slate-700/75 bg-slate-950/80 text-slate-300 hover:text-white'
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
