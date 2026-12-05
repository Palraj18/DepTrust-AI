import { useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  Clock,
  DirectionalLight,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  QuadraticBezierCurve3,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

export default function HeroDependencyScene3D({
  nodes,
  selectedId,
  onSelectNode,
  isDark,
  onUnavailable,
}) {
  const mountRef = useRef(null);
  const labelLayerRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  const onSelectRef = useRef(onSelectNode);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    onSelectRef.current = onSelectNode;
  }, [onSelectNode]);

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

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const aspect = width / height;
    const camera = new PerspectiveCamera(38, aspect, 0.1, 100);
    camera.position.set(0, 0.25, aspect < 1 ? 8.6 : 6.9);

    // Three-point studio lighting + spectral rim accents
    const ambient = new AmbientLight(0xffffff, isDark ? 0.75 : 1.05);
    scene.add(ambient);

    const keyLight = new DirectionalLight(isDark ? 0xe0e7ff : 0xffffff, 1.8);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const violetRim = new PointLight(isDark ? 0x8b5cf6 : 0x6d28d9, 2.1, 20);
    violetRim.position.set(-4.2, 2.8, 3.5);
    scene.add(violetRim);

    const iceRim = new PointLight(0x38bdf8, 1.65, 20);
    iceRim.position.set(4.2, -3.0, 2.8);
    scene.add(iceRim);

    const rootGroup = new Group();
    scene.add(rootGroup);

    // Subtle micro telemetry dust
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 11;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.0;
      const cyanAccent = i % 4 === 0;
      pColors[i * 3] = cyanAccent ? 0.35 : 0.72;
      pColors[i * 3 + 1] = cyanAccent ? 0.8 : 0.65;
      pColors[i * 3 + 2] = 0.98;
    }
    const particleGeo = new BufferGeometry();
    particleGeo.setAttribute('position', new Float32BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new Float32BufferAttribute(pColors, 3));
    const particleMat = new PointsMaterial({
      size: 0.032,
      vertexColors: true,
      transparent: true,
      opacity: isDark ? 0.45 : 0.28,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const particles = new Points(particleGeo, particleMat);
    scene.add(particles);

    // Subtle Fresnel Rim Halo around Security Core
    const auraGeo = new SphereGeometry(1.16, 32, 32);
    const auraMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: [isDark ? 0.58 : 0.44, isDark ? 0.42 : 0.25, 0.98] },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 3.1);
          float breath = 0.82 + 0.18 * sin(uTime * 1.4);
          gl_FragColor = vec4(uColor, fresnel * 0.36 * breath);
        }
      `,
    });
    const auraMesh = new Mesh(auraGeo, auraMat);
    rootGroup.add(auraMesh);

    // Faceted Glass Security Core + Geodesic Wireframe + Titanium Kernel
    const coreGeo = new OctahedronGeometry(0.84, 1);
    const coreMat = new MeshPhysicalMaterial({
      color: isDark ? 0x6d28d9 : 0x5b21b6,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
      transparent: true,
      opacity: isDark ? 0.72 : 0.8,
      emissive: isDark ? 0x2e1065 : 0x4c1d95,
      emissiveIntensity: 0.35,
    });
    const coreMesh = new Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const coreEdgesGeo = new EdgesGeometry(coreGeo);
    const coreEdgesMat = new LineBasicMaterial({
      color: isDark ? 0xc4b5fd : 0xede9fe,
      transparent: true,
      opacity: 0.55,
    });
    const coreEdges = new LineSegments(coreEdgesGeo, coreEdgesMat);
    coreMesh.add(coreEdges);

    const innerKernelGeo = new OctahedronGeometry(0.38, 0);
    const innerKernelMat = new MeshStandardMaterial({
      color: isDark ? 0xe2e8f0 : 0xffffff,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.45,
    });
    const innerKernel = new Mesh(innerKernelGeo, innerKernelMat);
    rootGroup.add(innerKernel);

    // Precision Gyroscope Telemetry Rings
    const gyroRing1Geo = new TorusGeometry(1.36, 0.011, 12, 96);
    const gyroRing1Mat = new MeshBasicMaterial({
      color: isDark ? 0xa78bfa : 0x6d28d9,
      transparent: true,
      opacity: 0.42,
    });
    const gyroRing1 = new Mesh(gyroRing1Geo, gyroRing1Mat);
    gyroRing1.rotation.x = Math.PI / 2.4;
    gyroRing1.rotation.y = 0.28;
    rootGroup.add(gyroRing1);

    const gyroRing2Geo = new TorusGeometry(2.62, 0.008, 12, 110);
    const gyroRing2Mat = new MeshBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x0284c7,
      transparent: true,
      opacity: isDark ? 0.2 : 0.24,
    });
    const gyroRing2 = new Mesh(gyroRing2Geo, gyroRing2Mat);
    gyroRing2.rotation.x = -Math.PI / 2.7;
    gyroRing2.rotation.y = -0.25;
    rootGroup.add(gyroRing2);

    const disposableGeos = [
      particleGeo,
      auraGeo,
      coreGeo,
      coreEdgesGeo,
      innerKernelGeo,
      gyroRing1Geo,
      gyroRing2Geo,
    ];
    const disposableMats = [
      particleMat,
      auraMat,
      coreMat,
      coreEdgesMat,
      innerKernelMat,
      gyroRing1Mat,
      gyroRing2Mat,
    ];

    const clickableMeshes = [];
    const edgeLines = [];
    const pulsePackets = [];
    const pulseGeo = new SphereGeometry(0.042, 10, 10);
    disposableGeos.push(pulseGeo);

    // Create faceted octahedral crystal nodes + Bezier fiber links
    nodes.forEach((node, idx) => {
      const nodeGeo = new OctahedronGeometry(0.24, 0);
      const nodeMat = new MeshPhysicalMaterial({
        color: node.colorHex,
        roughness: 0.16,
        metalness: 0.35,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        emissive: node.colorHex,
        emissiveIntensity: 0.24,
      });
      const mesh = new Mesh(nodeGeo, nodeMat);
      mesh.position.set(node.pos[0], node.pos[1], node.pos[2]);
      mesh.userData = { nodeId: node.id, basePos: [...node.pos] };
      rootGroup.add(mesh);
      clickableMeshes.push(mesh);

      const nodeWireGeo = new EdgesGeometry(nodeGeo);
      const nodeWireMat = new LineBasicMaterial({
        color: isDark ? 0xf8fafc : 0xffffff,
        transparent: true,
        opacity: 0.48,
      });
      const nodeWire = new LineSegments(nodeWireGeo, nodeWireMat);
      mesh.add(nodeWire);

      const gimbalGeo = new TorusGeometry(0.35, 0.007, 8, 48);
      const gimbalMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.45,
      });
      const gimbal = new Mesh(gimbalGeo, gimbalMat);
      gimbal.rotation.x = Math.PI / 2.2;
      mesh.add(gimbal);
      mesh.userData.gimbal = gimbal;

      // Smooth curved optical fiber connecting node to core
      const startVec = new Vector3(0, 0, 0);
      const endVec = new Vector3(node.pos[0], node.pos[1], node.pos[2]);
      const midVec = new Vector3(
        node.pos[0] * 0.5,
        node.pos[1] * 0.5 + (idx % 2 === 0 ? 0.36 : -0.32),
        node.pos[2] * 0.5 + 0.35
      );
      const curve = new QuadraticBezierCurve3(startVec, midVec, endVec);
      const lineGeo = new BufferGeometry().setFromPoints(curve.getPoints(28));
      const lineMat = new LineBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: isDark ? 0.42 : 0.52,
      });
      const line = new Line(lineGeo, lineMat);
      line.userData = { nodeId: node.id, curve };
      rootGroup.add(line);
      edgeLines.push(line);

      const pulseMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.9,
        blending: AdditiveBlending,
      });
      const pulse = new Mesh(pulseGeo, pulseMat);
      pulse.userData = { nodeId: node.id, offset: idx * 0.21, curve };
      rootGroup.add(pulse);
      pulsePackets.push(pulse);

      disposableGeos.push(nodeGeo, nodeWireGeo, gimbalGeo, lineGeo);
      disposableMats.push(nodeMat, nodeWireMat, gimbalMat, lineMat, pulseMat);
    });

    const raycaster = new Raycaster();
    const pointer = new Vector2(0, 0);
    let targetRotX = 0.05;
    let targetRotY = -0.06;
    let isVisible = true;
    let rafId = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetRotY = nx * 0.24;
      targetRotX = -ny * 0.14;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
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
    renderer.domElement.addEventListener('click', onClick);
    const onContextLost = (event) => {
      event.preventDefault();
      onUnavailable?.(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 420;
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.position.z = nextAspect < 1 ? 8.6 : 6.9;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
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
      const elapsed = clock.getElapsedTime();
      const cw = container.clientWidth || 560;
      const ch = container.clientHeight || 420;

      auraMat.uniforms.uTime.value = elapsed;
      particles.rotation.y = elapsed * 0.025;
      particles.rotation.x = Math.sin(elapsed * 0.09) * 0.04;

      rootGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.24) * 0.1 - rootGroup.rotation.y) * 0.05;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;

      coreMesh.rotation.y = elapsed * 0.25;
      coreMesh.rotation.z = elapsed * 0.1;
      innerKernel.rotation.y = -elapsed * 0.42;
      innerKernel.rotation.x = elapsed * 0.22;
      gyroRing1.rotation.z = elapsed * 0.24;
      gyroRing2.rotation.z = -elapsed * 0.12;

      clickableMeshes.forEach((mesh, idx) => {
        const [bx, by, bz] = mesh.userData.basePos;
        mesh.position.y = by + Math.sin(elapsed * 1.15 + idx * 1.4) * 0.07;
        mesh.position.x = bx;
        mesh.position.z = bz;
        mesh.rotation.y = elapsed * 0.4 + idx;

        const isSelected = mesh.userData.nodeId === selectedIdRef.current;
        const targetScale = isSelected ? 1.32 : 1.0;
        scaleTarget.set(targetScale, targetScale, targetScale);
        mesh.scale.lerp(scaleTarget, 0.14);
        mesh.material.emissiveIntensity = isSelected ? 0.55 + Math.sin(elapsed * 4) * 0.14 : 0.24;

        if (mesh.userData.gimbal) {
          mesh.userData.gimbal.rotation.z = elapsed * (isSelected ? 1.1 : 0.35);
          mesh.userData.gimbal.material.opacity = isSelected ? 0.92 : 0.32;
        }

        // Update 2D projected glass node label coordinate with zero React re-renders
        const chipEl = chipEls.get(mesh.userData.nodeId);
        if (chipEl) {
          mesh.getWorldPosition(projVec);
          projVec.project(camera);
          const px = Math.max(58, Math.min(cw - 58, (projVec.x * 0.5 + 0.5) * cw));
          const py = Math.max(24, Math.min(ch - 24, (-projVec.y * 0.5 + 0.5) * ch + 28));
          chipEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, 0)`;
          chipEl.style.opacity = projVec.z < 1 ? '1' : '0';
        }
      });

      pulsePackets.forEach((pulse) => {
        const isSelected = pulse.userData.nodeId === selectedIdRef.current;
        const speed = isSelected ? 0.52 : 0.24;
        const t = 1 - ((elapsed * speed + pulse.userData.offset) % 1);
        pulse.userData.curve.getPoint(t, pulse.position);
        pulse.material.opacity = isSelected ? 0.95 : 0.45;
        const s = isSelected ? 1.35 : 0.85;
        pulse.scale.set(s, s, s);
      });

      edgeLines.forEach((line) => {
        const isSelected = line.userData.nodeId === selectedIdRef.current;
        line.material.opacity = isSelected ? 0.88 : isDark ? 0.24 : 0.32;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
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
          const active = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              tabIndex={-1}
              data-node-chip={node.id}
              onClick={() => onSelectRef.current?.(node.id)}
              className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10px] backdrop-blur-md transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] font-semibold shadow-lg'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)]/75 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
