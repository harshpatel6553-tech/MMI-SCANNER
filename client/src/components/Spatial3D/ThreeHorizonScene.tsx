import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeHorizonSceneProps {
  bullRatio?: number;
}

export function ThreeHorizonScene({ bullRatio = 0.55 }: ThreeHorizonSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bullRatioRef = useRef(bullRatio);
  bullRatioRef.current = bullRatio;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050910, 0.018);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 160);
    camera.position.set(0, 1.4, 20);
    camera.lookAt(0, 0, -8);

    // 1. Central 3D Holographic MMI Logo Mesh (Keyed transparent from /logo.jpg with luminous bake)
    const logoGroup = new THREE.Group();
    logoGroup.position.set(0, 0.4, -5.5);
    scene.add(logoGroup);

    const logoGeo = new THREE.PlaneGeometry(23.5, 23.5);
    const logoMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    let logoReady = false;
    const logoMesh = new THREE.Mesh(logoGeo, logoMat);
    logoGroup.add(logoMesh);

    let logoTex: THREE.CanvasTexture | null = null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 512;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.drawImage(img, 0, 0, size, size);
        const imgData = octx.getImageData(0, 0, size, size);
        const d = imgData.data;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const brightness = (r + g + b) / 3;
          if (brightness > 195) {
            d[i + 3] = 0;
          } else {
            const strength = Math.min(255, Math.round((215 - brightness) * 2.6));
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255;
            d[i + 3] = strength;
          }
        }
        octx.putImageData(imgData, 0, 0);

        // Bake a soft holographic glow layer around the keyed silhouette
        const glowCanvas = document.createElement('canvas');
        glowCanvas.width = size;
        glowCanvas.height = size;
        const gctx = glowCanvas.getContext('2d');
        if (gctx) {
          gctx.shadowColor = '#ffffff';
          gctx.shadowBlur = 18;
          gctx.drawImage(off, 0, 0);
          gctx.shadowBlur = 0;
          gctx.drawImage(off, 0, 0);
          logoTex = new THREE.CanvasTexture(glowCanvas);
        } else {
          logoTex = new THREE.CanvasTexture(off);
        }
        logoTex.needsUpdate = true;
        logoMat.map = logoTex;
        logoMat.needsUpdate = true;
        logoReady = true;
      } catch {
        // Fallback silently if canvas taint occurs
      }
    };
    img.src = '/logo.jpg';

    // Gyroscopic Orbit Rings framing the MMI Hologram Logo
    const ring1Geo = new THREE.TorusGeometry(10.6, 0.042, 12, 120);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.34,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.35;
    logoGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(12.2, 0.028, 12, 120);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0x00e599,
      transparent: true,
      opacity: 0.24,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI * 0.32;
    ring2.rotation.x = -Math.PI * 0.22;
    logoGroup.add(ring2);

    // 2. Subtle Market Depth Floor Grid underneath
    const floorGeo = new THREE.PlaneGeometry(86, 56, 40, 28);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      wireframe: true,
      transparent: true,
      opacity: 0.06,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(0, -6.2, -12);
    scene.add(floorMesh);

    // 3. Subtle Rising Equity Tick Particles
    const SPARK_COUNT = 110;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(SPARK_COUNT * 3);
    const sparkSpeed = new Float32Array(SPARK_COUNT);
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 52;
      sparkPos[i * 3 + 1] = Math.random() * 18 - 6;
      sparkPos[i * 3 + 2] = -26 + Math.random() * 32;
      sparkSpeed[i] = 0.4 + Math.random() * 0.85;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0x00e599,
      size: 0.15,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparks);

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    const handlePointerMove = (e: MouseEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    const colorLiquidity = new THREE.Color(0x2dd4bf);
    const colorOnyx = new THREE.Color(0xf59e0b);
    const colorEmerald = new THREE.Color(0x00f59b);
    const colorBull = new THREE.Color(0x00e599);
    const colorBear = new THREE.Color(0xff3b69);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const t = prefersReducedMotion ? 0 : clock.getElapsedTime();

      smoothX += (pointerX - smoothX) * 0.045;
      smoothY += (pointerY - smoothY) * 0.045;

      camera.position.x = smoothX * 2.2;
      camera.position.y = 1.4 - smoothY * 0.9;
      camera.lookAt(0, 0.2, -7);

      const activeTheme = document.documentElement.dataset.theme || 'liquidity';
      const primaryColor =
        activeTheme === 'onyx'
          ? colorOnyx
          : activeTheme === 'emerald'
          ? colorEmerald
          : colorLiquidity;
      logoMat.color.lerp(primaryColor, 0.08);
      ring1Mat.color.lerp(primaryColor, 0.08);
      floorMat.color.lerp(primaryColor, 0.08);

      const sentimentTarget = bullRatioRef.current >= 0.5 ? colorBull : colorBear;
      ring2Mat.color.lerp(sentimentTarget, 0.06);
      sparkMat.color.lerp(sentimentTarget, 0.06);

      // Gentle 3D holographic breathing & parallax tilt of MMI logo
      if (logoReady && logoMat.opacity < 0.68) {
        logoMat.opacity = Math.min(0.68, logoMat.opacity + 0.045);
      }
      const breath = 1 + Math.sin(t * 1.4) * 0.03;
      logoMesh.scale.setScalar(breath);
      logoGroup.rotation.y = smoothX * 0.22 + Math.sin(t * 0.45) * 0.08;
      logoGroup.rotation.x = -smoothY * 0.14 + Math.cos(t * 0.35) * 0.04;
      logoMesh.position.y = Math.sin(t * 0.9) * 0.25;

      ring1.rotation.z = t * 0.18;
      ring2.rotation.z = -t * 0.14;

      // Drift sparks upward
      const sAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < SPARK_COUNT; i++) {
        sArr[i * 3 + 1] += sparkSpeed[i] * 0.014;
        if (sArr[i * 3 + 1] > 12) {
          sArr[i * 3 + 1] = -6;
        }
      }
      sAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      logoGeo.dispose();
      logoMat.dispose();
      if (logoTex) logoTex.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="spatial-webgl-backdrop" aria-hidden="true">
      <div ref={mountRef} className="spatial-webgl-canvas" />
      <div className="spatial-horizon-vignette" />
    </div>
  );
}
