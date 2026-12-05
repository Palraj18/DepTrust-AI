import { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  CapsuleGeometry,
  Clock,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  Group,
  HemisphereLight,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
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

const TONE_MARKER_RING = {
  vuln: 'border-rose-400/80 ring-rose-500/35',
  absent: 'border-amber-400/80 ring-amber-500/35',
  uncertain: 'border-violet-400/80 ring-violet-500/35',
  exists: 'border-teal-400/80 ring-teal-500/35',
};

/**
 * Photorealistic Industrial 3D Security Processor Engine & Obsidian Motherboard.
 * Displays compact numbered markers (1..6) on canvas without permanent text clutter,
 * reports raycasted hover/tap targets with collision-safe anchor coordinates, and
 * pauses cleanly when offscreen without extra React re-renders per animation frame.
 */
export default function HeroDependencyScene3D({
  nodes,
  selectedId,
  hoveredId,
  onSelectNode,
  onHoverNode,
  onDismissTooltip,
  isDark,
  onUnavailable,
}) {
  const mountRef = useRef(null);
  const labelLayerRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  const hoveredIdRef = useRef(hoveredId);
  const onSelectRef = useRef(onSelectNode);
  const onHoverRef = useRef(onHoverNode);
  const onDismissRef = useRef(onDismissTooltip);
  const pulseSurgeRef = useRef(0);
  const markerScreenRef = useRef({});

  useEffect(() => {
    if (selectedIdRef.current !== selectedId) {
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
    onDismissRef.current = onDismissTooltip;
  }, [onDismissTooltip]);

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
    renderer.toneMappingExposure = isDark ? 1.12 : 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.fog = new FogExp2(0x05070e, 0.04);

    const aspect = width / height;
    const computeFov = (nextAspect) => (nextAspect < 1.1 ? 37 : 34);
    const computeCameraZ = (nextAspect) => (nextAspect < 1.1 ? 6.65 : 5.55);
    const camera = new PerspectiveCamera(computeFov(aspect), aspect, 0.1, 80);
    const baseCamY = 3.12;
    const baseCamX = 0.04;
    camera.position.set(baseCamX, baseCamY, computeCameraZ(aspect));
    camera.lookAt(0, -0.02, 0.12);

    // Physical Studio Reflection Environment via PMREM + RoomEnvironment
    let envTarget = null;
    try {
      const pmrem = new PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.045);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.62;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Optional reflection fallback on restricted WebGL contexts
    }

    // Dramatic 3-Point Product Lighting + Localized Violet & Cyan Rim Lighting
    const hemi = new HemisphereLight(0xe2e8f0, 0x05070e, 0.48);
    scene.add(hemi);

    const ambient = new AmbientLight(0xffffff, 0.24);
    scene.add(ambient);

    const keyLight = new DirectionalLight(0xf8fafc, 1.48);
    keyLight.position.set(-4.2, 6.8, 4.6);
    scene.add(keyLight);

    const fillLight = new DirectionalLight(0x94a3b8, 0.78);
    fillLight.position.set(4.8, 3.6, 3.4);
    scene.add(fillLight);

    const violetRim = new PointLight(0x8b5cf6, 2.9, 14);
    violetRim.position.set(-3.4, 2.0, -2.7);
    scene.add(violetRim);

    const cyanRim = new PointLight(0x22d3ee, 2.5, 14);
    cyanRim.position.set(3.4, 1.9, -2.5);
    scene.add(cyanRim);

    const chamberGlow = new PointLight(0x38bdf8, 1.85, 4.5);
    chamberGlow.position.set(0, 0.58, -0.15);
    scene.add(chamberGlow);

    const rootGroup = new Group();
    scene.add(rootGroup);

    const disposableGeos = [];
    const disposableMats = [];
    const textures = createHardwareTextures();

    const mats = {
      blackTitanium: new MeshStandardMaterial({
        color: 0x111521,
        metalness: 0.9,
        roughness: 0.36,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.85,
      }),
      gunmetal: new MeshStandardMaterial({
        color: 0x1d2436,
        metalness: 0.9,
        roughness: 0.32,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.9,
      }),
      titanium: new MeshStandardMaterial({
        color: 0x5c6b82,
        metalness: 0.92,
        roughness: 0.25,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 1.0,
      }),
      chromeAccent: new MeshStandardMaterial({
        color: 0xa1b0c4,
        metalness: 0.96,
        roughness: 0.16,
        envMapIntensity: 1.15,
      }),
      copperAccent: new MeshStandardMaterial({
        color: 0xb45309,
        metalness: 0.9,
        roughness: 0.24,
        envMapIntensity: 1.1,
      }),
      goldAccent: new MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.94,
        roughness: 0.2,
        envMapIntensity: 1.2,
      }),
      modHousing: new MeshStandardMaterial({
        color: 0x1e263a,
        metalness: 0.88,
        roughness: 0.29,
        roughnessMap: textures.brushedMap,
        envMapIntensity: 0.96,
      }),
      modPcb: new MeshStandardMaterial({
        map: textures.modulePcbMap,
        emissiveMap: textures.modulePcbMap,
        emissive: new Color(0x38bdf8),
        emissiveIntensity: 0.48,
        metalness: 0.4,
        roughness: 0.44,
      }),
      modGlass: new MeshPhysicalMaterial({
        color: 0x1e293b,
        clearcoat: 1.0,
        roughness: 0.06,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    };
    disposableMats.push(
      mats.blackTitanium,
      mats.gunmetal,
      mats.titanium,
      mats.chromeAccent,
      mats.copperAccent,
      mats.goldAccent,
      mats.modHousing,
      mats.modPcb,
      mats.modGlass
    );

    const coreRefs = buildCentralSecurityCore({
      rootGroup,
      textures,
      mats,
      disposableGeos,
      disposableMats,
    });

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
        sharedGeos,
        clickableMeshes,
        conduitEntries,
        pulsePackets,
        portLeds,
        disposableGeos,
        disposableMats,
      });
    });

    const atmos = buildStudioAtmosphere({
      scene,
      disposableGeos,
      disposableMats,
    });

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
        bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.16, 0.32, 0.94);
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

    const getAnchorSnapshot = (nodeId) =>
      markerScreenRef.current[nodeId] || {
        x: (container.clientWidth || 560) * 0.5,
        y: (container.clientHeight || 320) * 0.5,
        cw: container.clientWidth || 560,
        ch: container.clientHeight || 320,
      };

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetYaw = nx * 0.11;
      targetPitch = -ny * 0.07;

      if (e.pointerType === 'touch') return;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.nodeId : null;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'default';
      if (hitId !== hoveredIdRef.current) {
        onHoverRef.current?.(hitId, hitId ? getAnchorSnapshot(hitId) : null);
      }
    };

    const onPointerLeave = (e) => {
      if (e?.relatedTarget && labelLayer && labelLayer.contains(e.relatedTarget)) {
        return;
      }
      targetYaw = 0;
      targetPitch = 0;
      if (hoveredIdRef.current) onHoverRef.current?.(null, null);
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
        if (hitId) onSelectRef.current?.(hitId, getAnchorSnapshot(hitId), e.pointerType === 'touch');
      } else {
        onDismissRef.current?.();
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
      camera.fov = computeFov(nextAspect);
      camera.aspect = nextAspect;
      camera.position.z = computeCameraZ(nextAspect);
      camera.lookAt(0, -0.02, 0.12);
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

      pulseSurgeRef.current = Math.max(0, pulseSurgeRef.current - 0.018);
      coreRefs.siliconMat.uniforms.uTime.value = elapsed;
      coreRefs.siliconMat.uniforms.uPulseBoost.value = pulseSurgeRef.current;
      chamberGlow.intensity = 1.85 + pulseSurgeRef.current * 1.45;

      // Internal mechanical encoder rotors
      coreRefs.rotorOuterGroup.rotation.y = elapsed * 0.28;
      coreRefs.rotorInner.rotation.z = -elapsed * 0.42;

      // Animated PCB motherboard signals entering processor chassis
      coreRefs.pcbSignals.forEach((sig) => {
        const phase = (elapsed * 0.42 + sig.userData.offset) % 1;
        sig.position.lerpVectors(sig.userData.start, sig.userData.end, phase);
      });

      // Restrained studio camera breathing + pointer perspective
      const nextAspect = cw / ch;
      const targetCamZ = computeCameraZ(nextAspect) + Math.sin(elapsed * 0.24) * 0.1;
      const targetCamX = baseCamX + targetYaw * 1.05 + Math.sin(elapsed * 0.18) * 0.12;
      const targetCamY = baseCamY + targetPitch * 0.85 + Math.cos(elapsed * 0.21) * 0.07;
      camera.position.x += (targetCamX - camera.position.x) * 0.045;
      camera.position.y += (targetCamY - camera.position.y) * 0.045;
      camera.position.z += (targetCamZ - camera.position.z) * 0.045;
      camera.lookAt(0, -0.02, 0.12);

      atmos.dust.rotation.y = elapsed * 0.015;

      const activeFocusId = hoveredIdRef.current || selectedIdRef.current;

      conduitEntries.forEach((entry) => {
        const isFocused = entry.nodeId === activeFocusId;
        const targetScale = isFocused ? 1.1 : 1.0;
        scaleVec.set(targetScale, targetScale, targetScale);
        entry.modGroup.scale.lerp(scaleVec, 0.12);

        entry.statusMat.emissiveIntensity = isFocused ? 1.6 + Math.sin(elapsed * 4.5) * 0.25 : 0.65;
        entry.innerMat.emissiveIntensity = isFocused ? 1.55 : 0.42;
        entry.innerMat.opacity = isFocused ? 0.98 : 0.5;
        entry.outerMat.opacity = isFocused ? 0.72 : 0.44;
        entry.auxMat.opacity = isFocused ? 0.85 : 0.34;

        const ledMat = portLeds.get(entry.nodeId);
        if (ledMat) {
          ledMat.emissiveIntensity = isFocused ? 1.9 + pulseSurgeRef.current * 0.8 : 0.35;
        }

        const chipEl = chipEls.get(entry.nodeId);
        if (chipEl) {
          entry.modGroup.getWorldPosition(projVec);
          projVec.y += 0.24;
          projVec.project(camera);
          const px = Math.max(20, Math.min(cw - 20, (projVec.x * 0.5 + 0.5) * cw));
          const py = Math.max(20, Math.min(ch - 20, (-projVec.y * 0.5 + 0.5) * ch - 4));
          markerScreenRef.current[entry.nodeId] = { x: px, y: py, cw, ch };
          chipEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
          chipEl.style.opacity = projVec.z < 1 ? '1' : '0';
        }
      });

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

  const activeId = hoveredId || selectedId;

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <div
        ref={mountRef}
        role="img"
        className="h-full w-full"
        aria-label="Interactive 3D DepTrust AI hardware processor and obsidian motherboard with six optical-fiber dependency modules"
      />
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {nodes.map((node) => {
          const isActive = node.id === activeId;
          return (
            <button
              key={node.id}
              type="button"
              data-node-chip={node.id}
              aria-label={`Inspect module ${node.stepNum}: ${node.ecosystem} ${node.label} (${node.statusLabel})`}
              aria-pressed={node.id === selectedId}
              onMouseEnter={() => {
                const pos = markerScreenRef.current[node.id] || null;
                onHoverRef.current?.(node.id, pos);
              }}
              onMouseLeave={() => onHoverRef.current?.(null, null)}
              onClick={(e) => {
                e.stopPropagation();
                const pos = markerScreenRef.current[node.id] || null;
                const isTouchLike = e.nativeEvent?.pointerType === 'touch' || (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches);
                onSelectRef.current?.(node.id, pos, isTouchLike);
              }}
              className={`pointer-events-auto absolute left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold backdrop-blur-md transition-transform duration-150 cursor-pointer after:absolute after:-inset-2 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                isActive
                  ? `${TONE_MARKER_RING[node.tone] || 'border-violet-400'} scale-110 bg-slate-950/95 text-white ring-2 shadow-lg`
                  : 'border-slate-500/65 bg-slate-950/82 text-slate-200 hover:border-slate-300 hover:text-white'
              }`}
            >
              {node.stepNum}
            </button>
          );
        })}
      </div>
    </div>
  );
}
