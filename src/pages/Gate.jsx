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

export default function Gate() {
  const { name, setName, setIsUnlocked, audio } = useLove();
  const navigate = useNavigate();

  const [inputValue, setInputValue] = useState(name || '');
  const [phase, setPhase] = useState('entry'); // 'entry' | 'dodge' | 'hold' | 'burst'
  const [attempts, setAttempts] = useState(0); // 0..5
  const [buttonPos, setButtonPos] = useState({ x: 0, y: 0 }); // offset from viewport center
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0); // 0..1

  const inputRef = useRef(null);
  const canvasRef = useRef(null);
  const burstRef = useRef([]);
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

  // Auto-focus name input cleanly on mount
  useEffect(() => {
    if (phase === 'entry') {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  // Ambient floating stardust + rose-gold explosion burst canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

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

    const dustCount = width < 768 ? 90 : 150;
    const dust = Array.from({ length: dustCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.08 - Math.random() * 0.24,
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.025,
      hue: Math.random() < 0.65 ? '255, 190, 222' : Math.random() < 0.85 ? '210, 175, 255' : '255, 240, 215',
    }));

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // Subtle warm crimson radial pulse during hold
      const p = holdProgressRef.current;
      if (phaseRef.current === 'hold' && p > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0085);
        const rad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          10,
          width / 2,
          height / 2,
          Math.max(width, height) * (0.42 + p * 0.28)
        );
        rad.addColorStop(0, `rgba(255, 72, 130, ${0.14 + p * 0.26 + pulse * 0.08})`);
        rad.addColorStop(0.5, `rgba(140, 24, 72, ${0.08 + p * 0.16})`);
        rad.addColorStop(1, 'rgba(5, 2, 5, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);
      }

      // Stardust particles
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        d.x += d.vx;
        d.y += d.vy;
        d.twinkle += d.speed;

        if (d.y < -8) {
          d.y = height + 8;
          d.x = Math.random() * width;
        }
        if (d.x < -8) d.x = width + 8;
        if (d.x > width + 8) d.x = -8;

        const alpha = 0.18 + 0.45 * (0.5 + 0.5 * Math.sin(d.twinkle));
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${d.hue}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Explosion burst particles on heartbeat completion
      const burst = burstRef.current;
      if (burst.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = burst.length - 1; i >= 0; i--) {
          const b = burst[i];
          b.x += b.vx;
          b.y += b.vy;
          b.vx *= 0.968;
          b.vy *= 0.968;
          b.vy += 0.035;
          b.life -= b.decay;

          if (b.life <= 0) {
            burst.splice(i, 1);
            continue;
          }

          const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.size * 3.2);
          g.addColorStop(0, `rgba(255, 245, 240, ${b.life})`);
          g.addColorStop(0.35, `rgba(${b.color}, ${b.life * 0.8})`);
          g.addColorStop(1, `rgba(${b.color}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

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
    const count = window.innerWidth < 768 ? 140 : 220;
    const palette = ['255, 130, 188', '255, 198, 140', '210, 150, 255', '255, 92, 138', '255, 224, 236'];
    const particles = [];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 11.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.6 + Math.random() * 3.8,
        life: 1,
        decay: 0.009 + Math.random() * 0.014,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
    burstRef.current = particles;
  }, []);

  const handleNameSubmit = (e) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned) {
      inputRef.current?.focus();
      return;
    }
    setName(cleaned);
    // Warm up AudioContext on first user gesture (complies with browser autoplay rules)
    audio.startAudio(0.28, 1800);
    setAttempts(0);
    setButtonPos({ x: 0, y: 26 });
    setPhase('dodge');
  };

  // Strict viewport-clamped random teleport position for the dodging button
  const dodgeButton = useCallback(() => {
    const now = performance.now();
    if (now - dodgeCooldownRef.current < 160) return;
    dodgeCooldownRef.current = now;

    const next = attemptsRef.current + 1;
    attemptsRef.current = next;
    setAttempts(next);

    if (next >= MAX_DODGE_ATTEMPTS) {
      // Attempt 6: smoothly center and reveal the Biometric Heartbeat Ring
      setButtonPos({ x: 0, y: 0 });
      setTimeout(() => setPhase('hold'), 260);
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const btnW = btnRef.current?.offsetWidth || 220;
    const btnH = btnRef.current?.offsetHeight || 58;

    const padX = Math.max(20, vw * 0.06);
    const topSafe = Math.max(150, vh * 0.28); // leave room for teasing headline & top pills
    const bottomSafe = Math.max(56, vh * 0.12);

    const minX = -Math.max(0, vw / 2 - btnW / 2 - padX);
    const maxX = Math.max(0, vw / 2 - btnW / 2 - padX);
    const minY = Math.max(-vh / 2 + topSafe + btnH / 2, -vh * 0.16);
    const maxY = Math.max(minY + 40, vh / 2 - bottomSafe - btnH / 2);

    const prevPos = btnPosRef.current;
    // Ensure meaningful jump distance from previous position
    let nextX = 0;
    let nextY = 0;
    for (let tries = 0; tries < 10; tries++) {
      nextX = minX + Math.random() * (maxX - minX);
      nextY = minY + Math.random() * (maxY - minY);
      const dist = Math.hypot(nextX - prevPos.x, nextY - prevPos.y);
      if (dist > Math.min(130, vw * 0.26) || tries === 9) break;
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
    // Smoothly fade background MP3 to full 0.75 over 2 seconds
    audio.startAudio(0.75, 2000);
    setIsUnlocked(true);

    setTimeout(() => {
      navigate('/rain', { replace: true });
    }, 1150);
  }, [audio, navigate, setIsUnlocked, triggerBurst]);

  const startHold = useCallback(
    (e) => {
      e.preventDefault();
      if (phaseRef.current !== 'hold') return;
      setIsHolding(true);
      holdStartRef.current = performance.now();
      lastVibeStepRef.current = -1;

      // Ensure audio unlocks cleanly even if browser blocked earlier gesture
      audio.startAudio(0.35, 1000);

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(30);
        } catch {
          // ignore
        }
      }

      const tick = (now) => {
        const elapsed = now - holdStartRef.current;
        const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
        setHoldProgress(progress);

        // Subtle heartbeat haptic pulses at ~33% and ~66%
        const step = Math.floor(progress * 3);
        if (step > lastVibeStepRef.current && step > 0 && step < 3) {
          lastVibeStepRef.current = step;
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            try {
              navigator.vibrate([35, 45, 35]);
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
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#050205]">
      {/* Soft ambient radial nebula */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-700"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(168, 42, 108, 0.22) 0%, rgba(72, 18, 62, 0.12) 38%, rgba(5, 2, 5, 0) 72%)',
        }}
      />

      {/* Stardust & burst canvas */}
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-0" />

      <AnimatePresence mode="wait">
        {/* Phase 1: Entry Gate */}
        {phase === 'entry' && (
          <motion.div
            key="entry-card"
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.95 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel relative z-10 mx-5 w-full max-w-[430px] rounded-3xl px-7 py-10 text-center sm:px-10 sm:py-12"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15, duration: 0.6 }}
              className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-full border border-rose-300/25 bg-rose-400/10"
            >
              <Sparkles className="h-5 w-5 text-rose-200/90" />
            </motion.div>

            <h1 className="font-serif text-[clamp(1.85rem,5vw,2.45rem)] font-light leading-tight tracking-wide text-rose-50 text-glow-soft">
              Before this universe begins...
            </h1>

            <p className="mt-2.5 text-xs tracking-[0.2em] uppercase text-rose-200/55">
              A little world written for one heart
            </p>

            <form onSubmit={handleNameSubmit} className="mt-9 flex flex-col items-center gap-7">
              <div className="relative w-full">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="What is your name?"
                  maxLength={32}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck="false"
                  className="w-full border-b border-rose-300/35 bg-transparent pb-3 text-center font-serif text-2xl font-normal tracking-wide text-white placeholder-rose-200/38 outline-none transition-all duration-300 focus:border-rose-300 focus:shadow-[0_10px_28px_-12px_rgba(255,126,185,0.65)]"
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
                className="rose-gold-btn group inline-flex items-center justify-center gap-2 rounded-full px-9 py-3.5 text-sm font-medium tracking-wider text-rose-50 transition-all duration-300"
              >
                <span>Continue</span>
                <span className="transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">✨</span>
              </motion.button>
            </form>
          </motion.div>
        )}

        {/* Phase 2: Playful Dodging Button (Attempts 1–5) */}
        {phase === 'dodge' && (
          <motion.div
            key="nakhre-dodge"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6"
          >
            {/* Teasing line fixed gracefully in upper third */}
            <div className="pointer-events-none fixed inset-x-0 top-[14vh] z-20 flex flex-col items-center px-6 text-center sm:top-[18vh]">
              <AnimatePresence mode="wait">
                <motion.p
                  key={currentTease}
                  initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.35 }}
                  className="font-serif text-[clamp(1.6rem,5.2vw,2.6rem)] font-light italic tracking-wide text-rose-50 text-glow-rose"
                >
                  {currentTease}
                </motion.p>
              </AnimatePresence>

              {/* Subtle playful progress dots */}
              <div className="mt-5 flex items-center gap-2">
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
                mass: 0.7,
              }}
              whileTap={{ scale: 0.94 }}
              className="rose-gold-btn relative z-30 flex items-center gap-2.5 whitespace-nowrap rounded-full px-8 py-4 text-base font-medium tracking-wide text-rose-50 backdrop-blur-md select-none"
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
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center justify-center px-6 text-center select-none"
          >
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: phase === 'burst' ? 0 : 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-10 max-w-md font-serif text-[clamp(1.4rem,4.6vw,2.15rem)] font-light italic leading-snug text-rose-50 text-glow-rose"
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
                    : [1, 1.04, 1],
                opacity: phase === 'burst' ? 0 : 1,
              }}
              transition={
                phase === 'burst'
                  ? { duration: 0.55, ease: 'easeOut' }
                  : isHolding
                  ? { duration: 0.72, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
              }
              className="relative flex h-44 w-44 touch-none items-center justify-center rounded-full focus:outline-none"
              aria-label="Press and hold to feel my heartbeat"
            >
              {/* Soft outer aura */}
              <span
                className="pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
                style={{
                  background: isHolding
                    ? 'radial-gradient(circle, rgba(255, 86, 146, 0.36) 0%, rgba(255, 86, 146, 0.08) 55%, transparent 75%)'
                    : 'radial-gradient(circle, rgba(255, 126, 185, 0.2) 0%, rgba(192, 132, 252, 0.05) 55%, transparent 75%)',
                  transform: `scale(${1 + holdProgress * 0.45})`,
                }}
              />

              {/* SVG Progress Ring */}
              <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 160 160">
                <defs>
                  <linearGradient id="heartbeatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ff7eb9" />
                    <stop offset="50%" stopColor="#ffb3d1" />
                    <stop offset="100%" stopColor="#c084fc" />
                  </linearGradient>
                </defs>
                {/* Track */}
                <circle
                  cx="80"
                  cy="80"
                  r={RING_RADIUS}
                  fill="rgba(22, 8, 20, 0.55)"
                  stroke="rgba(255, 186, 214, 0.22)"
                  strokeWidth="2.5"
                />
                {/* Active progress */}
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
                    filter: 'drop-shadow(0 0 10px rgba(255, 126, 185, 0.85))',
                  }}
                />
              </svg>

              {/* Center Heart Core */}
              <div className="relative z-10 flex flex-col items-center gap-1">
                <Heart
                  className={`h-11 w-11 transition-all duration-200 ${
                    isHolding
                      ? 'fill-rose-400 text-rose-200 drop-shadow-[0_0_22px_rgba(255,100,165,0.95)]'
                      : 'fill-rose-400/45 text-rose-200 drop-shadow-[0_0_12px_rgba(255,126,185,0.65)]'
                  }`}
                />
                <span className="font-mono text-[10px] tracking-[0.24em] uppercase text-rose-100/75">
                  {isHolding ? `${Math.round(holdProgress * 100)}%` : 'Hold'}
                </span>
              </div>
            </motion.button>

            <motion.p
              animate={{ opacity: phase === 'burst' ? 0 : isHolding ? 0.9 : 0.45 }}
              className="mt-8 font-mono text-[11px] tracking-[0.22em] uppercase text-rose-200/70"
            >
              {isHolding ? 'Listen closely...' : 'Keep holding until the ring completes'}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
