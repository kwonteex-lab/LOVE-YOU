import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useLove } from '../context/LoveContext';
import { getRainQuotes } from '../data/quotes';
import { getDeviceTier } from '../utils/deviceTier';

const SCENE_DURATION_MS = 14000;

/**
 * Samples (x, y) silhouette points from an offscreen canvas drawn with crisp
 * vector Bézier paths. Coordinates are normalized to [-1, 1] x [0, 1].
 */
function sampleLayerPoints(drawFn, count, width = 560, height = 420) {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  drawFn(ctx, width, height);

  const img = ctx.getImageData(0, 0, width, height).data;
  const candidates = [];
  const step = 2;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const alpha = img[idx + 3];
      if (alpha > 45) {
        // Detect edges for brighter rim-lighting
        const leftA = x >= step ? img[idx - step * 4 + 3] : 0;
        const rightA = x + step < width ? img[idx + step * 4 + 3] : 0;
        const upA = y >= step ? img[(idx - step * width * 4) + 3] : 0;
        const isEdge = leftA < 45 || rightA < 45 || upA < 45;
        candidates.push({
          x: x / width,
          y: y / height,
          r: img[idx],
          g: img[idx + 1],
          b: img[idx + 2],
          edge: isEdge,
        });
      }
    }
  }

  const out = [];
  if (candidates.length === 0) return out;

  for (let i = 0; i < count; i++) {
    // Bias slightly toward edges so silhouettes look razor-sharp & luminous
    const p = candidates[Math.floor(Math.random() * candidates.length)];
    out.push({
      x: p.x + (Math.random() - 0.5) * 0.004,
      y: p.y + (Math.random() - 0.5) * 0.004,
      edge: p.edge,
      r: p.r,
      g: p.g,
      b: p.b,
    });
  }
  return out;
}

function drawLamp(ctx, w, h) {
  ctx.save();
  const lx = w * 0.27;
  const ground = h * 0.9;
  const topY = h * 0.16;

  // Ornate pedestal base
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(lx - 22, ground);
  ctx.lineTo(lx - 17, ground - 16);
  ctx.quadraticCurveTo(lx - 10, ground - 26, lx - 11, ground - 48);
  ctx.quadraticCurveTo(lx - 7, ground - 70, lx - 5, ground - 86);
  ctx.lineTo(lx + 5, ground - 86);
  ctx.quadraticCurveTo(lx + 7, ground - 70, lx + 11, ground - 48);
  ctx.quadraticCurveTo(lx + 10, ground - 26, lx + 17, ground - 16);
  ctx.lineTo(lx + 22, ground);
  ctx.closePath();
  ctx.fill();

  // Tall vintage fluted pole
  ctx.fillRect(lx - 3.6, topY + 62, 7.2, ground - topY - 140);

  // Decorative collar rings
  [ground - 135, ground - 215, topY + 86].forEach((cy) => {
    ctx.beginPath();
    ctx.roundRect(lx - 8, cy - 3.5, 16, 7, 3);
    ctx.fill();
  });

  // Curved vintage bracket arm curving toward couple
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lx, topY + 88);
  ctx.bezierCurveTo(lx + 8, topY + 52, lx + 34, topY + 38, lx + 48, topY + 42);
  ctx.stroke();

  // Delicate scroll curl under arm
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(lx, topY + 112);
  ctx.quadraticCurveTo(lx + 22, topY + 95, lx + 26, topY + 68);
  ctx.stroke();

  // Hanging lantern head
  const cx = lx + 48;
  const ly = topY + 44;

  // Roof cap
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.moveTo(cx, ly - 16);
  ctx.lineTo(cx - 22, ly + 4);
  ctx.lineTo(cx + 22, ly + 4);
  ctx.closePath();
  ctx.fill();

  // Finial spire
  ctx.fillRect(cx - 1.5, ly - 26, 3, 14);

  // Glowing lantern glass cage
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(cx - 17, ly + 5);
  ctx.lineTo(cx + 17, ly + 5);
  ctx.lineTo(cx + 12, ly + 36);
  ctx.lineTo(cx - 12, ly + 36);
  ctx.closePath();
  ctx.fill();

  // Bottom taper of lantern
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(cx - 13, ly + 36);
  ctx.lineTo(cx + 13, ly + 36);
  ctx.lineTo(cx, ly + 46);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawUmbrella(ctx, w, h) {
  ctx.save();
  const ux = w * 0.57;
  const uy = h * 0.34;
  const tilt = -0.14;

  ctx.translate(ux, uy);
  ctx.rotate(tilt);

  // Scalloped classic open canopy
  ctx.fillStyle = '#c4b5fd';
  ctx.beginPath();
  ctx.moveTo(-104, 18);
  ctx.bezierCurveTo(-96, -54, -40, -78, 0, -78);
  ctx.bezierCurveTo(40, -78, 96, -54, 104, 18);
  // Subtle curved bottom scallops
  ctx.quadraticCurveTo(78, 6, 52, 18);
  ctx.quadraticCurveTo(26, 6, 0, 18);
  ctx.quadraticCurveTo(-26, 6, -52, 18);
  ctx.quadraticCurveTo(-78, 6, -104, 18);
  ctx.closePath();
  ctx.fill();

  // Bright cyan-rose rim along umbrella top edge
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-104, 18);
  ctx.bezierCurveTo(-96, -54, -40, -78, 0, -78);
  ctx.bezierCurveTo(40, -78, 96, -54, 104, 18);
  ctx.stroke();

  // Top spire tip
  ctx.fillStyle = '#e9d5ff';
  ctx.fillRect(-2, -96, 4, 22);

  // Handle shaft extending down into man's hand
  ctx.fillStyle = '#d8b4fe';
  ctx.fillRect(-2.2, 10, 4.4, 128);

  // Rib lines inside canopy
  ctx.strokeStyle = '#f5d0fe';
  ctx.lineWidth = 2;
  [-52, 0, 52].forEach((rx) => {
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.quadraticCurveTo(rx * 0.65, -24, rx, 16);
    ctx.stroke();
  });

  ctx.restore();
}

