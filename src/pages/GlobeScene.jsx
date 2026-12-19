import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useLove } from '../context/LoveContext';
import {
  GLOBE_DISPLAY_LANGUAGE_COUNT,
  GLOBE_DISPLAY_SENTENCE_COUNT,
  LANGUAGES,
} from '../data/languages';
import { getGlobeQuotes } from '../data/quotes';
import { getDeviceTier } from '../utils/deviceTier';
import {
  createGlowSpriteTexture,
  createHeroPhraseTexture,
  createTextAtlas,
  disposeObject3D,
} from '../utils/textAtlas';
import { sampleWorldLandPoints } from '../utils/worldLandMask';

const SCENE_DURATION_MS = 25000;
const GLOBE_RADIUS = 3.2;

export default function GlobeScene() {
  const { name, autoLoop, loopCount, audio, cinemaMode } = useLove();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const quotes = useMemo(() => getGlobeQuotes(name || 'my love'), [name]);
  const activeQuote = quotes[loopCount % quotes.length];

  const [sentencesCount, setSentencesCount] = useState(0);
  const [languagesCount, setLanguagesCount] = useState(0);
  const [showSubtitle, setShowSubtitle] = useState(false);

  const audioRef = useRef(audio);
  const autoLoopRef = useRef(autoLoop);
  const loopCountRef = useRef(loopCount);
  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);
  useEffect(() => {
    autoLoopRef.current = autoLoop;
  }, [autoLoop]);
  useEffect(() => {
    loopCountRef.current = loopCount;
  }, [loopCount]);

  // Smooth monospace counter tick-up
  useEffect(() => {
    const start = performance.now();
    const duration = 6800;
    let raf;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setSentencesCount(Math.round(eased * GLOBE_DISPLAY_SENTENCE_COUNT));
      setLanguagesCount(Math.round(eased * GLOBE_DISPLAY_LANGUAGE_COUNT));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const tier = getDeviceTier();
    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050205, 0.036);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    const loopAngleShift = (loopCountRef.current % 4) * 0.45;
    const computeBaseZ = (w, h) => {
      const aspect = w / Math.max(1, h);
      const base = tier.isMobile ? 10.6 : 9.2;
      return aspect < 0.85 ? Math.min(18.5, base * (0.88 / Math.max(0.46, aspect))) : base;
    };
    let baseZ = computeBaseZ(width, height);
    camera.position.set(
      Math.sin(loopAngleShift) * 2.2,
      1.6 + (loopCountRef.current % 2) * 0.65,
      baseZ
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !tier.isMobile,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(tier.dpr);
    renderer.setClearColor(0x050205, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const onContextLost = (e) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 17.5;
    controls.autoRotate = false;

    let userInteracting = false;
    let lastUserTouch = -99999;
    controls.addEventListener('start', () => {
      userInteracting = true;
      lastUserTouch = performance.now();
    });
    controls.addEventListener('end', () => {
      userInteracting = false;
      lastUserTouch = performance.now();
    });

    const globeGroup = new THREE.Group();
    globeGroup.rotation.z = 0.18;
    globeGroup.rotation.y = loopAngleShift;
    scene.add(globeGroup);

    // 1. Subtle deep-space obsidian core sphere to give realistic front/back separation
    const coreGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 0.96, 48, 48);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x0c0412,
      transparent: true,
      opacity: 0.72,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(coreMesh);

    // Delicate latitude/longitude wireframe shimmer sphere
    const wireGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 0.985, 28, 18);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xff7eb9,
      wireframe: true,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // 2. Custom GLSL Fresnel Atmospheric Halo (audio-reactive pulse!)
    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.18, 64, 64);
    const atmoUniforms = {
      uColorA: { value: new THREE.Color('#ff7eb9') },
      uColorB: { value: new THREE.Color('#c084fc') },
      uPulse: { value: 0.0 },
    };
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: atmoUniforms,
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
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uPulse;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPos))), 3.1);
          vec3 col = mix(uColorB, uColorA, fresnel);
          float intensity = fresnel * (0.68 + uPulse * 0.55);
          gl_FragColor = vec4(col * intensity, intensity * 0.85);
        }
      `,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    globeGroup.add(atmoMesh);

    // Inner soft rim sheen
    const innerRimGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.02, 48, 48);
    const innerRimUniforms = { uPulse: { value: 0.0 } };
    const innerRimMat = new THREE.ShaderMaterial({
      uniforms: innerRimUniforms,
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
        uniform float uPulse;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 2.6);
          vec3 col = mix(vec3(0.49, 0.82, 0.99), vec3(1.0, 0.49, 0.72), fresnel);
          float a = fresnel * (0.42 + uPulse * 0.25);
          gl_FragColor = vec4(col, a);
        }
      `,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(innerRimGeo, innerRimMat));

    // 3. Authentic Continents built from glowing magenta-pink points
    const glowTex = createGlowSpriteTexture('#fff7fb', '#ff7eb9', 'rgba(192,132,252,0)');
    const landPts = sampleWorldLandPoints(tier.globeLandPoints, GLOBE_RADIUS * 1.005);
    const landPositions = new Float32Array(landPts.length * 3);
    const landColors = new Float32Array(landPts.length * 3);
    const cPink = new THREE.Color('#ff6eb4');
    const cSoft = new THREE.Color('#ffd4ea');
    const cViolet = new THREE.Color('#c084fc');
    const tmpColor = new THREE.Color();

    landPts.forEach((p, i) => {
      landPositions[i * 3] = p.x;
      landPositions[i * 3 + 1] = p.y;
      landPositions[i * 3 + 2] = p.z;

      const r = Math.random();
      if (r < 0.55) tmpColor.copy(cPink).lerp(cSoft, Math.random() * 0.45);
      else if (r < 0.85) tmpColor.copy(cSoft);
      else tmpColor.copy(cViolet);
      landColors[i * 3] = tmpColor.r;
      landColors[i * 3 + 1] = tmpColor.g;
      landColors[i * 3 + 2] = tmpColor.b;
    });

    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute('position', new THREE.BufferAttribute(landPositions, 3));
    landGeo.setAttribute('color', new THREE.BufferAttribute(landColors, 3));
    const landMat = new THREE.PointsMaterial({
      size: tier.isMobile ? 0.14 : 0.115,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const landPointsMesh = new THREE.Points(landGeo, landMat);
    globeGroup.add(landPointsMesh);

    // 4. Multilingual "I love you" micro-text sprites wrapping continents via InstancedMesh
    const atlas = createTextAtlas(LANGUAGES, name, {
      cols: 4,
      rows: 8,
      cellWidth: tier.atlasCellW,
      cellHeight: tier.atlasCellH,
      fontSize: tier.atlasFont,
      includeNameEvery: 4,
      primaryColor: '#ffe8f4',
      glowColor: 'rgba(255, 110, 185, 0.92)',
    });

    // Plane geometry with custom UV offset attribute so each instance picks its own language cell
    const cardGeo = new THREE.PlaneGeometry(0.92, 0.23);
    const uvOffsetAttr = new Float32Array(tier.globeTextInstances * 2);
    cardGeo.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(uvOffsetAttr, 2));

    const textMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: atlas.texture },
        uCellSize: { value: new THREE.Vector2(1 / atlas.cols, 1 / atlas.rows) },
        uOpacity: { value: 0.88 },
        uPulse: { value: 0.0 },
      },
      vertexShader: `
        attribute vec2 aUvOffset;
        uniform vec2 uCellSize;
        varying vec2 vUv;
        void main() {
          vUv = uv * uCellSize + aUvOffset;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        uniform float uPulse;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.04) discard;
          vec3 col = tex.rgb * (1.0 + uPulse * 0.28);
          gl_FragColor = vec4(col, tex.a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const textInstanced = new THREE.InstancedMesh(cardGeo, textMat, tier.globeTextInstances);
    const dummy = new THREE.Object3D();
    const outVec = new THREE.Vector3();

    for (let i = 0; i < tier.globeTextInstances; i++) {
      // 72% pinned over continents, 28% gently orbiting in halo shells
      const onContinent = i < tier.globeTextInstances * 0.72 && landPts.length > 0;
      let x, y, z;
      if (onContinent) {
        const pt = landPts[i % landPts.length];
        const lift = 1.02 + Math.random() * 0.08;
        x = pt.x * lift;
        y = pt.y * lift;
        z = pt.z * lift;
      } else {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const r = GLOBE_RADIUS * (1.12 + Math.random() * 0.65);
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.cos(phi);
        z = r * Math.sin(phi) * Math.sin(theta);
      }

      dummy.position.set(x, y, z);
      outVec.set(x, y, z).multiplyScalar(2);
      dummy.lookAt(outVec);
      const scale = onContinent ? 0.56 + Math.random() * 0.42 : 0.75 + Math.random() * 0.5;
      dummy.scale.set(scale, scale, 1);
      dummy.updateMatrix();
      textInstanced.setMatrixAt(i, dummy.matrix);

      const cellIdx = i % atlas.totalCells;
      const col = cellIdx % atlas.cols;
      const row = Math.floor(cellIdx / atlas.cols);
      uvOffsetAttr[i * 2] = col / atlas.cols;
      uvOffsetAttr[i * 2 + 1] = 1 - (row + 1) / atlas.rows;
    }
    textInstanced.instanceMatrix.needsUpdate = true;
    globeGroup.add(textInstanced);

    // 5. Delicate tilted orbital rings
    const ringGroup = new THREE.Group();
    const createOrbitalRing = (radius, color, opacity, rotX, rotZ) => {
      const geo = new THREE.TorusGeometry(radius, 0.012, 8, 128);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = rotX;
      mesh.rotation.z = rotZ;
      return mesh;
    };
    const ring1 = createOrbitalRing(GLOBE_RADIUS * 1.38, 0xff9ecb, 0.34, Math.PI * 0.44, 0.25);
    const ring2 = createOrbitalRing(GLOBE_RADIUS * 1.56, 0xc084fc, 0.22, Math.PI * 0.52, -0.38);
    const ring3 = createOrbitalRing(GLOBE_RADIUS * 1.75, 0x7dd3fc, 0.14, Math.PI * 0.36, 0.62);
    ringGroup.add(ring1, ring2, ring3);
    globeGroup.add(ringGroup);

    // 5b. Traveling glowing love-arc trails curving between continents
    const arcCount = tier.isMobile ? 7 : 12;
    const arcLines = [];
    for (let i = 0; i < arcCount; i++) {
      if (landPts.length < 4) break;
      const a = landPts[Math.floor((i * 197) % landPts.length)];
      const b = landPts[Math.floor((i * 571 + 113) % landPts.length)];
      const vA = new THREE.Vector3(a.x, a.y, a.z);
      const vB = new THREE.Vector3(b.x, b.y, b.z);
      const midPt = vA.clone().add(vB).multiplyScalar(0.5);
      const dist = vA.distanceTo(vB);
      if (dist < 1.2) continue;
      midPt.normalize().multiplyScalar(GLOBE_RADIUS + 0.55 + dist * 0.22);
      const curve = new THREE.QuadraticBezierCurve3(vA, midPt, vB);
      const pts = curve.getPoints(36);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const arcMat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0xff9fd0 : 0xd8b4fe,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(arcGeo, arcMat);
      globeGroup.add(line);
      arcLines.push({ line, phase: Math.random() * Math.PI * 2 });
    }

    // 6. Floating Hero Phrase Cards for the dramatic 7s–19s camera fly-in
    const heroGroup = new THREE.Group();
    const heroMeshes = [];
    const heroGeo = new THREE.PlaneGeometry(tier.isMobile ? 2.25 : 2.6, tier.isMobile ? 0.56 : 0.65);

    for (let i = 0; i < tier.globeHeroCards; i++) {
      const entry = LANGUAGES[(i * 3) % LANGUAGES.length];
      const tex = createHeroPhraseTexture(entry, name, i % 2 === 0 ? '#ff7eb9' : '#c084fc');
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(heroGeo, mat);
      const angle = (i / tier.globeHeroCards) * Math.PI * 2;
      const layer = i % 3;
      const r = GLOBE_RADIUS * (1.28 + layer * 0.38);
      mesh.position.set(
        Math.cos(angle) * r,
        (Math.random() - 0.5) * GLOBE_RADIUS * 1.6,
        Math.sin(angle) * r
      );
      mesh.userData = { baseAngle: angle, radius: r, speed: 0.08 + Math.random() * 0.08, bob: Math.random() * Math.PI * 2 };
      heroGroup.add(mesh);
      heroMeshes.push(mesh);
    }
    scene.add(heroGroup);

    // 7. Deep space background starfield
    const starCount = tier.globeStars;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 48;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTex,
      color: 0xfce7f3,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Resize listener with dynamic mobile aspect camera fitting
    const handleResize = () => {
      if (!container) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      baseZ = computeBaseZ(width, height);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    // Main render loop with frame-rate-independent dt & 25s cinematic choreography
    let rafId;
    const startTime = performance.now();
    let lastFrameTime = startTime;
    let hasTriggeredSub = false;
    let hasNavigated = false;
    const desiredCamPos = new THREE.Vector3();
    const zeroTarget = new THREE.Vector3(0, 0, 0);

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;
      const stepScale = dt * 60;
      const elapsedMs = now - startTime;
      const t = elapsedMs * 0.001;
      const energy = audioRef.current.sampleEnergy(now);
      const bass = energy.bass;
      const mid = energy.mid;

      // Audio-reactive glow halo & ring breathing
      atmoUniforms.uPulse.value = bass * 0.9 + mid * 0.35;
      innerRimUniforms.uPulse.value = bass * 0.7;
      textMat.uniforms.uPulse.value = mid;
      const haloScale = 1 + bass * 0.055;
      atmoMesh.scale.set(haloScale, haloScale, haloScale);
      ring1.rotation.z += (0.0016 + mid * 0.002) * stepScale;
      ring2.rotation.z -= 0.0012 * stepScale;
      ring3.rotation.y += 0.0009 * stepScale;

      // Breathing love-arc connections across continents
      for (let i = 0; i < arcLines.length; i++) {
        const a = arcLines[i];
        a.line.material.opacity = 0.16 + (0.28 + bass * 0.25) * (0.5 + 0.5 * Math.sin(t * 1.4 + a.phase));
      }

      // Gentle frame-rate-independent globe axial rotation
      globeGroup.rotation.y += (0.0021 + mid * 0.0014) * stepScale;
      starField.rotation.y += 0.00024 * stepScale;

      // Gently orbit & billboard hero phrase cards toward camera
      for (let i = 0; i < heroMeshes.length; i++) {
        const m = heroMeshes[i];
        const ang = m.userData.baseAngle + t * m.userData.speed;
        m.position.x = Math.cos(ang) * m.userData.radius;
        m.position.z = Math.sin(ang) * m.userData.radius;
        m.position.y += Math.sin(t * 0.8 + m.userData.bob) * 0.09 * dt;
        m.quaternion.copy(camera.quaternion);
      }

      // Choreography timeline (yields immediately when user spins/zooms OrbitControls)
      const idleSinceTouch = (now - lastUserTouch) * 0.001;
      if (!userInteracting && idleSinceTouch > 3.2) {
        if (t < 7) {
          const p = t / 7;
          const ease = p * p * (3 - 2 * p);
          desiredCamPos.set(
            Math.sin(t * 0.18 + loopAngleShift) * 2.2,
            1.7 - ease * 0.5,
            baseZ - ease * 0.8
          );
        } else if (t < 19) {
          const p = (t - 7) / 12;
          const arc = Math.sin(p * Math.PI);
          const orbitAng = p * Math.PI * 1.15 + loopAngleShift;
          const dist = Math.max(5.2, baseZ - 0.8 - arc * (tier.isMobile ? baseZ * 0.44 : 4.1));
          desiredCamPos.set(
            Math.sin(orbitAng) * dist * 0.65,
            Math.sin(p * Math.PI * 2) * 1.4,
            Math.cos(orbitAng) * dist
          );
        } else {
          const p = Math.min(1, (t - 19) / 6);
          const ease = 1 - Math.pow(1 - p, 3);
          desiredCamPos.set(
            Math.sin(t * 0.12) * 1.6,
            0.9 + ease * 0.65,
            baseZ * 0.9 + ease * 1.6
          );
        }
        const lerpAmt = 1 - Math.pow(1 - 0.028, stepScale);
        camera.position.lerp(desiredCamPos, lerpAmt);
        controls.target.lerp(zeroTarget, 1 - Math.pow(1 - 0.045, stepScale));
      }

      if (t >= 18.8 && !hasTriggeredSub) {
        hasTriggeredSub = true;
        setShowSubtitle(true);
      }

      if (elapsedMs >= SCENE_DURATION_MS && autoLoopRef.current && !hasNavigated) {
        hasNavigated = true;
        navigate('/rose');
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeObject3D(scene);
      glowTex.dispose();
      atlas.texture.dispose();
      heroGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [name, navigate]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050205]">
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* Minimal Top-Left Monospace Live Counters (notch safe-area aware) */}
      {!cinemaMode && (
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.25 }}
          className="pointer-events-none fixed left-4 z-20 flex flex-col gap-0.5 sm:left-7 sm:gap-1"
          style={{ top: 'max(16px, env(safe-area-inset-top))' }}
        >
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-mono text-base font-light tracking-wider text-rose-100 text-glow-rose sm:text-xl">
              {sentencesCount.toLocaleString()}
            </span>
            <span className="font-mono text-[9.5px] tracking-[0.18em] uppercase text-rose-200/58 sm:text-[10px]">
              sentences
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-mono text-xs font-light tracking-wider text-violet-200/90 sm:text-base">
              {languagesCount}
            </span>
            <span className="font-mono text-[9.5px] tracking-[0.18em] uppercase text-violet-200/52 sm:text-[10px]">
              languages
            </span>
          </div>
        </motion.div>
      )}

      {/* Subtle Poetic Subtitle (revealed at 19s–25s, always clear of bottom Dock) */}
      {!cinemaMode && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-5 text-center"
          style={{ bottom: 'calc(78px + env(safe-area-inset-bottom))' }}
        >
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: showSubtitle ? 1 : 0, y: showSubtitle ? 0 : 14 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl font-serif text-[clamp(1.15rem,4.2vw,2rem)] font-light italic leading-snug text-rose-50 text-glow-rose"
          >
            {activeQuote}
          </motion.p>
        </div>
      )}
    </div>
  );
}
