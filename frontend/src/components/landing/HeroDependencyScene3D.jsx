import { useEffect, useRef } from 'react';
import {
  AmbientLight,
  BufferGeometry,
  Clock,
  DirectionalLight,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

export default function HeroDependencyScene3D({ nodes, selectedId, onSelectNode, isDark, onUnavailable }) {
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

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 7.6);

    const ambient = new AmbientLight(0xffffff, isDark ? 0.9 : 1.15);
    scene.add(ambient);

    const keyLight = new DirectionalLight(0x22d3ee, 1.45);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new PointLight(0x10b981, 1.15, 18);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);

    const rootGroup = new Group();
    scene.add(rootGroup);

    // Central "Your Project" core node + dual telemetry rings
    const coreGeo = new IcosahedronGeometry(0.72, 1);
    const coreMat = new MeshStandardMaterial({
      color: isDark ? 0x0ea5e9 : 0x0284c7,
      roughness: 0.22,
      metalness: 0.38,
      emissive: isDark ? 0x082f49 : 0x075985,
      emissiveIntensity: 0.5,
    });
    const coreMesh = new Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const ringGeo = new TorusGeometry(1.08, 0.018, 12, 56);
    const ringMat = new MeshBasicMaterial({
      color: isDark ? 0x22d3ee : 0x0891b2,
      transparent: true,
      opacity: 0.45,
    });
    const ringMesh = new Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.35;
    rootGroup.add(ringMesh);

    const outerOrbitGeo = new TorusGeometry(2.45, 0.01, 8, 72);
    const outerOrbitMat = new MeshBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x0891b2,
      transparent: true,
      opacity: isDark ? 0.14 : 0.2,
    });
    const outerOrbitMesh = new Mesh(outerOrbitGeo, outerOrbitMat);
    outerOrbitMesh.rotation.x = Math.PI / 2.6;
    outerOrbitMesh.rotation.y = 0.22;
    rootGroup.add(outerOrbitMesh);

    const disposableGeos = [coreGeo, ringGeo, outerOrbitGeo];
    const disposableMats = [coreMat, ringMat, outerOrbitMat];
    const clickableMeshes = [];
    const edgeLines = [];

    nodes.forEach((node) => {
      const geo = new SphereGeometry(0.35, 20, 16);
      const mat = new MeshStandardMaterial({
        color: node.colorHex,
        roughness: 0.28,
        metalness: 0.25,
        emissive: node.colorHex,
        emissiveIntensity: 0.26,
      });
      const mesh = new Mesh(geo, mat);
      mesh.position.set(node.pos[0], node.pos[1], node.pos[2]);
      mesh.userData = { nodeId: node.id, basePos: [...node.pos] };
      rootGroup.add(mesh);
      clickableMeshes.push(mesh);

      const haloGeo = new RingGeometry(0.45, 0.52, 32);
      const haloMat = new MeshBasicMaterial({
        color: node.colorHex,
        side: DoubleSide,
        transparent: true,
        opacity: 0.4,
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
        opacity: isDark ? 0.42 : 0.56,
      });
      const line = new Line(lineGeo, lineMat);
      line.userData = { nodeId: node.id };
      rootGroup.add(line);
      edgeLines.push(line);

      disposableGeos.push(geo, haloGeo, lineGeo);
      disposableMats.push(mat, haloMat, lineMat);
    });

    const raycaster = new Raycaster();
    const pointer = new Vector2(0, 0);
    let targetRotX = 0;
    let targetRotY = 0;
    let isVisible = true;
    let rafId = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetRotY = nx * 0.26;
      targetRotX = -ny * 0.16;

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
    const onContextLost = (event) => { event.preventDefault(); onUnavailable?.(true); };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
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
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      const elapsed = clock.getElapsedTime();

      rootGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.25) * 0.15 - rootGroup.rotation.y) * 0.05;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;
      coreMesh.rotation.y = elapsed * 0.28;
      ringMesh.rotation.z = elapsed * 0.22;
      outerOrbitMesh.rotation.z = -elapsed * 0.08;

      clickableMeshes.forEach((mesh, idx) => {
        const [bx, by, bz] = mesh.userData.basePos;
        mesh.position.y = by + Math.sin(elapsed * 1.1 + idx * 1.3) * 0.08;
        mesh.position.x = bx;
        mesh.position.z = bz;
        const isSelected = mesh.userData.nodeId === selectedIdRef.current;
        const targetScale = isSelected ? 1.3 : 1.0;
        scaleTarget.set(targetScale, targetScale, targetScale);
        mesh.scale.lerp(scaleTarget, 0.14);
        mesh.material.emissiveIntensity = isSelected ? 0.55 + Math.sin(elapsed * 4) * 0.12 : 0.22;
        if (mesh.userData.halo) {
          mesh.userData.halo.lookAt(camera.position);
          mesh.userData.halo.material.opacity = isSelected ? 0.95 : 0.28;
        }
      });

      edgeLines.forEach((line) => {
        const isSelected = line.userData.nodeId === selectedIdRef.current;
        line.material.opacity = isSelected ? 0.9 : isDark ? 0.28 : 0.38;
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
    <div
      ref={mountRef}
      role="img"
      className="h-[270px] sm:h-[315px] w-full select-none"
      aria-label="Interactive 3D dependency network visualization"
    />
  );
}
