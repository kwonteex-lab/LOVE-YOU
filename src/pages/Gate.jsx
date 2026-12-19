import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import { useLove } from '../context/LoveContext';
import { getTeasingLines } from '../data/quotes';

const HOLD_DURATION_MS = 1500;
const RING_RADIUS = 66;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MAX_DODGE_ATTEMPTS = 5;

function getSafeViewport() {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  return {
    w: vv ? vv.width : window.innerWidth,
    h: vv ? vv.height : window.innerHeight,
  };
}

export default function Gate() {
  const { name, setName, setIsUnlocked, audio } = useLove();
  const navigate = useNavigate();

  const [inputValue, setInputValue] = useState(name || '');
  const [phase, setPhase] = useState('entry'); // 'entry' | 'dodge' | 'hold' | 'burst'
  const [attempts, setAttempts] = useState(0); // 0..5
  const [buttonPos, setButtonPos] = useState({ x: 0, y: 0 });
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  const inputRef = useRef(null);
  const canvasRef = useRef(null);
  const burstRef = useRef([]);
  const shockwaveRef = useRef(null);
  const holdStartRef = useRef(0);
  const holdRafRef = useRef(null);
  const lastVibeStepRef = useRef(-1);
  const dodgeCooldownRef = useRef(0);
  const attemptsRef = useRef(0);
  const btnPosRef = useRef({ x: 0, y: 0 });
  const btnRef = useRef(null);
  const phaseRef = useRef(phase);
  const holdProgressRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    attemptsRef.current = attempts;
  }, [attempts]);

  useEffect(() => {
    btnPosRef.current = buttonPos;
  }, [buttonPos]);

  useEffect(() => {
    holdProgressRef.current = holdProgress;
  }, [holdProgress]);

  const teasingLines = useMemo(() => getTeasingLines(name || 'love'), [name]);

  // Auto-focus only on non-touch devices so mobile keyboards don't jolt the card on arrival
  useEffect(() => {
    if (phase === 'entry') {
      const isTouch =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      if (!isTouch) {
        const timer = setTimeout(() => inputRef.current?.focus(), 320);
        return () => clearTimeout(timer);
      }
    }
  }, [phase]);

  // Pre-rendered sprite stardust + ultra-smooth shockwave burst canvas (zero per-frame gradient churn)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const isMobile = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    const makeSprite = (rgb) => {
      const s = 40;
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,250,248,1)');
      grad.addColorStop(0.28, `rgba(${rgb},0.85)`);
      grad.addColorStop(0.65, `rgba(${rgb},0.18)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
      return c;
    };

    const burstSprites = [
      makeSprite('255,130,188'),
      makeSprite('255,198,140'),
      makeSprite('210,150,255'),
      makeSprite('255,92,138'),
      makeSprite('255,224,236'),
    ];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const dustCount = isMobile ? 75 : 140;
    const dust = Array.from({ length: dustCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 10,
      vy: -(6 + Math.random() * 16),
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.5,
      sprite: burstSprites[Math.floor(Math.random() * burstSprites.length)],
    }));

    let last = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      ctx.clearRect(0, 0, width, height);

      // Warm crimson-pink radial heartbeat pulse during hold
      const p = holdProgressRef.current;
      if (phaseRef.current === 'hold' && p > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);
        const rad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          10,
          width / 2,
          height / 2,
          Math.max(width, height) * (0.4 + p * 0.3)
        );
        rad.addColorStop(0, `rgba(255, 72, 130, ${0.14 + p * 0.28 + pulse * 0.08})`);
        rad.addColorStop(0.5, `rgba(140, 24, 72, ${0.08 + p * 0.16})`);
        rad.addColorStop(1, 'rgba(5, 2, 5, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);
      }

      // Soft twinkling drifting stardust
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.twinkle += d.speed * dt;

        if (d.y < -12) {
          d.y = height + 12;
          d.x = Math.random() * width;
        }
        if (d.x < -12) d.x = width + 12;
        if (d.x > width + 12) d.x = -12;

        const alpha = 0.22 + 0.48 * (0.5 + 0.5 * Math.sin(d.twinkle));
        const sz = d.r * 3.4;
        ctx.globalAlpha = alpha;
        ctx.drawImage(d.sprite, d.x - sz, d.y - sz, sz * 2, sz * 2);
      }
      ctx.globalAlpha = 1;

      // Expanding rose-gold shockwave ring on burst
      if (shockwaveRef.current) {
        const sw = shockwaveRef.current;
        sw.r += sw.speed * dt;
        sw.life -= dt * 1.15;
        if (sw.life <= 0) {
          shockwaveRef.current = null;
        } else {
          ctx.strokeStyle = `rgba(255, 190, 224, ${sw.life * 0.65})`;
          ctx.lineWidth = Math.max(0.8, sw.life * 4.5);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Pre-rendered sprite burst explosion
      const burst = burstRef.current;
      if (burst.length > 0) {
        for (let i = burst.length - 1; i >= 0; i--) {
          const b = burst[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const drag = Math.pow(0.18, dt);
          b.vx *= drag;
          b.vy *= drag;
          b.vy += 42 * dt;
          b.life -= b.decay * dt;

          if (b.life <= 0) {
            burst.splice(i, 1);
            continue;
          }

          const sz = b.size * (0.55 + b.life * 0.75) * 3.0;
          ctx.globalAlpha = b.life;
          ctx.drawImage(burstSprites[b.spriteIdx], b.x - sz, b.y - sz, sz * 2, sz * 2);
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
    };
  }, []);

  const triggerBurst = useCallback(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const count = window.innerWidth < 768 ? 115 : 190;
    const particles = [];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * (window.innerWidth < 768 ? 440 : 620);
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.8 + Math.random() * 4.2,
        life: 1,
        decay: 0.6 + Math.random() * 0.75,
        spriteIdx: Math.floor(Math.random() * 5),
      });
    }
    burstRef.current = particles;
    shockwaveRef.current = { x: cx, y: cy, r: 24, speed: Math.max(window.innerWidth, window.innerHeight) * 0.9, life: 1 };
  }, []);

  const handleNameSubmit = (e) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned) {
      inputRef.current?.focus();
      return;
    }
    inputRef.current?.blur(); // smoothly close mobile keyboard
    setName(cleaned);
    audio.startAudio(0.28, 1800);
    setAttempts(0);
    setButtonPos({ x: 0, y: 24 });
    setPhase('dodge');
  };

  // Strict visualViewport-clamped teleport position safe for 360px phones + notches
  const dodgeButton = useCallback(() => {
    const now = performance.now();
    if (now - dodgeCooldownRef.current < 170) return;
    dodgeCooldownRef.current = now;

    const next = attemptsRef.current + 1;
    attemptsRef.current = next;
    setAttempts(next);

    if (next >= MAX_DODGE_ATTEMPTS) {
      setButtonPos({ x: 0, y: 0 });
      setTimeout(() => setPhase('hold'), 260);
      return;
    }

    const { w: vw, h: vh } = getSafeViewport();
    const btnW = btnRef.current?.offsetWidth || 210;
    const btnH = btnRef.current?.offsetHeight || 54;

    const padX = Math.max(18, vw * 0.055);
    const topSafe = Math.max(185, vh * 0.34); // clear of Audio Pill, headline, & dots
    const bottomSafe = Math.max(68, vh * 0.14); // clear of Android/iOS home indicator

    const minX = -Math.max(0, vw / 2 - btnW / 2 - padX);
    const maxX = Math.max(0, vw / 2 - btnW / 2 - padX);
    const minY = Math.max(-vh / 2 + topSafe + btnH / 2, -vh * 0.08);
    const maxY = Math.max(minY + 36, vh / 2 - bottomSafe - btnH / 2);

    const prevPos = btnPosRef.current;
    let nextX = 0;
    let nextY = 0;
    for (let tries = 0; tries < 12; tries++) {
      nextX = minX + Math.random() * (maxX - minX);
      nextY = minY + Math.random() * (maxY - minY);
      const dist = Math.hypot(nextX - prevPos.x, nextY - prevPos.y);
      if (dist > Math.min(115, vw * 0.25) || tries === 11) break;
    }

    setButtonPos({
      x: Math.round(nextX),
      y: Math.round(nextY),
    });
  }, []);

  const stopHold = useCallback(() => {
    setIsHolding(false);
    if (holdRafRef.current) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    if (phaseRef.current === 'hold' && holdProgressRef.current < 1) {
      setHoldProgress(0);
    }
  }, []);

  const completeUnlock = useCallback(() => {
    setPhase('burst');
    setIsHolding(false);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([40, 60, 40]);
      } catch {
        // Ignore unsupported vibration errors
      }
    }
    triggerBurst();
    audio.startAudio(0.75, 2000);
    setIsUnlocked(true);

    setTimeout(() => {
      navigate('/rain', { replace: true });
    }, 1050);
  }, [audio, navigate, setIsUnlocked, triggerBurst]);

  const startHold = useCallback(
    (e) => {
      if (e.cancelable) e.preventDefault();
      if (phaseRef.current !== 'hold') return;
      if (e.pointerId != null && e.currentTarget?.setPointerCapture) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback
        }
      }

      setIsHolding(true);
      holdStartRef.current = performance.now();
      lastVibeStepRef.current = -1;

      audio.startAudio(0.35, 1000);

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(28);
        } catch {
          // ignore
        }
      }

      const tick = (now) => {
        const elapsed = now - holdStartRef.current;
        const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
        setHoldProgress(progress);

        const step = Math.floor(progress * 3);
        if (step > lastVibeStepRef.current && step > 0 && step < 3) {
          lastVibeStepRef.current = step;
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            try {
              navigator.vibrate([32, 42, 32]);
            } catch {
              // ignore
            }
          }
        }

        if (progress >= 1) {
          holdRafRef.current = null;
          completeUnlock();
          return;
        }
        holdRafRef.current = requestAnimationFrame(tick);
      };

      holdRafRef.current = requestAnimationFrame(tick);
    },
    [audio, completeUnlock]
  );

  useEffect(() => {
    return () => {
      if (holdRafRef.current) {
        cancelAnimationFrame(holdRafRef.current);
      }
    };
  }, []);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - holdProgress);
  const currentTease =
    attempts === 0
      ? `Something special is waiting for you, ${name}`
      : teasingLines[Math.min(attempts - 1, teasingLines.length - 1)];

  return (
    <div className="no-callout relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#050205]">
      {/* Soft ambient radial nebula */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(178, 44, 114, 0.25) 0%, rgba(78, 20, 68, 0.14) 38%, rgba(5, 2, 5, 0) 72%)',
        }}
      />

      {/* Stardust & burst canvas */}
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-0" />

      <AnimatePresence mode="wait">
        {/* Phase 1: Entry Gate */}
        {phase === 'entry' && (
          <motion.div
            key="entry-card"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 mx-4 w-full max-w-[420px]"
          >
            {/* Soft breathing glow aura behind card */}
            <div
              className="animate-aura pointer-events-none absolute -inset-6 rounded-[40px] blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(255, 116, 180, 0.28) 0%, rgba(182, 116, 255, 0.16) 45%, transparent 72%)',
              }}
            />

            <div className="glass-panel relative rounded-3xl px-6 py-8 text-center sm:px-10 sm:py-12">
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.14, duration: 0.55 }}
                className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-rose-300/28 bg-rose-400/12 shadow-[0_0_24px_rgba(255,126,185,0.28)] sm:mb-5"
              >
                <Sparkles className="h-5 w-5 text-rose-200/95" />
              </motion.div>

              <h1 className="font-serif text-[clamp(1.72rem,6vw,2.45rem)] font-light leading-tight tracking-wide text-rose-50 text-glow-soft">
                Before this universe begins...
              </h1>

              <p className="mt-2 text-[10.5px] tracking-[0.22em] uppercase text-rose-200/58 sm:mt-2.5 sm:text-xs">
                A little world written for one heart
              </p>

              <form onSubmit={handleNameSubmit} className="mt-7 flex flex-col items-center gap-6 sm:mt-9 sm:gap-7">
                <div className="relative w-full">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="What is your name?"
                    maxLength={32}
                    enterKeyHint="go"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck="false"
                    className="w-full border-b border-rose-300/35 bg-transparent pb-2.5 text-center font-serif text-[1.45rem] font-normal tracking-wide text-white placeholder-rose-200/38 outline-none transition-all duration-300 focus:border-rose-300 focus:shadow-[0_10px_28px_-12px_rgba(255,126,185,0.65)] sm:pb-3 sm:text-2xl"
                  />
                  <span
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] origin-center scale-x-0 bg-gradient-to-r from-transparent via-rose-300 to-transparent transition-transform duration-300"
                    style={{ transform: inputValue.trim() ? 'scaleX(1)' : 'scaleX(0)' }}
                  />
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  className="rose-gold-btn group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-9 py-3 text-sm font-medium tracking-wider text-rose-50 transition-all duration-300"
                >
                  <span>Continue</span>
                  <span className="transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">✨</span>
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}

        {/* Phase 2: Playful Dodging Button (Attempts 1–5) */}
        {phase === 'dodge' && (
          <motion.div
            key="nakhre-dodge"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="relative z-10 flex h-full w-full flex-col items-center justify-center px-5"
          >
            {/* Teasing line fixed gracefully in upper third */}
            <div
              className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-5 text-center"
              style={{ top: 'max(84px, 15dvh)' }}
            >
              <AnimatePresence mode="wait">
                <motion.p
                  key={currentTease}
                  initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.32 }}
                  className="max-w-lg font-serif text-[clamp(1.48rem,5.4vw,2.55rem)] font-light italic leading-snug tracking-wide text-rose-50 text-glow-rose"
                >
                  {currentTease}
                </motion.p>
              </AnimatePresence>

              {/* Subtle playful progress dots */}
              <div className="mt-4 flex items-center gap-2 sm:mt-5">
                {Array.from({ length: MAX_DODGE_ATTEMPTS }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx < attempts
                        ? 'w-5 bg-rose-300 shadow-[0_0_10px_rgba(255,126,185,0.85)]'
                        : 'w-1.5 bg-rose-200/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* The Dodging Button */}
            <motion.button
              ref={btnRef}
              type="button"
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') {
                  dodgeButton();
                }
              }}
              onClick={dodgeButton}
              animate={{
                x: buttonPos.x,
                y: buttonPos.y,
                rotate: attempts > 0 ? (attempts % 2 === 0 ? -2.5 : 2.5) : 0,
              }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 26,
                mass: 0.68,
              }}
              whileTap={{ scale: 0.93 }}
              className="rose-gold-btn no-callout relative z-30 flex min-h-[54px] items-center gap-2.5 whitespace-nowrap rounded-full px-7 py-3.5 text-[15px] font-medium tracking-wide text-rose-50 backdrop-blur-md sm:px-8 sm:py-4 sm:text-base"
            >
              <span>Unlock My Heart</span>
              <span className="text-lg">❤️</span>
            </motion.button>
          </motion.div>
        )}

        {/* Phase 3: Biometric Heartbeat Hold-to-Unlock (Attempt 6) */}
        {(phase === 'hold' || phase === 'burst') && (
          <motion.div
            key="nakhre-hold"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.08 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="no-callout relative z-10 flex flex-col items-center justify-center px-6 text-center"
          >
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: phase === 'burst' ? 0 : 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-8 max-w-md font-serif text-[clamp(1.32rem,5vw,2.15rem)] font-light italic leading-snug text-rose-50 text-glow-rose sm:mb-10"
            >
              Press &amp; Hold for 1.5s to feel my heartbeat, {name}
            </motion.p>

            {/* Pulsing Heartbeat Ring Button */}
            <motion.button
              type="button"
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onContextMenu={(e) => e.preventDefault()}
              animate={{
                scale:
                  phase === 'burst'
                    ? 1.55
                    : isHolding
                    ? [1, 1.07, 1.02, 1.1, 1]
                    : [1, 1.045, 1],
                opacity: phase === 'burst' ? 0 : 1,
              }}
              transition={
                phase === 'burst'
                  ? { duration: 0.5, ease: 'easeOut' }
                  : isHolding
                  ? { duration: 0.72, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 2.1, repeat: Infinity, ease: 'easeInOut' }
              }
              className="no-callout relative flex h-44 w-44 touch-none items-center justify-center rounded-full focus:outline-none sm:h-48 sm:w-48"
              aria-label="Press and hold to feel my heartbeat"
            >
              {/* Soft outer aura */}
              <span
                className="pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
                style={{
                  background: isHolding
                    ? 'radial-gradient(circle, rgba(255, 86, 146, 0.38) 0%, rgba(255, 86, 146, 0.08) 55%, transparent 75%)'
                    : 'radial-gradient(circle, rgba(255, 126, 185, 0.22) 0%, rgba(192, 132, 252, 0.06) 55%, transparent 75%)',
                  transform: `scale(${1 + holdProgress * 0.48})`,
                }}
              />

              {/* SVG Progress Ring */}
              <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 160 160">
                <defs>
                  <linearGradient id="heartbeatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ff7eb9" />
                    <stop offset="50%" stopColor="#ffd0e4" />
                    <stop offset="100%" stopColor="#c084fc" />
                  </linearGradient>
                </defs>
                <circle
                  cx="80"
                  cy="80"
                  r={RING_RADIUS}
                  fill="rgba(22, 8, 20, 0.58)"
                  stroke="rgba(255, 186, 214, 0.24)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="url(#heartbeatGrad)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  style={{
                    filter: 'drop-shadow(0 0 10px rgba(255, 126, 185, 0.9))',
                  }}
                />
              </svg>

              {/* Center Heart Core */}
              <div className="pointer-events-none relative z-10 flex flex-col items-center gap-1">
                <Heart
                  className={`h-11 w-11 transition-all duration-200 ${
                    isHolding
                      ? 'fill-rose-400 text-rose-200 drop-shadow-[0_0_22px_rgba(255,100,165,0.95)]'
                      : 'fill-rose-400/50 text-rose-200 drop-shadow-[0_0_12px_rgba(255,126,185,0.68)]'
                  }`}
                />
                <span className="font-mono text-[10px] tracking-[0.24em] uppercase text-rose-100/80">
                  {isHolding ? `${Math.round(holdProgress * 100)}%` : 'Hold'}
                </span>
              </div>
            </motion.button>

            <motion.p
              animate={{ opacity: phase === 'burst' ? 0 : isHolding ? 0.92 : 0.48 }}
              className="mt-7 font-mono text-[10.5px] tracking-[0.2em] uppercase text-rose-200/72 sm:mt-8 sm:text-[11px]"
            >
              {isHolding ? 'Listen closely... this beat is yours' : 'Keep holding until the ring completes'}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
