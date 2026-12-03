import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Interactive Three.js WebGL 3D Neural Vision Orb + Orbital Rings + Depth Particle Field.
 * Responds smoothly to mouse parallax and page scroll while staying lightweight at 60fps.
 */
export function Scene3D({ variant = "hero", className = "" }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.z = variant === "hero" ? 6.8 : 8.5;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // Master group for mouse & scroll parallax
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Primary 3D Neural Core (Hero variant only for bold focal centerpiece)
    let coreMesh = null;
    let wireMesh = null;
    let ringA = null;
    let ringB = null;
    let coreBasePositions = null;

    if (variant === "hero") {
      const coreGeo = new THREE.IcosahedronGeometry(1.65, 3);
      coreBasePositions = new Float32Array(coreGeo.attributes.position.array);

      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        wireframe: true,
        transparent: true,
        opacity: 0.24,
      });
      wireMesh = new THREE.Mesh(coreGeo, wireMat);
      rootGroup.add(wireMesh);

      const innerGeo = new THREE.IcosahedronGeometry(1.12, 2);
      const innerMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x312e81,
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.4,
        transparent: true,
        opacity: 0.42,
        wireframe: false,
      });
      coreMesh = new THREE.Mesh(innerGeo, innerMat);
      rootGroup.add(coreMesh);

      // Orbital Ring 1 (Cyan-Indigo)
      const ringGeoA = new THREE.TorusGeometry(2.45, 0.012, 16, 120);
      const ringMatA = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.35,
      });
      ringA = new THREE.Mesh(ringGeoA, ringMatA);
      ringA.rotation.x = Math.PI / 2.6;
      ringA.rotation.y = Math.PI / 7;
      rootGroup.add(ringA);

      // Orbital Ring 2 (Violet)
      const ringGeoB = new THREE.TorusGeometry(2.95, 0.008, 16, 120);
      const ringMatB = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.22,
      });
      ringB = new THREE.Mesh(ringGeoB, ringMatB);
      ringB.rotation.x = -Math.PI / 3.2;
      ringB.rotation.y = -Math.PI / 5;
      rootGroup.add(ringB);

      // Subtle lighting for inner core
      const light1 = new THREE.PointLight(0x38bdf8, 8, 25);
      light1.position.set(4, 3, 4);
      scene.add(light1);

      const light2 = new THREE.PointLight(0xa855f7, 7, 25);
      light2.position.set(-4, -3, 3);
      scene.add(light2);

      const ambient = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambient);
    }

    // 2. Depth-Layered Starfield / Neural Embedding Particles
    const particleCount = variant === "hero" ? 520 : 280;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color(0x6366f1),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0xa855f7),
      new THREE.Color(0xe2e8f0),
    ];

    for (let i = 0; i < particleCount; i++) {
      const radius = variant === "hero" ? 3.2 + Math.random() * 6.5 : 2 + Math.random() * 8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi) - 1.5;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particlesGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const particlesMat = new THREE.PointsMaterial({
      size: variant === "hero" ? 0.045 : 0.04,
      vertexColors: true,
      transparent: true,
      opacity: variant === "hero" ? 0.72 : 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particles = new THREE.Points(particlesGeo, particlesMat);
    rootGroup.add(particles);

    // Mouse & Scroll tracking
    const target = { x: 0, y: 0, scrollY: 0 };
    const current = { x: 0, y: 0, scrollY: 0 };

    const handleMouseMove = (e) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleScroll = () => {
      target.scrollY = window.scrollY || 0;
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      current.x += (target.x - current.x) * 0.045;
      current.y += (target.y - current.y) * 0.045;
      current.scrollY += (target.scrollY - current.scrollY) * 0.06;

      const scrollFactor = Math.min(current.scrollY / 900, 1.5);

      if (!prefersReducedMotion) {
        rootGroup.rotation.y = elapsed * 0.08 + current.x * 0.45;
        rootGroup.rotation.x = current.y * 0.3 + scrollFactor * 0.4;
        rootGroup.position.y = -scrollFactor * 0.8;

        if (wireMesh && coreBasePositions) {
          const posAttr = wireMesh.geometry.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            const bx = coreBasePositions[i * 3];
            const by = coreBasePositions[i * 3 + 1];
            const bz = coreBasePositions[i * 3 + 2];
            const wave =
              1 +
              0.055 * Math.sin(elapsed * 1.4 + bx * 2.1 + by * 1.7 + bz * 1.3);
            posAttr.setXYZ(i, bx * wave, by * wave, bz * wave);
          }
          posAttr.needsUpdate = true;
          wireMesh.rotation.y = elapsed * 0.14;
          wireMesh.rotation.z = elapsed * 0.07;
        }

        if (coreMesh) {
          coreMesh.rotation.y = -elapsed * 0.22;
          coreMesh.rotation.x = elapsed * 0.12;
        }

        if (ringA) ringA.rotation.z = elapsed * 0.18;
        if (ringB) ringB.rotation.z = -elapsed * 0.12;
        particles.rotation.y = -elapsed * 0.025;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      particlesGeo.dispose();
      particlesMat.dispose();
      if (wireMesh) {
        wireMesh.geometry.dispose();
        wireMesh.material.dispose();
      }
      if (coreMesh) {
        coreMesh.geometry.dispose();
        coreMesh.material.dispose();
      }
      if (ringA) {
        ringA.geometry.dispose();
        ringA.material.dispose();
      }
      if (ringB) {
        ringB.geometry.dispose();
        ringB.material.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
