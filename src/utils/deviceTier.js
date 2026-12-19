/**
 * Adaptive device tier detection to keep every scene silky smooth
 * across phones (360px-430px), tablets, and high-DPI desktops without overheating.
 */
export function getDeviceTier() {
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 720;
  const hasCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const mem = typeof navigator !== 'undefined' && navigator.deviceMemory ? navigator.deviceMemory : 6;
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 6;
  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  const isMobile = width < 768 || (hasCoarsePointer && Math.min(width, height) < 600);
  const isTablet = !isMobile && (width < 1100 || hasCoarsePointer);
  const isLowEnd = isMobile && (mem <= 4 || cores <= 4);
  const isPortrait = height > width;

  // Cap DPR tighter on mobile Canvas/WebGL for locked 60fps & crisp visuals
  const dpr = isLowEnd
    ? Math.min(rawDpr, 1.25)
    : isMobile
    ? Math.min(rawDpr, 1.5)
    : Math.min(rawDpr, 2);

  return {
    width,
    height,
    aspect: width / Math.max(1, height),
    isPortrait,
    dpr,
    isMobile,
    isTablet,
    isLowEnd,
    // Scene 1: 2D Canvas silhouettes + rain (tuned for silky 60fps mobile)
    rainParticles: isLowEnd ? 2800 : isMobile ? 3500 : width < 1200 ? 4800 : 5800,
    rainDpr: isLowEnd ? 1 : isMobile ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 2),
    // Scene 2: Globe instances & landmass density
    globeLandPoints: isLowEnd ? 1900 : isMobile ? 2800 : 4800,
    globeTextInstances: isLowEnd ? 320 : isMobile ? 520 : 1050,
    globeHeroCards: isLowEnd ? 12 : isMobile ? 18 : 30,
    globeStars: isLowEnd ? 600 : isMobile ? 950 : 1800,
    // Scene 3: Rose instanced micro-typography sprites
    roseTextInstances: isLowEnd ? 820 : isMobile ? 1250 : 2600,
    roseStardust: isLowEnd ? 480 : isMobile ? 820 : 1650,
    roseHeroCards: isLowEnd ? 10 : isMobile ? 15 : 26,
    roseFallingPetals: isLowEnd ? 14 : isMobile ? 22 : 34,
    // Text atlas resolution (smaller on phones = faster startup & lower VRAM)
    atlasCellW: isMobile ? 384 : 512,
    atlasCellH: isMobile ? 96 : 128,
    atlasFont: isMobile ? 30 : 40,
  };
}