function drawCouple(ctx, w, h) {
  ctx.save();
  const ground = h * 0.9;

  // --- MAN (slightly left, leaning warmly toward her, holding umbrella) ---
  const mx = w * 0.49;
  ctx.fillStyle = '#ff7eb9';

  // Head angled slightly right toward woman
  ctx.beginPath();
  ctx.ellipse(mx + 4, ground - 186, 15, 18, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Soft hair contour
  ctx.beginPath();
  ctx.arc(mx + 1, ground - 194, 15, Math.PI, Math.PI * 2.15);
  ctx.fill();

  // Neck & shoulders
  ctx.fillRect(mx - 4, ground - 172, 12, 14);

  // Tailored long overcoat torso
  ctx.beginPath();
  ctx.moveTo(mx - 24, ground - 154);
  ctx.quadraticCurveTo(mx + 2, ground - 166, mx + 26, ground - 150);
  ctx.lineTo(mx + 22, ground - 64);
  ctx.lineTo(mx - 26, ground - 64);
  ctx.closePath();
  ctx.fill();

  // Arm raised gracefully to hold umbrella handle
  ctx.strokeStyle = '#ff9ecb';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mx + 19, ground - 144);
  ctx.quadraticCurveTo(mx + 38, ground - 166, mx + 44, ground - 188);
  ctx.stroke();

  // Legs
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.moveTo(mx - 20, ground - 68);
  ctx.lineTo(mx - 4, ground - 68);
  ctx.lineTo(mx - 8, ground);
  ctx.lineTo(mx - 22, ground);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(mx + 2, ground - 68);
  ctx.lineTo(mx + 19, ground - 68);
  ctx.lineTo(mx + 16, ground);
  ctx.lineTo(mx + 2, ground);
  ctx.closePath();
  ctx.fill();

  // --- WOMAN (slightly right, nestled close beneath umbrella) ---
  const wx = w * 0.61;

  // Head tilted lovingly toward him
  ctx.fillStyle = '#f9a8d4';
  ctx.beginPath();
  ctx.ellipse(wx - 4, ground - 168, 13.5, 16, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Flowing soft hair cascading down back
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.moveTo(wx - 12, ground - 178);
  ctx.quadraticCurveTo(wx + 12, ground - 184, wx + 18, ground - 156);
  ctx.quadraticCurveTo(wx + 24, ground - 128, wx + 14, ground - 114);
  ctx.quadraticCurveTo(wx + 4, ground - 128, wx + 2, ground - 154);
  ctx.closePath();
  ctx.fill();

  // Waist & flowing romantic coat/dress silhouette
  ctx.fillStyle = '#ff7eb9';
  ctx.beginPath();
  ctx.moveTo(wx - 16, ground - 144);
  ctx.quadraticCurveTo(wx - 2, ground - 152, wx + 12, ground - 142);
  ctx.quadraticCurveTo(wx + 10, ground - 112, wx + 16, ground - 96);
  ctx.quadraticCurveTo(wx + 32, ground - 56, wx + 36, ground - 34);
  ctx.lineTo(wx - 34, ground - 34);
  ctx.quadraticCurveTo(wx - 26, ground - 62, wx - 16, ground - 98);
  ctx.closePath();
  ctx.fill();

  // Woman's arm resting softly near his chest
  ctx.strokeStyle = '#fbcfe8';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wx - 12, ground - 134);
  ctx.quadraticCurveTo(wx - 28, ground - 138, wx - 38, ground - 142);
  ctx.stroke();

  // Legs below dress hem
  ctx.fillStyle = '#e879f9';
  ctx.fillRect(wx - 10, ground - 36, 6.5, 36);
  ctx.fillRect(wx + 2, ground - 36, 6.5, 36);

  ctx.restore();
}

