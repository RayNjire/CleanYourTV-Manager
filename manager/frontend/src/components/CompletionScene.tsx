import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const wallpaper = '/wallpapers/coastal-train.jpg';

export default function CompletionScene({ active }: { active: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !active) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }

    let disposed = false;
    let contextUnavailable = false;
    let frame = 0;
    let loaded = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-3.5, 3.5, 2.2, -2.2, 0.1, 50);
    camera.position.set(0, 0.55, 9);
    camera.lookAt(0, 0.15, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x5b6669, 2));
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(-3, 5, 6);
    scene.add(light);

    const tv = new THREE.Group();
    tv.position.y = 0.3;
    tv.rotation.y = -0.08;
    scene.add(tv);

    const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x252c32, roughness: 0.68, metalness: 0.2 });
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(3.9, 2.3, 0.2), frameMaterial);
    tv.add(frameMesh);

    const screenMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.64, 2.0475), screenMaterial);
    screen.position.z = 0.105;
    tv.add(screen);

    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.39, 0.16), frameMaterial);
    stand.position.set(0, -1.32, -0.02);
    tv.add(stand);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.42), frameMaterial);
    base.position.set(0, -1.55, 0);
    tv.add(base);

    const sparkles = [
      [-2.5, 1.18, 0.12], [-2.42, -0.45, 0.075], [-1.65, 1.67, 0.07],
      [2.48, 1.15, 0.1], [2.5, -0.5, 0.08], [1.58, 1.67, 0.065],
    ].map(([x, y, size], index) => {
      const sparkle = new THREE.Group();
      const material = new THREE.MeshBasicMaterial({ color: index % 2 ? 0xd6dfdb : 0xe7c785 });
      sparkle.add(new THREE.Mesh(new THREE.PlaneGeometry(size * 0.28, size * 2), material));
      sparkle.add(new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 0.28), material));
      sparkle.position.set(x, y, 0.25);
      scene.add(sparkle);
      return sparkle;
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.visibility = 'hidden';
    container.appendChild(renderer.domElement);

    const draw = (time = performance.now()) => {
      if (disposed) return;
      if (!motion.matches) {
        tv.position.y = 0.3 + Math.sin(time / 1700) * 0.035;
        tv.rotation.y = -0.08 + Math.sin(time / 2800) * 0.025;
        sparkles.forEach((sparkle, index) => {
          const scale = 0.8 + (Math.sin(time / 850 + index * 1.2) + 1) * 0.18;
          sparkle.scale.setScalar(scale);
        });
      }
      renderer.render(scene, camera);
      if (!motion.matches && !document.hidden && loaded) frame = requestAnimationFrame(draw);
    };

    const updateAnimation = () => {
      cancelAnimationFrame(frame);
      if (!disposed && !document.hidden && loaded) draw();
    };
    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      const aspect = width / height;
      const halfHeight = Math.max(2.1, 3 / aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (loaded && !document.hidden) {
        cancelAnimationFrame(frame);
        draw();
      }
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      contextUnavailable = true;
      loaded = false;
      cancelAnimationFrame(frame);
      renderer.domElement.style.visibility = 'hidden';
      setReady(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    document.addEventListener('visibilitychange', updateAnimation);
    motion.addEventListener('change', updateAnimation);
    resize();

    let texture: THREE.Texture | undefined;
    new THREE.TextureLoader().load(wallpaper, (image) => {
      if (disposed || contextUnavailable) {
        image.dispose();
        return;
      }
      texture = image;
      texture.colorSpace = THREE.SRGBColorSpace;
      screenMaterial.map = texture;
      screenMaterial.needsUpdate = true;
      loaded = true;
      renderer.domElement.style.visibility = 'visible';
      setReady(true);
      updateAnimation();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', updateAnimation);
      motion.removeEventListener('change', updateAnimation);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      texture?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      setReady(false);
    };
  }, [active]);

  return (
    <div className="completion-scene" ref={containerRef} aria-hidden="true">
      <img className="completion-scene-fallback" src={wallpaper} alt="" style={{ opacity: ready ? 0 : 1 }} />
    </div>
  );
}
