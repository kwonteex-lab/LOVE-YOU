/**
 * Adaptive device tier detection to keep every scene silky at 60fps
 * across phones (360px-430px), tablets, and high-DPI desktops.
 */
export function getDeviceTier() {
  const width = window.innerWidth || 1280;
  const mem = typeof navigator !== 'undefined' && navigator.deviceMemory ? navigator.deviceMemory : 6;
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 6;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const isMobile = width < 768;
  const isLowEnd = isMobile && (mem <= 4 || cores <= 4);

  return {
    width,
    dpr: isLowEnd ? Math.min(dpr, 1.5) : dpr,
    isMobile,
    isTablet: width >= 768 && width < 1100,
    isLowEnd,
    // Scene 1: 4,000 - 6,500 particles
    rainParticles: isLowEnd ? 4000 : isMobile ? 4600 : width < 1200 ? 5400 : 6400,
    // Scene 2: Globe instances & landmass density
    globeLandPoints: isLowEnd ? 2200 : isMobile ? 3000 : 4800,
    globeTextInstances: isLowEnd ? 420 : isMobile ? 640 : 1100,
    globeHeroCards: isLowEnd ? 18 : isMobile ? 24 : 34,
    // Scene 3: Rose instanced micro-typography sprites
    roseTextInstances: isLowEnd ? 1100 : isMobile ? 1650 : 2800,
    roseStardust: isLowEnd ? 700 : isMobile ? 1100 : 1800,
    roseHeroCards: isLowEnd ? 14 : isMobile ? 20 : 28,
  };
}
