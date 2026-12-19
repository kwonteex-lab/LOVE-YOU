import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAudioEngine } from '../hooks/useAudioEngine';

const LoveContext = createContext(null);

export function LoveProvider({ children }) {
  // Strictly in React state — resets cleanly on every page refresh
  const [name, setNameState] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [autoLoop, setAutoLoop] = useState(true);
  const [loopCount, setLoopCount] = useState(0);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [isLetterOpen, setIsLetterOpen] = useState(false);

  const audio = useAudioEngine();

  const setName = useCallback((rawName) => {
    const cleaned = rawName.trim().slice(0, 32);
    setNameState(cleaned);
  }, []);

  const incrementLoop = useCallback(() => {
    setLoopCount((c) => c + 1);
  }, []);

  const toggleAutoLoop = useCallback(() => {
    setAutoLoop((v) => !v);
  }, []);

  const toggleCinemaMode = useCallback(() => {
    setCinemaMode((v) => !v);
  }, []);

  const openLetter = useCallback(() => {
    setIsLetterOpen(true);
  }, []);

  const closeLetter = useCallback(() => {
    setIsLetterOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      name,
      setName,
      isUnlocked,
      setIsUnlocked,
      autoLoop,
      toggleAutoLoop,
      loopCount,
      incrementLoop,
      cinemaMode,
      setCinemaMode,
      toggleCinemaMode,
      isLetterOpen,
      openLetter,
      closeLetter,
      audio,
    }),
    [
      name,
      setName,
      isUnlocked,
      autoLoop,
      toggleAutoLoop,
      loopCount,
      incrementLoop,
      cinemaMode,
      toggleCinemaMode,
      isLetterOpen,
      openLetter,
      closeLetter,
      audio,
    ]
  );

  return <LoveContext.Provider value={value}>{children}</LoveContext.Provider>;
}

export function useLove() {
  const ctx = useContext(LoveContext);
  if (!ctx) {
    throw new Error('useLove must be used within a LoveProvider');
  }
  return ctx;
}
