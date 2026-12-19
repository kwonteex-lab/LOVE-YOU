import React from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, VolumeX } from 'lucide-react';
import { useLove } from '../context/LoveContext';

export default function TopControls({ showCinemaToggle = true }) {
  const { audio, cinemaMode, toggleCinemaMode } = useLove();
  const activeBars = audio.isPlaying && !audio.isMuted;

  return (
    <div
      className="fixed right-3 z-40 flex items-center gap-2 sm:right-6"
      style={{ top: 'max(14px, env(safe-area-inset-top))' }}
    >
      {/* Floating Audio Pill (hidden in Cinema Mode) */}
      {!cinemaMode && (
        <motion.button
          type="button"
          onClick={audio.toggleMute}
          whileTap={{ scale: 0.94 }}
          title={
            audio.hasAudioTrack
              ? audio.isMuted
                ? 'Unmute music'
                : 'Mute music'
              : 'Drop any .mp3 into src/assets/audio/ for background music'
          }
          aria-label={audio.isMuted ? 'Unmute background audio' : 'Mute background audio'}
          className="glass-pill flex h-10 items-center gap-2 rounded-full px-3.5 text-rose-100/85 transition-colors hover:border-rose-300/35 hover:text-white"
        >
          {audio.isMuted ? (
            <VolumeX className="h-3.5 w-3.5 text-rose-200/60" />
          ) : (
            <div className="flex h-3.5 items-end gap-[2.5px]">
              <span
                className={`w-[2px] origin-bottom rounded-full bg-gradient-to-t from-rose-400 to-rose-100 ${
                  activeBars ? 'h-full eq-bar-1' : 'h-[35%]'
                }`}
              />
              <span
                className={`w-[2px] origin-bottom rounded-full bg-gradient-to-t from-violet-400 to-rose-100 ${
                  activeBars ? 'h-full eq-bar-2' : 'h-[55%]'
                }`}
              />
              <span
                className={`w-[2px] origin-bottom rounded-full bg-gradient-to-t from-rose-400 to-pink-100 ${
                  activeBars ? 'h-full eq-bar-3' : 'h-[40%]'
                }`}
              />
              <span
                className={`w-[2px] origin-bottom rounded-full bg-gradient-to-t from-sky-300 to-rose-100 ${
                  activeBars ? 'h-full eq-bar-4' : 'h-[60%]'
                }`}
              />
            </div>
          )}
          <span className="hidden font-mono text-[10px] tracking-[0.18em] uppercase text-rose-100/70 sm:inline">
            {audio.isMuted ? 'Muted' : audio.hasAudioTrack ? 'Sound' : 'Ambient'}
          </span>
        </motion.button>
      )}

      {/* Subtle Cinema / Reel Mode (Hide UI) Eye Toggle */}
      {showCinemaToggle && (
        <motion.button
          type="button"
          onClick={toggleCinemaMode}
          whileTap={{ scale: 0.92 }}
          title={cinemaMode ? 'Show UI' : 'Cinema Mode (Hide UI)'}
          aria-label={cinemaMode ? 'Show interface' : 'Hide interface for cinema mode'}
          className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 ${
            cinemaMode
              ? 'bg-black/25 text-rose-100/35 hover:bg-black/45 hover:text-rose-100/85'
              : 'glass-pill text-rose-100/75 hover:border-rose-300/35 hover:text-white'
          }`}
        >
          {cinemaMode ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </motion.button>
      )}
    </div>
  );
}
