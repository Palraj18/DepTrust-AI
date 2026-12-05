import { useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  Clock,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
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
  fullBleed = false,
}) {
  const mountRef = useRef(null);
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
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      onUnavailable?.(true);
      return undefined;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(fullBleed ? -0.95 : 0, 0.25, fullBleed ? 7.9 : 7.4);

    const ambient = new AmbientLight(0xffffff, isDark ? 0.95 : 1.18);
    scene.add(ambient);

    const keyLight = new DirectionalLight(isDark ? 0xa78bfa : 0x6d28d9, 1.55);
    keyLight.position.set(4.5, 6.2, 5.4);
    scene.add(keyLight);

    const rimLight = new PointLight(0x38bdf8, 1.35, 22);
    rimLight.position.set(-4.5, -3.2, 3.8);
    scene.add(rimLight);

    const rootGroup = new Group();
    if (fullBleed && width >= 960) {
      rootGroup.position.set(1.25, 0.15, 0);
    }
    scene.add(rootGroup);

    // 180-particle deep spatial telemetry starfield
    const particleCount = 180;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1.2;
      const isViolet = i % 3 !== 0;
      colors[i * 3] = isViolet ? 0.65 : 0.35;
      colors[i * 3 + 1] = isViolet ? 0.55 : 0.78;
      colors[i * 3 + 2] = 0.98;
    }
    const particleGeo = new BufferGeometry();
    particleGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const particleMat = new PointsMaterial({
      size: 0.045,
      vertexColors: true,
      transparent: true,
      opacity: isDark ? 0.52 : 0.32,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const particles = new Points(particleGeo, particleMat);
    scene.add(particles);

    // Volumetric Shader-based Spectral Core Aura
    const auraGeo = new SphereGeometry(1.18, 28, 28);
    const auraMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: [isDark ? 0.62 : 0.45, isDark ? 0.45 : 0.32, 0.98] },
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
          float fresnel = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 2.6);
          float pulse = 0.75 + 0.25 * sin(uTime * 1.8);
          gl_FragColor = vec4(uColor, fresnel * 0.42 * pulse);
        }
      `,
    });
    const auraMesh = new Mesh(auraGeo, auraMat);
    rootGroup.add(auraMesh);

    // Central core crystal
    const coreGeo = new IcosahedronGeometry(0.68, 1);
    const coreMat = new MeshStandardMaterial({
      color: isDark ? 0x8b5cf6 : 0x6d28d9,
      roughness: 0.2,
      metalness: 0.45,
      emissive: isDark ? 0x3b0764 : 0x4c1d95,
      emissiveIntensity: 0.62,
    });
    const coreMesh = new Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const ringGeo = new TorusGeometry(1.12, 0.016, 12, 64);
    const ringMat = new MeshBasicMaterial({
      color: isDark ? 0xa78bfa : 0x7c3aed,
      transparent: true,
      opacity: 0.48,
    });
    const ringMesh = new Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.35;
    rootGroup.add(ringMesh);

    const outerOrbitGeo = new TorusGeometry(2.55, 0.01, 8, 84);
    const outerOrbitMat = new MeshBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x0284c7,
      transparent: true,
      opacity: isDark ? 0.16 : 0.22,
    });
    const outerOrbitMesh = new Mesh(outerOrbitGeo, outerOrbitMat);
    outerOrbitMesh.rotation.x = Math.PI / 2.6;
    outerOrbitMesh.rotation.y = 0.22;
    rootGroup.add(outerOrbitMesh);

    const disposableGeos = [particleGeo, auraGeo, coreGeo, ringGeo, outerOrbitGeo];
    const disposableMats = [particleMat, auraMat, coreMat, ringMat, outerOrbitMat];
    const clickableMeshes = [];
    const edgeLines = [];
    const pulsePackets = [];
    const pulseGeo = new SphereGeometry(0.055, 10, 10);
    disposableGeos.push(pulseGeo);

    nodes.forEach((node, idx) => {
      const geo = new SphereGeometry(0.34, 24, 20);
      const mat = new MeshStandardMaterial({
        color: node.colorHex,
        roughness: 0.24,
        metalness: 0.28,
        emissive: node.colorHex,
        emissiveIntensity: 0.3,
      });
      const mesh = new Mesh(geo, mat);
      mesh.position.set(node.pos[0], node.pos[1], node.pos[2]);
      mesh.userData = { nodeId: node.id, basePos: [...node.pos] };
      rootGroup.add(mesh);
      clickableMeshes.push(mesh);

      const haloGeo = new RingGeometry(0.46, 0.53, 36);
      const haloMat = new MeshBasicMaterial({
        color: node.colorHex,
        side: DoubleSide,
        transparent: true,
        opacity: 0.42,
      });
      const halo = new Mesh(haloGeo, haloMat);
      mesh.add(halo);
      mesh.userData.halo = halo;

      const lineGeo = new BufferGeometry().setFromPoints([
        new Vector3(0, 0, 0),
        new Vector3(node.pos[0], node.pos[1], node.pos[2]),
      ]);
      const lineMat = new LineBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: isDark ? 0.44 : 0.56,
      });
      const line = new Line(lineGeo, lineMat);
      line.userData = { nodeId: node.id };
      rootGroup.add(line);
      edgeLines.push(line);

      const pulseMat = new MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.85,
        blending: AdditiveBlending,
      });
      const pulse = new Mesh(pulseGeo, pulseMat);
      pulse.userData = { nodeId: node.id, offset: idx * 0.22, target: new Vector3(...node.pos) };
      rootGroup.add(pulse);
      pulsePackets.push(pulse);

      disposableGeos.push(geo, haloGeo, lineGeo);
      disposableMats.push(mat, haloMat, lineMat, pulseMat);
    });

    const raycaster = new Raycaster();
    const pointer = new Vector2(0, 0);
    let targetRotX = 0;
    let targetRotY = 0;
    let targetCamX = fullBleed && width >= 960 ? -0.95 : 0;
    let targetCamY = 0.25;
    let isVisible = true;
    let rafId = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetRotY = nx * 0.28;
      targetRotX = -ny * 0.16;
      targetCamX = (fullBleed && rect.width >= 960 ? -0.95 : 0) + nx * 0.22;
      targetCamY = 0.25 + ny * 0.14;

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
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      rootGroup.position.x = fullBleed && w >= 960 ? 1.25 : 0;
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
    const originVec = new Vector3(0, 0, 0);

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      const elapsed = clock.getElapsedTime();

      auraMat.uniforms.uTime.value = elapsed;
      particles.rotation.y = elapsed * 0.024;
      particles.rotation.x = Math.sin(elapsed * 0.08) * 0.04;

      camera.position.x += (targetCamX - camera.position.x) * 0.04;
      camera.position.y += (targetCamY - camera.position.y) * 0.04;

      rootGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.25) * 0.14 - rootGroup.rotation.y) * 0.05;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;
      coreMesh.rotation.y = elapsed * 0.26;
      coreMesh.rotation.z = elapsed * 0.12;
      ringMesh.rotation.z = elapsed * 0.22;
      outerOrbitMesh.rotation.z = -elapsed * 0.08;

      clickableMeshes.forEach((mesh, idx) => {
        const [bx, by, bz] = mesh.userData.basePos;
        mesh.position.y = by + Math.sin(elapsed * 1.1 + idx * 1.3) * 0.08;
        mesh.position.x = bx;
        mesh.position.z = bz;
        const isSelected = mesh.userData.nodeId === selectedIdRef.current;
        const targetScale = isSelected ? 1.34 : 1.0;
        scaleTarget.set(targetScale, targetScale, targetScale);
        mesh.scale.lerp(scaleTarget, 0.14);
        mesh.material.emissiveIntensity = isSelected ? 0.65 + Math.sin(elapsed * 4) * 0.15 : 0.24;
        if (mesh.userData.halo) {
          mesh.userData.halo.lookAt(camera.position);
          mesh.userData.halo.material.opacity = isSelected ? 0.96 : 0.28;
        }
      });

      pulsePackets.forEach((pulse) => {
        const isSelected = pulse.userData.nodeId === selectedIdRef.current;
        const speed = isSelected ? 0.55 : 0.28;
        const t = (elapsed * speed + pulse.userData.offset) % 1;
        pulse.position.lerpVectors(originVec, pulse.userData.target, t);
        pulse.material.opacity = isSelected ? 0.95 : 0.45;
        const s = isSelected ? 1.45 : 0.9;
        pulse.scale.set(s, s, s);
      });

      edgeLines.forEach((line) => {
        const isSelected = line.userData.nodeId === selectedIdRef.current;
        line.material.opacity = isSelected ? 0.92 : isDark ? 0.26 : 0.36;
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
  }, [nodes, isDark, onUnavailable, fullBleed]);

  return (
    <div
      ref={mountRef}
      role="img"
      className={fullBleed ? 'h-full w-full select-none' : 'h-[280px] sm:h-[340px] w-full select-none'}
      aria-label="Interactive 3D dependency network visualization"
    />
  );
}
