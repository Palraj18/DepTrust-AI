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
    const camera = new PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 7.6);

    const ambient = new AmbientLight(0xffffff, isDark ? 0.85 : 1.1);
    scene.add(ambient);

    const keyLight = new DirectionalLight(0x22d3ee, 1.4);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new PointLight(0x10b981, 1.1, 18);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);

    const rootGroup = new Group();
    scene.add(rootGroup);

    // Central "Your Project" core node
    const coreGeo = new IcosahedronGeometry(0.74, 1);
    const coreMat = new MeshStandardMaterial({
      color: isDark ? 0x0ea5e9 : 0x0284c7,
      roughness: 0.25,
      metalness: 0.35,
      emissive: isDark ? 0x082f49 : 0x075985,
      emissiveIntensity: 0.45,
    });
    const coreMesh = new Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const ringGeo = new TorusGeometry(1.06, 0.018, 12, 48);
    const ringMat = new MeshBasicMaterial({
      color: isDark ? 0x22d3ee : 0x0891b2,
      transparent: true,
      opacity: 0.45,
    });
    const ringMesh = new Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.4;
    rootGroup.add(ringMesh);

    // Package satellites
    const disposableGeos = [coreGeo, ringGeo];
    const disposableMats = [coreMat, ringMat];
    const clickableMeshes = [];

    nodes.forEach((node) => {
      const geo = new SphereGeometry(0.36, 18, 14);
      const mat = new MeshStandardMaterial({
        color: node.colorHex,
        roughness: 0.3,
        metalness: 0.25,
        emissive: node.colorHex,
        emissiveIntensity: 0.25,
      });
      const mesh = new Mesh(geo, mat);
      mesh.position.set(node.pos[0], node.pos[1], node.pos[2]);
      mesh.userData = { nodeId: node.id, basePos: [...node.pos] };
      rootGroup.add(mesh);
      clickableMeshes.push(mesh);

      const haloGeo = new RingGeometry(0.46, 0.51, 28);
      const haloMat = new MeshBasicMaterial({
        color: node.colorHex,
        side: DoubleSide,
        transparent: true,
        opacity: 0.55,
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
        opacity: isDark ? 0.45 : 0.6,
      });
      const line = new Line(lineGeo, lineMat);
      rootGroup.add(line);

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
      targetRotY = nx * 0.28;
      targetRotX = -ny * 0.18;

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

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const clock = new Clock();
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      const elapsed = clock.getElapsedTime();

      rootGroup.rotation.y += (targetRotY + Math.sin(elapsed * 0.25) * 0.16 - rootGroup.rotation.y) * 0.05;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;
      coreMesh.rotation.y = elapsed * 0.3;
      ringMesh.rotation.z = elapsed * 0.22;

      clickableMeshes.forEach((mesh, idx) => {
        const [bx, by, bz] = mesh.userData.basePos;
        mesh.position.y = by + Math.sin(elapsed * 1.1 + idx * 1.3) * 0.09;
        mesh.position.x = bx;
        mesh.position.z = bz;
        const isSelected = mesh.userData.nodeId === selectedIdRef.current;
        const targetScale = isSelected ? 1.28 : 1.0;
        mesh.scale.lerp(new Vector3(targetScale, targetScale, targetScale), 0.12);
        if (mesh.userData.halo) {
          mesh.userData.halo.lookAt(camera.position);
          mesh.userData.halo.material.opacity = isSelected ? 0.95 : 0.35;
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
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
      className="h-[270px] sm:h-[310px] w-full select-none"
      aria-label="Interactive 3D dependency network visualization"
    />
  );
}
