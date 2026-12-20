import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';

export default function CricketHoloScene() {
  const mountRef = useRef(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglError(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030616, 0.048);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 2.15, 9.6);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    // ================= LIGHTING (Neon Pink, Purple, Electric Blue) =================
    const ambient = new THREE.AmbientLight(0x161b3a, 1.4);
    scene.add(ambient);

    const blueLight = new THREE.PointLight(0x00d4ff, 18, 22);
    blueLight.position.set(-4.5, 4.2, 4.5);
    scene.add(blueLight);

    const pinkLight = new THREE.PointLight(0xff2e93, 18, 22);
    pinkLight.position.set(3.5, 3.6, 3.5);
    scene.add(pinkLight);

    const purpleLight = new THREE.PointLight(0xa855f7, 15, 25);
    purpleLight.position.set(-1.5, 6.0, -4.0);
    scene.add(purpleLight);

    const rimSpot = new THREE.SpotLight(0x00e5ff, 30, 30, Math.PI / 4, 0.6);
    rimSpot.position.set(-2.5, 8.5, -2.5);
    scene.add(rimSpot);

    // ================= STADIUM FLOOR & GLOWING GRID =================
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x030714,
      roughness: 0.22,
      metalness: 0.85
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const gridMain = new THREE.GridHelper(48, 48, 0x00d4ff, 0x2e1065);
    gridMain.position.y = 0.01;
    gridMain.material.transparent = true;
    gridMain.material.opacity = 0.42;
    scene.add(gridMain);

    // Glowing Pitch Strip
    const pitchGroup = new THREE.Group();
    const pitchBase = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 16),
      new THREE.MeshBasicMaterial({
        color: 0x0b1636,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide
      })
    );
    pitchBase.rotation.x = -Math.PI / 2;
    pitchBase.position.y = 0.015;
    pitchGroup.add(pitchBase);

    const pitchBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 0.02, 16)),
      new THREE.LineBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.75 })
    );
    pitchBorder.position.y = 0.02;
    pitchGroup.add(pitchBorder);

    // Crease glow line
    const creaseMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xff2e93, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    creaseMesh.rotation.x = -Math.PI / 2;
    creaseMesh.position.set(0, 0.025, 0.4);
    pitchGroup.add(creaseMesh);

    scene.add(pitchGroup);

    // ================= STADIUM RING & FLOODLIGHT BEAMS =================
    const stadiumGroup = new THREE.Group();
    const stadiumRing = new THREE.Mesh(
      new THREE.TorusGeometry(13.5, 0.06, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.45 })
    );
    stadiumRing.rotation.x = Math.PI / 2;
    stadiumRing.position.y = 4.5;
    stadiumGroup.add(stadiumRing);

    const beamColors = [0x00d4ff, 0xff2e93, 0xa855f7, 0x00d4ff];
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.4, 14, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: beamColors[i],
          transparent: true,
          opacity: 0.055,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      beam.position.set(Math.cos(angle) * 11.5, 6.2, Math.sin(angle) * 11.5);
      beam.lookAt(0, 1.2, 0);
      beam.rotateX(Math.PI / 2);
      stadiumGroup.add(beam);
    }
    scene.add(stadiumGroup);

    // ================= HOLOGRAM SHADER MATERIAL =================
    const holoUniforms = {
      uTime: { value: 0 },
      uColorPrimary: { value: new THREE.Color(0x00d4ff) },
      uColorSecondary: { value: new THREE.Color(0xff2e93) }
    };

    const holoShaderMat = new THREE.ShaderMaterial({
      uniforms: holoUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vec4 mvPos = viewMatrix * worldPos;
          vViewPos = -mvPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorPrimary;
        uniform vec3 uColorSecondary;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;
        void main() {
          vec3 normal = normalize(vNormal);
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.2);
          float scan = sin(vWorldPos.y * 28.0 - uTime * 5.0) * 0.5 + 0.5;
          float pulse = sin(vWorldPos.y * 3.0 - uTime * 2.2) * 0.5 + 0.5;
          vec3 col = mix(uColorPrimary, uColorSecondary, clamp(pulse * 0.6 + fresnel * 0.4, 0.0, 1.0));
          float alpha = clamp(0.16 + fresnel * 0.85 + scan * 0.16, 0.0, 0.95);
          gl_FragColor = vec4(col * (1.1 + fresnel * 0.8), alpha);
        }
      `
    });

    const wireCyanMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42
    });

    const wirePinkMat = new THREE.LineBasicMaterial({
      color: 0xff2e93,
      transparent: true,
      opacity: 0.72
    });

    function createHoloPart(geometry, mat = holoShaderMat, wireMat = wireCyanMat) {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, mat);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 24), wireMat);
      group.add(mesh);
      group.add(edges);
      return group;
    }

    // ================= 3D HOLOGRAPHIC CRICKET BATSMAN =================
    const playerAnchor = new THREE.Group();
    const isDesktop = () => (container.clientWidth || window.innerWidth) >= 1024;
    playerAnchor.position.set(isDesktop() ? -1.85 : 0, 0, 0);
    scene.add(playerAnchor);

    // Hologram Emitter Pedestal & Energy Waves
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 64),
      new THREE.MeshBasicMaterial({
        color: 0x00d4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.03;
    playerAnchor.add(baseRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.65, 64),
      new THREE.MeshBasicMaterial({
        color: 0xff2e93,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.035;
    playerAnchor.add(innerRing);

    // Energy Wave Rings
    const energyWaves = [];
    for (let i = 0; i < 3; i++) {
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 0.92, 64),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x00d4ff : 0xff2e93,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending
        })
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.y = 0.04;
      wave.userData.phase = i / 3;
      playerAnchor.add(wave);
      energyWaves.push(wave);
    }

    // Wickets behind the batsman
    const wicketGroup = new THREE.Group();
    wicketGroup.position.set(-0.1, 0, -1.15);
    for (const sx of [-0.14, 0, 0.14]) {
      const stump = createHoloPart(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 10), holoShaderMat, wirePinkMat);
      stump.position.set(sx, 0.44, 0);
      wicketGroup.add(stump);
    }
    const bails = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xff2e93 })
    );
    bails.position.set(0, 0.89, 0);
    wicketGroup.add(bails);
    playerAnchor.add(wicketGroup);

    // Articulated Batsman Rig
    const batsman = new THREE.Group();
    batsman.rotation.y = 0.42;
    playerAnchor.add(batsman);

    // Legs & Batting Pads
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.22, 0.95, 0.18);
    leftLeg.rotation.set(-0.18, 0.1, -0.1);
    const lThigh = createHoloPart(new THREE.CapsuleGeometry(0.11, 0.34, 6, 12));
    lThigh.position.y = -0.22;
    const lPad = createHoloPart(new THREE.BoxGeometry(0.24, 0.5, 0.22));
    lPad.position.set(0, -0.64, 0.03);
    const lShoe = createHoloPart(new THREE.BoxGeometry(0.18, 0.11, 0.32));
    lShoe.position.set(0, -0.92, 0.08);
    leftLeg.add(lThigh, lPad, lShoe);
    batsman.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.22, 0.95, -0.14);
    rightLeg.rotation.set(0.22, -0.15, 0.12);
    const rThigh = createHoloPart(new THREE.CapsuleGeometry(0.11, 0.34, 6, 12));
    rThigh.position.y = -0.22;
    const rPad = createHoloPart(new THREE.BoxGeometry(0.24, 0.5, 0.22));
    rPad.position.set(0, -0.64, 0.03);
    const rShoe = createHoloPart(new THREE.BoxGeometry(0.18, 0.11, 0.32));
    rShoe.position.set(0, -0.92, 0.08);
    rightLeg.add(rThigh, rPad, rShoe);
    batsman.add(rightLeg);

    // Upper Body Group (for breathing/sway animation)
    const upperBody = new THREE.Group();
    upperBody.position.set(0, 0.98, 0.02);
    upperBody.rotation.set(0.18, -0.22, 0.04);
    batsman.add(upperBody);

    // Pelvis + Torso + Shoulders
    const pelvis = createHoloPart(new THREE.CylinderGeometry(0.21, 0.23, 0.2, 14));
    pelvis.position.y = 0.05;
    const torso = createHoloPart(new THREE.CylinderGeometry(0.27, 0.2, 0.62, 16));
    torso.position.y = 0.44;
    const chestArmor = createHoloPart(new THREE.BoxGeometry(0.56, 0.24, 0.32));
    chestArmor.position.y = 0.66;
    upperBody.add(pelvis, torso, chestArmor);

    // Head + Cricket Helmet + Grille
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.94, 0.06);
    headGroup.rotation.set(-0.08, 0.35, 0);
    const helmetShell = createHoloPart(new THREE.SphereGeometry(0.19, 18, 16));
    const visorPeak = createHoloPart(new THREE.BoxGeometry(0.26, 0.04, 0.2));
    visorPeak.position.set(0, 0.03, 0.16);
    visorPeak.rotation.x = 0.18;
    const grille = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.22, 0.12, 0.12)),
      wirePinkMat
    );
    grille.position.set(0, -0.07, 0.16);
    headGroup.add(helmetShell, visorPeak, grille);
    upperBody.add(headGroup);

    // Arms + Batting Gloves + Neon Cricket Bat (Classic High Backlift / Drive Stance)
    const armRig = new THREE.Group();
    armRig.position.set(0.15, 0.68, 0.14);
    upperBody.add(armRig);

    const leadArm = createHoloPart(new THREE.CapsuleGeometry(0.075, 0.44, 6, 10));
    leadArm.position.set(-0.32, -0.14, 0.18);
    leadArm.rotation.set(0.55, 0.2, 0.65);

    const trailArm = createHoloPart(new THREE.CapsuleGeometry(0.075, 0.44, 6, 10));
    trailArm.position.set(0.14, -0.14, 0.18);
    trailArm.rotation.set(0.6, -0.2, -0.45);

    const gloves = createHoloPart(new THREE.BoxGeometry(0.2, 0.16, 0.18), holoShaderMat, wirePinkMat);
    gloves.position.set(-0.06, -0.26, 0.36);

    armRig.add(leadArm, trailArm, gloves);

    // Glowing Cricket Bat
    const batGroup = new THREE.Group();
    batGroup.position.set(-0.06, -0.26, 0.38);
    batGroup.rotation.set(0.65, 0.25, -0.78);

    const batHandle = createHoloPart(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 10), holoShaderMat, wirePinkMat);
    batHandle.position.y = 0.12;

    const batBladeMat = new THREE.MeshBasicMaterial({
      color: 0x00d4ff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending
    });
    const batBlade = createHoloPart(new THREE.BoxGeometry(0.16, 0.72, 0.045), batBladeMat, wirePinkMat);
    batBlade.position.y = -0.38;

    // Neon Bat Glow Core
    const batCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.68, 0.02),
      new THREE.MeshBasicMaterial({
        color: 0xff2e93,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending
      })
    );
    batCore.position.y = -0.38;

    batGroup.add(batHandle, batBlade, batCore);
    armRig.add(batGroup);

    // ================= ANIMATED CRICKET BALL + GLOWING TRAIL =================
    const ballGroup = new THREE.Group();
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xff2e93 })
    );
    const ballHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x00d4ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending
      })
    );
    ballGroup.add(ballMesh, ballHalo);
    scene.add(ballGroup);

    const trailCount = 42;
    const trailPositions = new Float32Array(trailCount * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.PointsMaterial({
      color: 0x00e5ff,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ballTrail = new THREE.Points(trailGeo, trailMat);
    scene.add(ballTrail);

    const ballCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.5, 1.8, 5.8),
      new THREE.Vector3(-2.3, 0.5, 2.5),
      new THREE.Vector3(-1.4, 0.95, 0.6),
      new THREE.Vector3(1.8, 2.3, -1.8),
      new THREE.Vector3(4.8, 3.1, -5.0)
    ]);

    // ================= FLOATING DIGITAL PARTICLES =================
    const particleCount = 260;
    const pPos = new Float32Array(particleCount * 3);
    const pCol = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color(0x00d4ff),
      new THREE.Color(0xff2e93),
      new THREE.Color(0xa855f7)
    ];

    for (let i = 0; i < particleCount; i++) {
      const r = 1.1 + Math.random() * 6.5;
      const theta = Math.random() * Math.PI * 2;
      pPos[i * 3] = Math.cos(theta) * r + (isDesktop() ? -1.8 : 0);
      pPos[i * 3 + 1] = Math.random() * 5.2;
      pPos[i * 3 + 2] = Math.sin(theta) * r;
      const c = palette[i % palette.length];
      pCol[i * 3] = c.r;
      pCol[i * 3 + 1] = c.g;
      pCol[i * 3 + 2] = c.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        size: 0.065,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    scene.add(particles);

    // ================= GSAP INTRO CAMERA ZOOM & PARALLAX =================
    const camState = { z: 9.6, baseX: 0, baseY: 2.15 };
    gsap.to(camState, {
      z: 6.1,
      duration: 2.0,
      ease: 'power3.out'
    });

    const mouseTarget = { x: 0, y: 0 };
    const mouseCurrent = { x: 0, y: 0 };

    const handlePointerMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      mouseTarget.x = (clientX / window.innerWidth - 0.5) * 2;
      mouseTarget.y = (clientY / window.innerHeight - 0.5) * 2;
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('touchmove', handlePointerMove, { passive: true });

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      playerAnchor.position.x = w >= 1024 ? -1.85 : 0;
    });
    resizeObserver.observe(container);

    // ================= RENDER LOOP =================
    const clock = new THREE.Clock();
    let frameId;
    const trailHistory = [];

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      holoUniforms.uTime.value = elapsed;

      // Damped mouse parallax + gentle camera breathing
      mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.05;
      mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.05;

      camera.position.x = camState.baseX + mouseCurrent.x * 0.55 + Math.sin(elapsed * 0.35) * 0.12;
      camera.position.y = camState.baseY - mouseCurrent.y * 0.3 + Math.cos(elapsed * 0.45) * 0.06;
      camera.position.z = camState.z;
      camera.lookAt(isDesktop() ? -0.55 : 0, 1.35, 0);

      // Slow holographic batsman rotation & stance breathing
      batsman.rotation.y = 0.42 + Math.sin(elapsed * 0.55) * 0.32;
      upperBody.rotation.x = 0.18 + Math.sin(elapsed * 1.4) * 0.035;
      armRig.rotation.z = Math.sin(elapsed * 1.4) * 0.04;

      // Energy wave pulses expanding from pedestal
      for (const wave of energyWaves) {
        const p = (elapsed * 0.42 + wave.userData.phase) % 1;
        const s = 1 + p * 2.4;
        wave.scale.set(s, s, 1);
        wave.material.opacity = (1 - p) * 0.55;
      }

      // Animated cricket ball sweeping across screen with trail
      const ballT = (elapsed * 0.36) % 1;
      const pos = ballCurve.getPointAt(ballT);
      ballGroup.position.copy(pos);
      ballGroup.rotation.x += 0.25;
      ballGroup.rotation.z += 0.18;

      trailHistory.unshift(pos.clone());
      if (trailHistory.length > trailCount) trailHistory.pop();
      for (let i = 0; i < trailCount; i++) {
        const pt = trailHistory[i] || pos;
        trailPositions[i * 3] = pt.x;
        trailPositions[i * 3 + 1] = pt.y;
        trailPositions[i * 3 + 2] = pt.z;
      }
      trailGeo.attributes.position.needsUpdate = true;

      // Floating digital particles drifting upward
      const attr = particleGeo.attributes.position;
      for (let i = 0; i < particleCount; i++) {
        let py = attr.getY(i) + 0.008;
        if (py > 5.4) py = 0.1;
        attr.setY(i, py);
      }
      attr.needsUpdate = true;
      particles.rotation.y = elapsed * 0.05;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('touchmove', handlePointerMove);
      resizeObserver.disconnect();
      if (renderer.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-[#020512] via-[#0b1033] to-[#1a0730]" />
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
}
