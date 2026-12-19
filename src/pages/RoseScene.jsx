import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useLove } from '../context/LoveContext';
import {
  LANGUAGES,
  ROSE_DISPLAY_LANGUAGE_COUNT,
  ROSE_DISPLAY_SENTENCE_COUNT,
} from '../data/languages';
import { getRoseQuotes } from '../data/quotes';
import { getDeviceTier } from '../utils/deviceTier';
import {
  createGlowSpriteTexture,
  createHeroPhraseTexture,
  createTextAtlas,
  disposeObject3D,
} from '../utils/textAtlas';

const SCENE_DURATION_MS = 25000;
const GOLDEN_ANGLE = 2.399963229728653;

/**
 * Computes a local 3D point on a realistic cupped rose petal surface.
 * u in [0, 1] (width: 0 left edge, 1 right edge)
 * v in [0, 1] (length: 0 base stem attachment, 1 ruffled top lip)
 */
function evalPetalSurface(u, v, width, length, cupDepth, curlOut, out = new THREE.Vector3()) {
  const s = (u - 0.5) * 2; // -1..1
  // Heart-like rounded upper silhouette, narrow stem attachment base
  const widthProfile = Math.sin(Math.pow(v, 0.62) * Math.PI * 0.92);
  const topDip = Math.pow(Math.max(0, v - 0.8), 2) * (1 - s * s) * 0.45;
  const x = s * width * 0.5 * (0.2 + 0.85 * widthProfile);

  // Height along petal axis
  const y = (v - topDip * 0.25) * length;

  // Cupped inward curvature + graceful outward lip curl + gentle ripple
  const cup = (s * s) * cupDepth * Math.sin(v * Math.PI * 0.88);
  const curl = Math.pow(Math.max(0, v - 0.42) / 0.58, 2.2) * curlOut;
  const ruffle = Math.sin(u * Math.PI * 3.0) * 0.045 * Math.pow(v, 2.4);
  const z = -cup + curl + ruffle;

  return out.set(x, y, z);
}

/**
 * Creates a parametric curved petal BufferGeometry with smooth normals.
 */
function createPetalGeometry(width, length, cupDepth, curlOut, segU = 12, segV = 14) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();

  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      evalPetalSurface(u, v, width, length, cupDepth, curlOut, p);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c = (j + 1) * (segU + 1) + i;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a delicate curved leaf or sepal BufferGeometry.
 */
