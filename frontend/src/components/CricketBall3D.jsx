import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Realistic 3D rotating crimson leather cricket ball with raised white stitched seam
 * and subtle floating emerald/gold stadium particles using Three.js.
 * Gracefully falls back to a crisp SVG cricket ball when WebGL is unavailable.
 */
export default function CricketBall3D({ className = '' }) {
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    let scene;
    let camera;
    let frameId;
    let resizeObserver;
    let isDisposed = false;

    // Geometries & materials tracked for clean disposal
    const disposables = [];

    try {
      const width = container.clientWidth || 160;
      const height = container.clientHeight || 160;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(0, 0.25, 4.35);

      // Lighting for realistic leather sheen
      const ambient = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
      keyLight.position.set(3.5, 4.2, 4.5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x6ee7b7, 1.35);
      rimLight.position.set(-4.0, -1.5, -2.5);
      scene.add(rimLight);

      const fillLight = new THREE.PointLight(0xfde68a, 0.8, 12);
      fillLight.position.set(-2.5, 2.5, 3.0);
      scene.add(fillLight);

      // Create subtle leather grain texture via canvas
      const texCanvas = document.createElement('canvas');
      texCanvas.width = 256;
      texCanvas.height = 256;
      const ctx = texCanvas.getContext('2d');
      const grad = ctx.createRadialGradient(110, 95, 20, 128, 128, 150);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(0.55, '#991b1b');
      grad.addColorStop(1, '#580c0c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Fine leather grain speckles
      for (let i = 0; i < 1600; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(x, y, 1.4, 1.4);
      }

      const leatherTexture = new THREE.CanvasTexture(texCanvas);
      leatherTexture.colorSpace = THREE.SRGBColorSpace;
      disposables.push(leatherTexture);

      const ballGroup = new THREE.Group();
      scene.add(ballGroup);

      // Main leather sphere
      const sphereGeo = new THREE.SphereGeometry(1, 48, 48);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: leatherTexture,
        roughness: 0.34,
        metalness: 0.12,
      });
      disposables.push(sphereGeo, sphereMat);
      const ballMesh = new THREE.Mesh(sphereGeo, sphereMat);
      ballGroup.add(ballMesh);

      // Central equatorial seam band (subtle dark groove)
      const grooveGeo = new THREE.TorusGeometry(1.003, 0.022, 12, 96);
      const grooveMat = new THREE.MeshStandardMaterial({
        color: 0x3b0707,
        roughness: 0.7,
      });
      disposables.push(grooveGeo, grooveMat);
      const grooveMesh = new THREE.Mesh(grooveGeo, grooveMat);
      ballGroup.add(grooveMesh);

      // Double white stitched seam rings
      const seamMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.45,
        emissive: 0x334155,
        emissiveIntensity: 0.15,
      });
      const stitchGeo = new THREE.CapsuleGeometry(0.016, 0.055, 4, 8);
      disposables.push(seamMat, stitchGeo);

      const stitchCount = 44;
      for (let i = 0; i < stitchCount; i++) {
        const angle = (i / stitchCount) * Math.PI * 2;
        [-0.048, 0.048].forEach((offsetZ, rowIdx) => {
          const r = Math.sqrt(Math.max(0.1, 1.015 * 1.015 - offsetZ * offsetZ));
          const stitch = new THREE.Mesh(stitchGeo, seamMat);
          stitch.position.set(Math.cos(angle) * r, Math.sin(angle) * r, offsetZ);
          stitch.lookAt(0, 0, offsetZ * 4);
          stitch.rotateZ(rowIdx === 0 ? 0.32 : -0.32);
          ballGroup.add(stitch);
        });
      }

      // Tilt the ball slightly for classic cricket seam presentation
      ballGroup.rotation.z = 0.38;
      ballGroup.rotation.x = 0.28;

      // Subtle floating cricket ground particles around the ball
      const particleCount = 34;
      const particlePositions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const radius = 1.35 + Math.random() * 0.9;
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * Math.PI;
        particlePositions[i * 3] = Math.cos(theta) * Math.cos(phi) * radius;
        particlePositions[i * 3 + 1] = Math.sin(phi) * radius * 0.85;
        particlePositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * radius;
      }

      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
      const particleMat = new THREE.PointsMaterial({
        color: 0xa7f3d0,
        size: 0.055,
        transparent: true,
        opacity: 0.78,
      });
      disposables.push(particleGeo, particleMat);
      const particles = new THREE.Points(particleGeo, particleMat);
      scene.add(particles);

      // Gentle mouse parallax
      let targetTiltX = 0;
      let targetTiltY = 0;
      const onPointerMove = (e) => {
        const rect = container.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        targetTiltY = nx * 0.45;
        targetTiltX = ny * 0.35;
      };
      const onPointerLeave = () => {
        targetTiltX = 0;
        targetTiltY = 0;
      };

      container.addEventListener('pointermove', onPointerMove);
      container.addEventListener('pointerleave', onPointerLeave);

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver((entries) => {
          if (isDisposed || !renderer || !camera) return;
          const entry = entries[0];
          if (!entry) return;
          const w = Math.max(80, Math.floor(entry.contentRect.width));
          const h = Math.max(80, Math.floor(entry.contentRect.height));
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        resizeObserver.observe(container);
      }

      const clock = new THREE.Clock();
      const animate = () => {
        if (isDisposed) return;
        const elapsed = clock.getElapsedTime();
        ballGroup.rotation.y = elapsed * 0.85 + targetTiltY;
        ballGroup.rotation.x = 0.28 + Math.sin(elapsed * 1.1) * 0.09 + targetTiltX;
        ballGroup.position.y = Math.sin(elapsed * 1.8) * 0.07;

        particles.rotation.y = -elapsed * 0.22;
        particles.rotation.z = Math.sin(elapsed * 0.4) * 0.08;

        renderer.render(scene, camera);
        frameId = requestAnimationFrame(animate);
      };
      animate();

      return () => {
        isDisposed = true;
        if (frameId) cancelAnimationFrame(frameId);
        container.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerleave', onPointerLeave);
        if (resizeObserver) resizeObserver.disconnect();
        disposables.forEach((d) => d?.dispose?.());
        renderer?.dispose?.();
        if (renderer?.domElement?.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglFailed(true);
    }
  }, []);

  if (webglFailed) {
    return (
      <div className={`relative flex items-center justify-center ${className}`} aria-hidden="true">
        <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-xl animate-[spin_14s_linear_infinite]">
          <defs>
            <radialGradient id="cricketBallFallback" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#b91c1c" />
              <stop offset="100%" stopColor="#450a0a" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill="url(#cricketBallFallback)" />
          <path d="M18 38 Q60 65 102 38" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" />
          <path d="M18 45 Q60 72 102 45" fill="none" stroke="#f1f5f9" strokeWidth="3" strokeDasharray="5 4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="3D rotating cricket ball"
    />
  );
}
