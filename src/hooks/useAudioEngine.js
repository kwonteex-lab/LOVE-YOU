import { useCallback, useEffect, useRef, useState } from 'react';

// Automatically detects the first .mp3 dropped into src/assets/audio/
const audioModules = import.meta.glob('../assets/audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

const detectedTrackUrl = Object.values(audioModules)[0] || null;

const TARGET_VOLUME = 0.75;
const FADE_DURATION_MS = 2000;

export function useAudioEngine() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const hasAudioTrack = Boolean(detectedTrackUrl);

  const audioElRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const fadeFrameRef = useRef(null);
  const currentVolRef = useRef(0);
  const isMutedRef = useRef(false);
  const energyRef = useRef({ bass: 0, mid: 0, overall: 0 });
  const lastSampleTimeRef = useRef(0);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const cancelFade = useCallback(() => {
    if (fadeFrameRef.current) {
      cancelAnimationFrame(fadeFrameRef.current);
      fadeFrameRef.current = null;
    }
  }, []);

  const rampVolume = useCallback(
    (toVolume, durationMs = FADE_DURATION_MS) => {
      cancelFade();
      const audio = audioElRef.current;
      if (!audio) return;

      const startVol = currentVolRef.current;
      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // Smooth ease-out cubic
        const eased = 1 - Math.pow(1 - t, 3);
        const nextVol = startVol + (toVolume - startVol) * eased;
        currentVolRef.current = nextVol;
        audio.volume = Math.max(0, Math.min(1, nextVol));

        if (t < 1) {
          fadeFrameRef.current = requestAnimationFrame(step);
        } else {
          fadeFrameRef.current = null;
        }
      };

      fadeFrameRef.current = requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const ensureAudioInitialized = useCallback(() => {
    if (!detectedTrackUrl) return null;
    if (audioElRef.current) return audioElRef.current;

    const audio = new Audio(detectedTrackUrl);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.crossOrigin = 'anonymous';
    audioElRef.current = audio;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        const ctx = new AudioContextClass();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.82;

        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);
      }
    } catch {
      // Fallback: audio still plays cleanly without Web Audio analyser
    }

    return audio;
  }, []);

  /**
   * Starts audio on user interaction.
   * targetVol allows gently warming up audio on the gate (e.g. 0.25) and
   * fading up to full 0.75 on heartbeat unlock.
   */
  const startAudio = useCallback(
    (targetVol = TARGET_VOLUME, durationMs = FADE_DURATION_MS) => {
      setIsStarted(true);
      if (!detectedTrackUrl) {
        setIsPlaying(true);
        return;
      }

      const audio = ensureAudioInitialized();
      if (!audio) return;

      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }

      if (audio.paused) {
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            if (!isMutedRef.current) {
              rampVolume(targetVol, durationMs);
            }
          })
          .catch(() => {
            // Browser blocked autoplay; will retry cleanly on next gesture
            setIsPlaying(false);
          });
      } else if (!isMutedRef.current) {
        rampVolume(targetVol, durationMs);
      }
    },
    [ensureAudioInitialized, rampVolume]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;

      if (!detectedTrackUrl) {
        setIsPlaying(!next);
        return next;
      }

      const audio = audioElRef.current;
      if (!audio) {
        if (!next) {
          startAudio(TARGET_VOLUME, 1200);
        }
        return next;
      }

      if (next) {
        rampVolume(0, 420);
      } else {
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
        if (audio.paused) {
          audio
            .play()
            .then(() => {
              setIsPlaying(true);
              rampVolume(TARGET_VOLUME, 900);
            })
            .catch(() => {});
        } else {
          rampVolume(TARGET_VOLUME, 700);
        }
      }
      return next;
    });
  }, [rampVolume, startAudio]);

  /**
   * High-frequency audio energy sampler designed to be called inside
   * Three.js / Canvas2D requestAnimationFrame loops with zero React re-renders.
   */
  const sampleEnergy = useCallback((nowMs = performance.now()) => {
    // Avoid redundant sampling within the same animation frame
    if (nowMs - lastSampleTimeRef.current < 10) {
      return energyRef.current;
    }
    lastSampleTimeRef.current = nowMs;

    const analyser = analyserRef.current;
    const data = dataArrayRef.current;
    const audio = audioElRef.current;

    if (analyser && data && audio && !audio.paused && !isMutedRef.current) {
      analyser.getByteFrequencyData(data);

      // Bass bins (low frequencies ~0-220Hz)
      let bassSum = 0;
      const bassEnd = 8;
      for (let i = 0; i < bassEnd; i++) {
        bassSum += data[i];
      }
      const rawBass = bassSum / (bassEnd * 255);

      // Mid bins (melody/vocals ~250-2400Hz)
      let midSum = 0;
      const midStart = 8;
      const midEnd = 38;
      for (let i = midStart; i < midEnd; i++) {
        midSum += data[i];
      }
      const rawMid = midSum / ((midEnd - midStart) * 255);

      const prev = energyRef.current;
      // Smooth exponential damping for silky cinematic pulsing
      prev.bass += (rawBass - prev.bass) * 0.2;
      prev.mid += (rawMid - prev.mid) * 0.18;
      prev.overall = Math.min(1, prev.bass * 0.62 + prev.mid * 0.45);
      return prev;
    }

    // Gentle synthetic ambient heartbeat envelope when muted or no MP3 is present
    const t = nowMs * 0.001;
    const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2.1), 3) * 0.22;
    const breath = (0.5 + 0.5 * Math.sin(t * 0.85)) * 0.16;
    const prev = energyRef.current;
    const targetBass = isMutedRef.current ? 0.05 : beat + 0.06;
    const targetMid = isMutedRef.current ? 0.04 : breath + 0.05;
    prev.bass += (targetBass - prev.bass) * 0.1;
    prev.mid += (targetMid - prev.mid) * 0.1;
    prev.overall = Math.min(1, prev.bass * 0.6 + prev.mid * 0.5);
    return prev;
  }, []);

  useEffect(() => {
    return () => {
      cancelFade();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = '';
        audioElRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [cancelFade]);

  return {
    hasAudioTrack,
    isPlaying,
    isMuted,
    isStarted,
    energyRef,
    startAudio,
    toggleMute,
    sampleEnergy,
  };
}