export default function RainScene() {
  const { name, autoLoop, loopCount, audio, cinemaMode } = useLove();
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  const quotes = useMemo(() => getRainQuotes(name || 'my love'), [name]);
  const activeQuote = quotes[loopCount % quotes.length];

  const [typedText, setTypedText] = useState('');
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

  // Typewriter reveal triggered at 10s–14s
  useEffect(() => {
    if (!showSubtitle) {
      setTypedText('');
      return;
    }
    let idx = 0;
    const interval = setInterval(() => {
      idx += 1;
      setTypedText(activeQuote.slice(0, idx));
      if (idx >= activeQuote.length) {
        clearInterval(interval);
      }
    }, 48);
    return () => clearInterval(interval);
  }, [showSubtitle, activeQuote]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    const tier = getDeviceTier();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = tier.rainDpr;
    let rafId;
    let startTime = performance.now();
    let lastFrameTime = startTime;
    let hasTriggeredText = false;
    let hasNavigated = false;
    let cachedSkyGrad = null;

    const pointer = { x: -9999, y: -9999, active: false };

    // Build pre-rendered soft glow sprites for ultra-fast drawing
    const makeDotSprite = (rgb, innerAlpha = 1) => {
      const s = 32;
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, `rgba(255,255,255,${innerAlpha})`);
      grad.addColorStop(0.28, `rgba(${rgb}, 0.85)`);
      grad.addColorStop(0.65, `rgba(${rgb}, 0.2)`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
      return c;
    };

    const sprites = {
      cyan: makeDotSprite('125, 211, 252', 0.95),
      rose: makeDotSprite('255, 126, 185', 0.96),
      violet: makeDotSprite('192, 132, 252', 0.92),
      warm: makeDotSprite('224, 242, 254', 1),
      gold: makeDotSprite('255, 212, 158', 0.95),
    };

    const rebuildSkyGrad = () => {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#030109');
      sky.addColorStop(0.52, '#0a0417');
      sky.addColorStop(0.83, '#170926');
      sky.addColorStop(1, '#07020c');
      cachedSkyGrad = sky;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const nextTier = getDeviceTier();
      dpr = nextTier.rainDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildSkyGrad();
    };
    resize();

    // Sample silhouettes once cleanly
    const total = tier.rainParticles;
    const lampCount = Math.floor(total * 0.24);
    const umbCount = Math.floor(total * 0.24);
    const coupleCount = Math.floor(total * 0.36);
    const rainCount = Math.min(tier.isMobile ? 220 : 380, total - lampCount - umbCount - coupleCount);

    const lampPts = sampleLayerPoints(drawLamp, lampCount);
    const umbPts = sampleLayerPoints(drawUmbrella, umbCount);
    const couplePts = sampleLayerPoints(drawCouple, coupleCount);

    // Map normalized [0..1] silhouette coordinates harmoniously across phones & desktops
    const mapPoint = (nx, ny) => {
      const portraitPhone = height > width && width < 768;
      const stageW = portraitPhone
        ? Math.min(width * 1.12, height * 0.58)
        : Math.min(width * 0.92, height * 1.12, 920);
      const stageH = stageW * 0.75;
      const offsetX = (width - stageW) * 0.5;
      const groundOffset = portraitPhone ? Math.max(108, height * 0.165) : Math.max(82, height * 0.115);
      const offsetY = height - groundOffset - stageH * 0.9;
      return { x: offsetX + nx * stageW, y: offsetY + ny * stageH, stageW, stageH, groundY: offsetY + stageH * 0.9 };
    };

    // Twinkling midnight sky stars
    const skyStars = Array.from({ length: tier.isMobile ? 48 : 85 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.62,
      r: 0.7 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 1.1 + Math.random() * 2.2,
    }));

    // Distant blurred bokeh city lights along wet horizon
    const bokehLights = Array.from({ length: tier.isMobile ? 10 : 18 }, () => ({
      x: Math.random() * width,
      yOff: 8 + Math.random() * 44,
      r: 12 + Math.random() * 26,
      hue: Math.random() < 0.45 ? 'warm' : Math.random() < 0.75 ? 'rose' : 'cyan',
      phase: Math.random() * Math.PI * 2,
    }));

    // Warm glowing fireflies gently drifting up around the couple once revealed
    const fireflies = Array.from({ length: tier.isMobile ? 16 : 26 }, () => ({
      nx: 0.34 + Math.random() * 0.38,
      ny: 0.25 + Math.random() * 0.62,
      speed: 0.025 + Math.random() * 0.035,
      sway: Math.random() * Math.PI * 2,
      size: 2.2 + Math.random() * 2.6,
      warm: Math.random() < 0.6,
    }));

    // Occasional delicate shooting star
    const shootingStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, nextAt: 4.2 };

    const makeParticle = (pt, group, delaySec) => {
      const angle = Math.random() * Math.PI * 2;
      const radius = 80 + Math.random() * Math.max(width, height) * 0.6;
      const startX = width * 0.5 + Math.cos(angle) * radius;
      const startY = height * 0.45 + Math.sin(angle) * radius * 0.7;

      let colorKey = 'rose';
      if (group === 'lamp') {
        colorKey = pt.y < 0.37 && pt.y > 0.26 && pt.x > 0.315 ? 'warm' : 'cyan';
      } else if (group === 'umbrella') {
        colorKey = pt.edge ? 'cyan' : 'violet';
      } else if (group === 'couple') {
        colorKey = pt.edge ? 'rose' : Math.random() < 0.66 ? 'rose' : 'violet';
      }

      return {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        nx: pt.x,
        ny: pt.y,
        group,
        delay: delaySec + Math.random() * 1.2,
        size: pt.edge ? 3.2 + Math.random() * 2.8 : 2.1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        colorKey,
        swirlRadius: 0.25 + Math.random() * 0.75,
        swirlSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.4),
      };
    };

    const particles = [
      ...lampPts.map((p) => makeParticle(p, 'lamp', 2.4)),
      ...umbPts.map((p) => makeParticle(p, 'umbrella', 2.9)),
      ...couplePts.map((p) => makeParticle(p, 'couple', 5.4)),
    ];

    // Background falling rain streaks + swirling stars
    const rainDrops = Array.from({ length: rainCount }, () => ({
      x: Math.random() * (width + 160) - 80,
      y: Math.random() * height,
      len: 10 + Math.random() * 24,
      speed: 4.5 + Math.random() * 7.5,
      alpha: 0.1 + Math.random() * 0.32,
      cyan: Math.random() < 0.55,
    }));

    // Ground puddle ripples
    const ripples = Array.from({ length: 18 }, () => ({
      x: Math.random() * width,
      y: Math.random() * 55,
      r: Math.random() * 22,
      maxR: 16 + Math.random() * 34,
      speed: 0.35 + Math.random() * 0.45,
    }));

    // Ambient mist clouds drifting low along the ground
    const mist = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 6) * width,
      yOff: -12 + Math.random() * 38,
      rx: 180 + Math.random() * 180,
      ry: 28 + Math.random() * 24,
      speed: 0.16 + Math.random() * 0.18,
      hue: i % 2 === 0 ? '125, 211, 252' : '236, 126, 185',
    }));

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const handlePointerDown = (e) => {
      handlePointerMove(e);
    };
    const handlePointerUp = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    };

    window.addEventListener('resize', resize);
    canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });

    const render = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;
      const stepScale = dt * 60; // normalize physics cleanly to 60fps across 30/60/120Hz phones
      const elapsedMs = now - startTime;
      const t = elapsedMs * 0.001; // seconds
      const energy = audioRef.current.sampleEnergy(now);
      const bass = energy.bass;
      const mid = energy.mid;

      // Subtle loop evolution angle/tilt glow shift
      const hueShift = (loopCountRef.current % 3) * 0.04;

      if (t >= 9.6 && !hasTriggeredText) {
        hasTriggeredText = true;
        setShowSubtitle(true);
      }

      if (elapsedMs >= SCENE_DURATION_MS && autoLoopRef.current && !hasNavigated) {
        hasNavigated = true;
        navigate('/globe');
      }

      // Cached rich midnight obsidian sky gradient
      ctx.fillStyle = cachedSkyGrad || '#050205';
      ctx.fillRect(0, 0, width, height);

      // Twinkling midnight sky stars
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < skyStars.length; i++) {
        const s = skyStars[i];
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = a * (0.7 + mid * 0.3);
        ctx.drawImage(sprites.warm, s.x - s.r * 2, s.y - s.r * 2, s.r * 4, s.r * 4);
      }
      ctx.globalAlpha = 1;

      // Occasional graceful shooting star
      if (!shootingStar.active && t >= shootingStar.nextAt) {
        shootingStar.active = true;
        shootingStar.x = width * (0.15 + Math.random() * 0.65);
        shootingStar.y = height * (0.06 + Math.random() * 0.16);
        shootingStar.vx = (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 140);
        shootingStar.vy = 110 + Math.random() * 75;
        shootingStar.life = 1;
        shootingStar.nextAt = t + 6.5 + Math.random() * 3.5;
      }
      if (shootingStar.active) {
        shootingStar.x += shootingStar.vx * dt;
        shootingStar.y += shootingStar.vy * dt;
        shootingStar.life -= dt * 1.15;
        if (shootingStar.life <= 0) {
          shootingStar.active = false;
        } else {
          const tailX = shootingStar.x - shootingStar.vx * 0.18;
          const tailY = shootingStar.y - shootingStar.vy * 0.18;
          const sg = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tailX, tailY);
          sg.addColorStop(0, `rgba(255, 240, 250, ${shootingStar.life * 0.85})`);
          sg.addColorStop(1, 'rgba(125, 211, 252, 0)');
          ctx.strokeStyle = sg;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(shootingStar.x, shootingStar.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Geometry anchor for lamp & ground
      const lampAnchor = mapPoint(0.356, 0.305);
      const coupleAnchor = mapPoint(0.55, 0.72);
      const groundY = lampAnchor.groundY;

      // Distant blurred horizon city bokeh lights
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < bokehLights.length; i++) {
        const b = bokehLights[i];
        const flicker = 0.08 + 0.06 * (0.5 + 0.5 * Math.sin(t * 1.2 + b.phase));
        ctx.globalAlpha = flicker * (0.45 + Math.min(1, t / 3.5) * 0.55);
        ctx.drawImage(sprites[b.hue], b.x - b.r, groundY - b.yOff - b.r, b.r * 2, b.r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Audio-reactive vintage street lamp volumetric glow
      const lampReveal = Math.max(0, Math.min(1, (t - 2.6) / 3.0));
      if (lampReveal > 0) {
        const lampGlowRadius = lampAnchor.stageW * (0.42 + bass * 0.14 + hueShift);
        const lampGlow = ctx.createRadialGradient(
          lampAnchor.x,
          lampAnchor.y,
          6,
          lampAnchor.x,
          lampAnchor.y,
          lampGlowRadius
        );
        lampGlow.addColorStop(0, `rgba(224, 242, 254, ${(0.34 + bass * 0.18) * lampReveal})`);
        lampGlow.addColorStop(0.2, `rgba(125, 211, 252, ${(0.22 + mid * 0.12) * lampReveal})`);
        lampGlow.addColorStop(0.55, `rgba(96, 130, 220, ${(0.08 + bass * 0.05) * lampReveal})`);
        lampGlow.addColorStop(1, 'rgba(5, 2, 10, 0)');
        ctx.fillStyle = lampGlow;
        ctx.fillRect(0, 0, width, height);

        // Soft diagonal volumetric light cone casting over couple
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cone = ctx.createLinearGradient(lampAnchor.x, lampAnchor.y, coupleAnchor.x, groundY);
        cone.addColorStop(0, `rgba(125, 211, 252, ${(0.12 + bass * 0.08) * lampReveal})`);
        cone.addColorStop(0.6, `rgba(192, 132, 252, ${(0.045 + mid * 0.04) * lampReveal})`);
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lampAnchor.x - 16, lampAnchor.y + 8);
        ctx.lineTo(lampAnchor.x + 22, lampAnchor.y + 8);
        ctx.lineTo(lampAnchor.x + lampAnchor.stageW * 0.34, groundY + 12);
        ctx.lineTo(lampAnchor.x - lampAnchor.stageW * 0.16, groundY + 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Romantic rose-violet aura behind couple (6s+)
      const coupleReveal = Math.max(0, Math.min(1, (t - 5.6) / 3.0));
      if (coupleReveal > 0) {
        const cGrad = ctx.createRadialGradient(
          coupleAnchor.x,
          coupleAnchor.y,
          10,
          coupleAnchor.x,
          coupleAnchor.y,
          lampAnchor.stageW * (0.28 + mid * 0.09)
        );
        cGrad.addColorStop(0, `rgba(255, 126, 185, ${(0.22 + bass * 0.12) * coupleReveal})`);
        cGrad.addColorStop(0.45, `rgba(192, 132, 252, ${(0.1 + mid * 0.05) * coupleReveal})`);
        cGrad.addColorStop(1, 'rgba(5, 2, 10, 0)');
        ctx.fillStyle = cGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Wet ground sheen line
      const floorGrad = ctx.createLinearGradient(0, groundY, 0, height);
      floorGrad.addColorStop(0, `rgba(125, 211, 252, ${0.08 * lampReveal})`);
      floorGrad.addColorStop(0.28, `rgba(255, 126, 185, ${0.055 * coupleReveal})`);
      floorGrad.addColorStop(1, 'rgba(5, 2, 8, 0.95)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, groundY, width, height - groundY);

      // Horizontal ground horizon shimmer
      ctx.fillStyle = `rgba(190, 215, 255, ${0.14 * lampReveal})`;
      ctx.fillRect(0, groundY - 0.5, width, 1);

      // Falling angled rain streaks BATCHED into only 2 draw calls for silky 60fps on phones!
      ctx.save();
      ctx.lineWidth = 1;
      const rainSpeedBoost = (1 + bass * 0.35) * stepScale;
      const rainAlpha = 0.24 * (0.65 + mid * 0.65);

      ctx.strokeStyle = `rgba(165, 224, 255, ${rainAlpha.toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < rainDrops.length; i++) {
        const d = rainDrops[i];
        d.y += d.speed * rainSpeedBoost;
        d.x -= d.speed * 0.18 * stepScale;
        if (d.y > groundY + 40) {
          d.y = -30 - Math.random() * 100;
          d.x = Math.random() * (width + 180);
        }
        if (d.cyan) {
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.len * 0.18, d.y - d.len);
        }
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 188, 226, ${(rainAlpha * 0.72).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < rainDrops.length; i++) {
        const d = rainDrops[i];
        if (!d.cyan) {
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.len * 0.18, d.y - d.len);
        }
      }
      ctx.stroke();
      ctx.restore();

      // Ground rain puddle ripples
      ctx.save();
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        rp.r += rp.speed * stepScale;
        if (rp.r > rp.maxR) {
          rp.r = 1;
          rp.x = Math.random() * width;
          rp.y = 4 + Math.random() * Math.max(20, height - groundY - 12);
        }
        const alpha = (1 - rp.r / rp.maxR) * 0.24 * (0.4 + lampReveal * 0.6);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(125,211,252,${alpha})` : `rgba(255,150,205,${alpha})`;
        ctx.beginPath();
        ctx.ellipse(rp.x, groundY + rp.y, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Drifting low mist
      ctx.save();
      for (let i = 0; i < mist.length; i++) {
        const m = mist[i];
        m.x += m.speed * stepScale;
        if (m.x - m.rx > width) m.x = -m.rx;
        const mg = ctx.createRadialGradient(m.x, groundY + m.yOff, 4, m.x, groundY + m.yOff, m.rx);
        mg.addColorStop(0, `rgba(${m.hue}, ${0.065 * (0.3 + lampReveal * 0.7)})`);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(m.x, groundY + m.yOff, m.rx, m.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Main silhouette particle choreography
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const stageW = lampAnchor.stageW;
      const stageH = lampAnchor.stageH;
      const offsetX = (width - stageW) * 0.5;
      const offsetY = groundY - stageH * 0.9;
      const cx = width * 0.5;
      const cy = height * 0.44;
      const swirlPhase = t < 2.6;
      const damp = Math.pow(0.84, stepScale);
      const reflStride = tier.isMobile ? 9 : 6;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const targetX = offsetX + p.nx * stageW;
        const targetY = offsetY + p.ny * stageH;

        if (swirlPhase || t < p.delay) {
          const pull = Math.min(1, t / 2.6);
          const ang = p.phase + t * p.swirlSpeed;
          const r = (1 - pull * 0.58) * Math.min(width, height) * 0.48 * p.swirlRadius;
          const tx = cx + Math.cos(ang) * r * 1.18;
          const ty = cy + Math.sin(ang) * r * 0.72;
          p.vx += (tx - p.x) * 0.048 * stepScale;
          p.vy += (ty - p.y) * 0.048 * stepScale;
        } else {
          const spring = (p.group === 'couple' ? 0.072 : 0.078) * stepScale;
          p.vx += (targetX - p.x) * spring;
          p.vy += (targetY - p.y) * spring;
          p.vx += Math.sin(t * 2.1 + p.phase) * 0.012 * stepScale;
          p.vy += Math.cos(t * 1.8 + p.phase) * 0.036 * stepScale;
        }

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 11000 && distSq > 4) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / 105) * 4.5 * stepScale;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * stepScale;
        p.y += p.vy * stepScale;

        const twinkle = 0.74 + 0.26 * Math.sin(t * 3.4 + p.phase);
        const pulse = p.colorKey === 'warm' ? 1 + bass * 0.55 : 1 + mid * 0.2;
        const drawSize = p.size * twinkle * pulse;
        ctx.drawImage(sprites[p.colorKey], p.x - drawSize, p.y - drawSize, drawSize * 2, drawSize * 2);

        if (i % reflStride === 0 && t > 3.2 && p.y < groundY && p.y > groundY - stageH * 0.85) {
          const reflY = groundY + (groundY - p.y) * 0.28 + Math.sin(t * 4 + p.x * 0.08) * 1.8;
          if (reflY < height - 6) {
            ctx.globalAlpha = 0.18;
            ctx.drawImage(sprites[p.colorKey], p.x - drawSize * 1.25, reflY - drawSize * 0.5, drawSize * 2.5, drawSize);
            ctx.globalAlpha = 1;
          }
        }
      }

      // Warm golden-rose fireflies floating up near the couple once revealed (6s+)
      if (coupleReveal > 0.05) {
        for (let i = 0; i < fireflies.length; i++) {
          const f = fireflies[i];
          f.ny -= f.speed * dt;
          if (f.ny < 0.08) f.ny = 0.86;
          const fx = offsetX + (f.nx + Math.sin(t * 1.2 + f.sway) * 0.025) * stageW;
          const fy = offsetY + f.ny * stageH;
          const alpha = coupleReveal * (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.2 + f.sway)));
          const sz = f.size * (1.8 + mid * 0.7);
          ctx.globalAlpha = alpha;
          ctx.drawImage(f.warm ? sprites.gold : sprites.rose, fx - sz, fy - sz, sz * 2, sz * 2);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [navigate]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050205]">
      <canvas ref={canvasRef} className="block h-full w-full touch-none cursor-crosshair" />

      {/* Subtle top poetic typewriter quote revealed at 10s–14s */}
      {!cinemaMode && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-5 text-center"
          style={{ top: 'max(72px, 11dvh)' }}
        >
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: showSubtitle ? 1 : 0, y: showSubtitle ? 0 : 12 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl font-serif text-[clamp(1.22rem,4.6vw,2.35rem)] font-light italic leading-snug tracking-wide text-rose-50 text-glow-rose"
          >
            {typedText}
            {showSubtitle && typedText.length < activeQuote.length && (
              <span className="ml-0.5 inline-block h-[1em] w-[1.5px] translate-y-[0.15em] animate-pulse bg-rose-200/90" />
            )}
          </motion.p>
        </div>
      )}

      {/* Subtle interaction whisper before quote appears */}
      {!cinemaMode && !showSubtitle && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.48 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 3.2, duration: 1.2 }}
          className="pointer-events-none fixed inset-x-0 z-10 px-4 text-center font-mono text-[9.5px] tracking-[0.24em] uppercase text-sky-200/72 sm:text-[10px]"
          style={{ top: 'max(74px, 11.5dvh)' }}
        >
          Touch the rain to ripple the light
        </motion.div>
      )}
    </div>
  );
}