function createLeafGeometry(width, length, arch, segU = 6, segV = 10) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    const wProf = Math.sin(Math.pow(v, 0.72) * Math.PI);
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const s = (u - 0.5) * 2;
      const x = s * width * 0.5 * wProf;
      const y = v * length;
      const fold = Math.abs(s) * 0.08 * wProf;
      const z = Math.sin(v * Math.PI * 0.75) * arch - v * v * arch * 0.6 + fold;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c = (j + 1) * (segU + 1) + i;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export default function RoseScene() {
  const { name, autoLoop, loopCount, incrementLoop, audio, cinemaMode } = useLove();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const quotes = useMemo(() => getRoseQuotes(name || 'my love'), [name]);
  const activeQuote = quotes[loopCount % quotes.length];

  const [timesCount, setTimesCount] = useState(0);
  const [langsCount, setLangsCount] = useState(0);
  const [showSubtitle, setShowSubtitle] = useState(false);

  const audioRef = useRef(audio);
  const autoLoopRef = useRef(autoLoop);
  const incrementLoopRef = useRef(incrementLoop);
  const loopCountRef = useRef(loopCount);
  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);
  useEffect(() => {
    autoLoopRef.current = autoLoop;
  }, [autoLoop]);
  useEffect(() => {
    incrementLoopRef.current = incrementLoop;
  }, [incrementLoop]);
  useEffect(() => {
    loopCountRef.current = loopCount;
  }, [loopCount]);

  // Smooth live HUD counter tick-up
  useEffect(() => {
    const start = performance.now();
    const duration = 7400;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setTimesCount(Math.round(eased * ROSE_DISPLAY_SENTENCE_COUNT));
      setLangsCount(Math.round(eased * ROSE_DISPLAY_LANGUAGE_COUNT));
      if (t < 1) raf = requestAnimationFrame(tick);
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
    scene.fog = new THREE.FogExp2(0x050205, 0.042);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    const loopAngleShift = (loopCountRef.current % 4) * 0.65;
    const computeBaseDist = (w, h) => {
      const aspect = w / Math.max(1, h);
      const base = tier.isMobile ? 9.2 : 8.2;
      return aspect < 0.85 ? Math.min(15.2, base * (0.86 / Math.max(0.48, aspect))) : base;
    };
    let baseDist = computeBaseDist(width, height);
    camera.position.set(
      Math.sin(loopAngleShift) * 2.2,
      2.3,
      baseDist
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
    controls.minDistance = 2.6;
    controls.maxDistance = 14;
    controls.target.set(0, 0.85, 0);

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

    const roseRoot = new THREE.Group();
    roseRoot.position.y = 0.05;
    scene.add(roseRoot);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.35, 0);
    roseRoot.add(headGroup);

    // Subtle soft glowing heart core inside the inner bud
    const glowTex = createGlowSpriteTexture('#fff4f8', '#ff64a6', 'rgba(192,132,252,0)');
    const goldTex = createGlowSpriteTexture('#fffbe8', '#ffbe7b', 'rgba(255,126,185,0)');
    const greenTex = createGlowSpriteTexture('#eafff2', '#38ef7d', 'rgba(56,239,125,0)');

    const coreLightSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xff9ec6,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreLightSprite.position.set(0, 1.0, 0);
    coreLightSprite.scale.set(2.4, 2.4, 1);
    headGroup.add(coreLightSprite);

    // 1. Multi-layered Parametric Rose Petals (4 botanical tiers via Golden Angle)
    const petalCount = tier.isLowEnd ? 28 : 38;
    const petalRecords = [];
    const petalUniforms = {
      uPulse: { value: 0 },
      uBloom: { value: 0 },
    };

    const createPetalMaterial = (baseHex, edgeHex) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBaseColor: { value: new THREE.Color(baseHex) },
          uEdgeColor: { value: new THREE.Color(edgeHex) },
          uPulse: petalUniforms.uPulse,
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vUv = uv;
            vNormal = normalize(normalMatrix * normal);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uBaseColor;
          uniform vec3 uEdgeColor;
          uniform float uPulse;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 2.1);
            vec3 col = mix(uBaseColor, uEdgeColor, smoothstep(0.32, 1.0, vUv.y));
            float rimGlow = fresnel * (0.65 + uPulse * 0.45);
            float alpha = (0.14 + vUv.y * 0.24 + rimGlow * 0.48) * smoothstep(0.0, 0.14, vUv.y);
            col += uEdgeColor * rimGlow * 0.85;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

    const tierMaterials = [
      createPetalMaterial('#68082d', '#ff5498'), // Inner tight bud
      createPetalMaterial('#8c0e44', '#ff7eb9'), // Mid-inner cupped
      createPetalMaterial('#a2185c', '#ffb3d6'), // Mid-outer unfurling
      createPetalMaterial('#6f1b68', '#e5b8ff'), // Outer wide lush petals
    ];

    for (let i = 0; i < petalCount; i++) {
      const f = i / (petalCount - 1); // 0 = innermost bud, 1 = outermost petal
      const tierIdx = f < 0.22 ? 0 : f < 0.48 ? 1 : f < 0.76 ? 2 : 3;

      const angle = i * GOLDEN_ANGLE;
      const radialDist = 0.08 + Math.pow(f, 1.15) * 0.62;
      const pWidth = 0.56 + f * 1.48;
      const pLength = 0.92 + f * 0.98;
      const cupDepth = 0.34 + (1 - f) * 0.24;
      const curlOut = 0.16 + f * 0.68;

      const geo = createPetalGeometry(pWidth, pLength, cupDepth, curlOut);
      const mesh = new THREE.Mesh(geo, tierMaterials[tierIdx]);

      // Pivot positioned at flower receptacle base, rotated radially outward
      const pivot = new THREE.Group();
      pivot.rotation.y = angle;
      pivot.position.set(
        Math.sin(angle) * radialDist * 0.55,
        -f * 0.18 + (1 - f) * 0.12,
        Math.cos(angle) * radialDist * 0.55
      );

      // Hinge group tilts smoothly from closed bud angle to wide bloom angle
      const hinge = new THREE.Group();
      const closedTilt = 0.06 + f * 0.32; // tightly folded upward
      const openTilt = 0.2 + Math.pow(f, 0.85) * 1.18; // lush open rose bloom
      hinge.rotation.x = closedTilt;
      hinge.add(mesh);
      pivot.add(hinge);
      headGroup.add(pivot);

      petalRecords.push({
        pivot,
        hinge,
        closedTilt,
        openTilt,
        f,
        width: pWidth,
        length: pLength,
        cupDepth,
        curlOut,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 2. Glowing Neon-Emerald Stem (#38ef7d) drawing upward from 0s–4s
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -3.55, 0),
      new THREE.Vector3(-0.22, -2.35, 0.12),
      new THREE.Vector3(0.18, -0.95, -0.08),
      new THREE.Vector3(-0.04, 0.35, 0.04),
      new THREE.Vector3(0, 1.32, 0),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 80, 0.078, 12, false);
    const stemMat = new THREE.MeshBasicMaterial({
      color: 0x38ef7d,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    const stemTotalIndices = stemGeo.index ? stemGeo.index.count : 0;
    stemGeo.setDrawRange(0, 0);
    roseRoot.add(stemMesh);

    // Subtle soft glowing emerald aura tube around stem
    const stemGlowGeo = new THREE.TubeGeometry(stemCurve, 64, 0.145, 10, false);
    const stemGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38ef7d,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stemGlowMesh = new THREE.Mesh(stemGlowGeo, stemGlowMat);
    const stemGlowIndices = stemGlowGeo.index ? stemGlowGeo.index.count : 0;
    stemGlowGeo.setDrawRange(0, 0);
    roseRoot.add(stemGlowMesh);

    // Receptacle glow bulb where stem meets bloom
    const bulbSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: greenTex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    bulbSprite.position.set(0, 1.25, 0);
    bulbSprite.scale.set(0.95, 0.95, 1);
    roseRoot.add(bulbSprite);

    // 5 Emerald Sepals cradling the bud base
    const sepalGeo = createLeafGeometry(0.32, 1.12, 0.45);
    const sepalMat = new THREE.MeshBasicMaterial({
      color: 0x38ef7d,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sepalHinges = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.2;
      const spPivot = new THREE.Group();
      spPivot.rotation.y = ang;
      spPivot.position.set(0, -0.05, 0);
      const spHinge = new THREE.Group();
      spHinge.rotation.x = 0.55;
      const spMesh = new THREE.Mesh(sepalGeo, sepalMat);
      spHinge.add(spMesh);
      spPivot.add(spHinge);
      headGroup.add(spPivot);
      sepalHinges.push(spHinge);
    }

    // Two graceful sculpted stem leaves
    const leafGeo = createLeafGeometry(0.72, 1.55, 0.38);
    const leafMat = new THREE.MeshBasicMaterial({
      color: 0x38ef7d,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const leaf1Pos = stemCurve.getPoint(0.46);
    const leaf1 = new THREE.Mesh(leafGeo, leafMat);
    leaf1.position.copy(leaf1Pos);
    leaf1.rotation.set(0.55, 0.4, -1.05);
    leaf1.scale.set(0.01, 0.01, 0.01);
    roseRoot.add(leaf1);

    const leaf2Pos = stemCurve.getPoint(0.64);
    const leaf2 = new THREE.Mesh(leafGeo, leafMat);
    leaf2.position.copy(leaf2Pos);
    leaf2.rotation.set(0.48, -0.6, 1.12);
    leaf2.scale.set(0.01, 0.01, 0.01);
    roseRoot.add(leaf2);

    // 3. Instanced Multilingual Micro-Typography mapped onto petal surfaces (vortex -> bloom!)
    const atlas = createTextAtlas(LANGUAGES.slice(0, 117), name, {
      cols: 4,
      rows: 8,
      cellWidth: tier.atlasCellW,
      cellHeight: tier.atlasCellH,
      fontSize: tier.atlasFont,
      includeNameEvery: 3,
      primaryColor: '#ffe8f5',
      glowColor: 'rgba(255, 118, 186, 0.92)',
    });

    const instanceCount = tier.roseTextInstances;
    const textPlaneGeo = new THREE.PlaneGeometry(0.46, 0.115);
    const uvOffsetAttr = new Float32Array(instanceCount * 2);
    textPlaneGeo.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(uvOffsetAttr, 2));

    const textMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: atlas.texture },
        uCellSize: { value: new THREE.Vector2(1 / atlas.cols, 1 / atlas.rows) },
        uOpacity: { value: 0.9 },
        uPulse: { value: 0 },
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
          if (tex.a < 0.05) discard;
          vec3 col = tex.rgb * (1.0 + uPulse * 0.35);
          gl_FragColor = vec4(col, tex.a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const textInstanced = new THREE.InstancedMesh(textPlaneGeo, textMat, instanceCount);
    scene.add(textInstanced);

    // Precompute per-instance petal binding + vortex start coordinates
    const bindings = new Array(instanceCount);
    const localScratch = new THREE.Vector3();
    for (let i = 0; i < instanceCount; i++) {
      const pIdx = i % petalCount;
      const pRec = petalRecords[pIdx];
      const u = 0.08 + Math.random() * 0.84;
      const v = 0.16 + Math.random() * 0.82;
      evalPetalSurface(u, v, pRec.width, pRec.length, pRec.cupDepth, pRec.curlOut, localScratch);
      // Slight lift off petal surface to prevent z-fighting
      localScratch.z += (i % 2 === 0 ? 1 : -1) * 0.025;

      const cellIdx = i % atlas.totalCells;
      const col = cellIdx % atlas.cols;
      const row = Math.floor(cellIdx / atlas.cols);
      uvOffsetAttr[i * 2] = col / atlas.cols;
      uvOffsetAttr[i * 2 + 1] = 1 - (row + 1) / atlas.rows;

      bindings[i] = {
        pIdx,
        localPos: localScratch.clone(),
        scale: 0.42 + Math.random() * 0.48,
        vortexAngle: Math.random() * Math.PI * 2,
        vortexRadius: 2.2 + Math.random() * 4.5,
        vortexY: (Math.random() - 0.3) * 6.5,
        vortexSpeed: 1.6 + Math.random() * 2.2,
      };
    }

    // 4. Floating Hero Phrase Cards for intimate 9s–15s macro petal fly-in
    const heroGroup = new THREE.Group();
    const heroMeshes = [];
    const heroGeo = new THREE.PlaneGeometry(1.9, 0.48);

    for (let i = 0; i < tier.roseHeroCards; i++) {
      const entry = LANGUAGES[(i * 4) % 117];
      const tex = createHeroPhraseTexture(entry, name, i % 3 === 0 ? '#ffd08e' : '#ff7eb9');
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(heroGeo, mat);
      const ang = (i / tier.roseHeroCards) * Math.PI * 2;
      const rad = 1.9 + (i % 3) * 0.95;
      mesh.position.set(Math.cos(ang) * rad, 1.15 + (Math.random() - 0.35) * 2.6, Math.sin(ang) * rad);
      mesh.userData = { baseAngle: ang, rad, speed: 0.09 + Math.random() * 0.07, bob: Math.random() * Math.PI * 2 };
      heroGroup.add(mesh);
      heroMeshes.push(mesh);
    }
    scene.add(heroGroup);

    // 5. Golden-Pink Audio-Reactive Stardust
    const dustCount = tier.roseStardust;
    const dustPos = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const cGold = new THREE.Color('#ffd599');
    const cPink = new THREE.Color('#ff8ec6');
    const cGreen = new THREE.Color('#5efca0');
    const tmpC = new THREE.Color();

    for (let i = 0; i < dustCount; i++) {
      const r = 1.2 + Math.random() * 11;
      const theta = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(theta) * r;
      dustPos[i * 3 + 1] = -3.8 + Math.random() * 9.5;
      dustPos[i * 3 + 2] = Math.sin(theta) * r;

      const pick = Math.random();
      if (pick < 0.45) tmpC.copy(cGold);
      else if (pick < 0.88) tmpC.copy(cPink);
      else tmpC.copy(cGreen);
      dustColors[i * 3] = tmpC.r;
      dustColors[i * 3 + 1] = tmpC.g;
      dustColors[i * 3 + 2] = tmpC.b;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
    const dustMat = new THREE.PointsMaterial({
      size: tier.isMobile ? 0.16 : 0.13,
      map: goldTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stardust = new THREE.Points(dustGeo, dustMat);
    scene.add(stardust);

    // 6. Soft drifting falling 3D rose petals for extra fairytale magic
    const fallingGeo = createPetalGeometry(0.32, 0.42, 0.14, 0.12, 5, 6);
    const fallingMat = new THREE.MeshBasicMaterial({
      color: 0xff85bd,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fallingPetals = [];
    for (let i = 0; i < tier.roseFallingPetals; i++) {
      const m = new THREE.Mesh(fallingGeo, fallingMat);
      const r = 1.6 + Math.random() * 5.2;
      const ang = Math.random() * Math.PI * 2;
      m.position.set(Math.cos(ang) * r, -3 + Math.random() * 9.5, Math.sin(ang) * r);
      m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      m.userData = {
        fallSpeed: 0.28 + Math.random() * 0.36,
        swayAmp: 0.35 + Math.random() * 0.55,
        swaySpeed: 0.7 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        rotX: (Math.random() - 0.5) * 0.7,
        rotY: (Math.random() - 0.5) * 0.9,
        baseX: m.position.x,
        baseZ: m.position.z,
      };
      scene.add(m);
      fallingPetals.push(m);
    }

    // Soft golden crown glow behind the bloomed flower
    const crownSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goldTex,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    crownSprite.position.set(0, 1.85, 0);
    crownSprite.scale.set(5.2, 5.2, 1);
    roseRoot.add(crownSprite);

    const handleResize = () => {
      if (!container) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      baseDist = computeBaseDist(width, height);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    // Scratch objects reused inside RAF loop (zero GC churn!)
    const dummy = new THREE.Object3D();
    const worldTarget = new THREE.Vector3();
    const vortexPos = new THREE.Vector3();
    const camPosTarget = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, 1.35, 0);

    let rafId;
    const startTime = performance.now();
    let lastFrameTime = startTime;
    let hasTriggeredSub = false;
    let hasNavigated = false;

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

      // Audio-reactive petal shimmer, core glow, and stardust size
      petalUniforms.uPulse.value = bass * 0.8 + mid * 0.35;
      textMat.uniforms.uPulse.value = mid;
      dustMat.size = (tier.isMobile ? 0.16 : 0.13) * (1 + bass * 0.45);
      dustMat.opacity = 0.62 + mid * 0.3;
      coreLightSprite.scale.set(2.3 + bass * 0.6, 2.3 + bass * 0.6, 1);
      crownSprite.scale.set(4.8 + bass * 1.1, 4.8 + bass * 1.1, 1);
      crownSprite.material.opacity = 0.18 + mid * 0.16;

      // 0s–4s: Neon-emerald stem draws upward + leaves unfold
      const stemProgress = Math.min(1, Math.max(0, t / 3.8));
      const stemEase = 1 - Math.pow(1 - stemProgress, 2.6);
      stemGeo.setDrawRange(0, Math.floor(stemTotalIndices * stemEase));
      stemGlowGeo.setDrawRange(0, Math.floor(stemGlowIndices * stemEase));

      const leafScale1 = Math.max(0.01, Math.min(1, (t - 1.8) / 1.8));
      const leafScale2 = Math.max(0.01, Math.min(1, (t - 2.3) / 1.8));
      leaf1.scale.setScalar(leafScale1);
      leaf2.scale.setScalar(leafScale2);
      bulbSprite.scale.setScalar(0.1 + stemEase * 0.95 + bass * 0.25);

      // 4s–9s: Realistic layer-by-layer blooming animation
      const bloomGlobal = Math.max(0, Math.min(1, (t - 3.6) / 5.4));
      for (let i = 0; i < petalRecords.length; i++) {
        const pr = petalRecords[i];
        const stagger = (1 - pr.f) * 0.38;
        const localBloom = Math.max(0, Math.min(1, (bloomGlobal - stagger) / (1 - stagger)));
        const eased = 1 - Math.pow(1 - localBloom, 3);
        const breath = Math.sin(t * 1.4 + pr.phase) * 0.025 + bass * 0.035;
        pr.hinge.rotation.x = pr.closedTilt + (pr.openTilt - pr.closedTilt) * eased + breath;
      }

      // Sepals fold down gently as the rose blooms
      sepalHinges.forEach((sh) => {
        sh.rotation.x = 0.52 + bloomGlobal * 1.25;
      });

      // Gentle frame-rate-independent overall living rotation
      roseRoot.rotation.y += (0.0023 + mid * 0.0011) * stepScale;
      stardust.rotation.y += 0.00095 * stepScale;

      // Drifting falling 3D petals
      for (let i = 0; i < fallingPetals.length; i++) {
        const p = fallingPetals[i];
        p.position.y -= p.userData.fallSpeed * dt;
        p.position.x = p.userData.baseX + Math.sin(t * p.userData.swaySpeed + p.userData.phase) * p.userData.swayAmp;
        p.rotation.x += p.userData.rotX * dt;
        p.rotation.y += p.userData.rotY * dt;
        if (p.position.y < -3.8) {
          p.position.y = 5.8 + Math.random() * 1.6;
        }
      }

      // Update world matrices once before mapping text sprites onto moving petals
      roseRoot.updateMatrixWorld(true);

      // Vortex convergence factor: 0 at 0s (full swirling vortex) -> 1 at 4.2s (locked on petals)
      const vortexConverge = Math.min(1, Math.max(0, t / 4.2));
      const convEase = 1 - Math.pow(1 - vortexConverge, 3);

      for (let i = 0; i < instanceCount; i++) {
        const b = bindings[i];
        const pRec = petalRecords[b.pIdx];
        worldTarget.copy(b.localPos).applyMatrix4(pRec.hinge.matrixWorld);

        if (convEase < 0.999) {
          const ang = b.vortexAngle + t * b.vortexSpeed;
          const vr = b.vortexRadius * (1 - convEase);
          vortexPos.set(
            Math.cos(ang) * vr,
            1.4 + b.vortexY * (1 - convEase) * 0.7,
            Math.sin(ang) * vr
          );
          dummy.position.lerpVectors(vortexPos, worldTarget, convEase);
        } else {
          dummy.position.copy(worldTarget);
        }

        dummy.quaternion.copy(camera.quaternion);
        const sc = b.scale * (0.4 + 0.6 * convEase);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        textInstanced.setMatrixAt(i, dummy.matrix);
      }
      textInstanced.instanceMatrix.needsUpdate = true;

      // Billboard floating hero phrases & fade them smoothly in during macro fly-in
      const heroOpacity = t < 7.5 ? 0.28 : t < 15.5 ? 0.92 : 0.42;
      const opLerp = 1 - Math.pow(1 - 0.05, stepScale);
      for (let i = 0; i < heroMeshes.length; i++) {
        const m = heroMeshes[i];
        const ang = m.userData.baseAngle + t * m.userData.speed;
        m.position.x = Math.cos(ang) * m.userData.rad;
        m.position.z = Math.sin(ang) * m.userData.rad;
        m.position.y += Math.sin(t * 0.9 + m.userData.bob) * 0.07 * dt;
        m.quaternion.copy(camera.quaternion);
        m.material.opacity += (heroOpacity - m.material.opacity) * opLerp;
      }

      // Camera Choreography (yields gracefully whenever user orbits)
      const idleSinceTouch = (now - lastUserTouch) * 0.001;
      if (!userInteracting && idleSinceTouch > 3.2) {
        if (t < 4) {
          const p = t / 4;
          camPosTarget.set(
            Math.sin(p * 1.1 + loopAngleShift) * 3.8,
            -0.5 + p * 2.8,
            baseDist * 0.96
          );
          lookTarget.set(0, 0.2 + p * 1.1, 0);
        } else if (t < 9) {
          const p = (t - 4) / 5;
          const ang = 0.8 + p * 1.3 + loopAngleShift;
          camPosTarget.set(Math.sin(ang) * (baseDist * 0.8), 3.4 + Math.sin(p * Math.PI) * 1.0, Math.cos(ang) * (baseDist * 0.8));
          lookTarget.set(0, 1.35, 0);
        } else if (t < 15) {
          const p = (t - 9) / 6;
          const ang = 2.1 + p * 1.65 + loopAngleShift;
          const dist = (tier.isMobile ? 3.8 : 3.1) + Math.sin(p * Math.PI) * 0.5;
          camPosTarget.set(Math.sin(ang) * dist, 2.25 + Math.cos(p * Math.PI * 2) * 0.45, Math.cos(ang) * dist);
          lookTarget.set(0, 1.72, 0);
        } else {
          const p = (t - 15) / 10;
          const ang = 3.75 + p * Math.PI * 2 + loopAngleShift;
          const dist = baseDist * 0.98;
          camPosTarget.set(Math.sin(ang) * dist, 2.4 + Math.sin(p * Math.PI) * 0.85, Math.cos(ang) * dist);
          lookTarget.set(0, 0.65, 0);
        }
        camera.position.lerp(camPosTarget, 1 - Math.pow(1 - 0.025, stepScale));
        controls.target.lerp(lookTarget, 1 - Math.pow(1 - 0.034, stepScale));
      }

      if (t >= 15.2 && !hasTriggeredSub) {
        hasTriggeredSub = true;
        setShowSubtitle(true);
      }

      if (elapsedMs >= SCENE_DURATION_MS && autoLoopRef.current && !hasNavigated) {
        hasNavigated = true;
        incrementLoopRef.current();
        navigate('/rain');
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
      goldTex.dispose();
      greenTex.dispose();
      atlas.texture.dispose();
      heroGeo.dispose();
      fallingGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [name, navigate]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050205]">
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* Minimal Top-Left Live HUD Counters (notch safe-area aware) */}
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
              {timesCount.toLocaleString()}
            </span>
            <span className="font-mono text-[9.5px] tracking-[0.18em] uppercase text-rose-200/58 sm:text-[10px]">
              times
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-mono text-xs font-light tracking-wider text-emerald-300/90 text-glow-emerald sm:text-base">
              {langsCount}
            </span>
            <span className="font-mono text-[9.5px] tracking-[0.18em] uppercase text-emerald-200/55 sm:text-[10px]">
              languages
            </span>
          </div>
        </motion.div>
      )}

      {/* Subtle Poetic Quote (revealed at 15s–25s, clear of bottom Dock) */}
      {!cinemaMode && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-5 text-center"
          style={{ bottom: 'calc(78px + env(safe-area-inset-bottom))' }}
        >
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: showSubtitle ? 1 : 0, y: showSubtitle ? 0 : 14 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl font-serif text-[clamp(1.12rem,3.9vw,1.9rem)] font-light italic leading-snug text-rose-50 text-glow-rose"
          >
            {activeQuote}
          </motion.p>
        </div>
      )}
    </div>
  );
}
