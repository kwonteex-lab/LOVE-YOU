import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CloudRain, Flower2, Globe2, Heart, Mail, Repeat } from 'lucide-react';
import { useLove } from '../context/LoveContext';

const ITEMS = [
  { id: 'rain', path: '/rain', label: 'Rain', Icon: CloudRain },
  { id: 'globe', path: '/globe', label: 'Globe', Icon: Globe2 },
  { id: 'rose', path: '/rose', label: 'Rose', Icon: Flower2 },
];

export default function Dock() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { autoLoop, toggleAutoLoop, openLetter, cinemaMode } = useLove();

  if (cinemaMode) return null;

  return (
    <motion.nav
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Scene navigation"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-2.5 sm:px-4"
      style={{ bottom: 'max(14px, env(safe-area-inset-bottom))' }}
    >
      <div className="glass-pill pointer-events-auto flex max-w-[calc(100vw-16px)] items-center gap-0.5 rounded-full p-1 sm:gap-1.5 sm:p-1.5">
        {ITEMS.map(({ id, path, label, Icon }) => {
          const active = pathname === path;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(path)}
              className={`relative flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium tracking-wide transition-colors duration-300 sm:px-4 sm:text-xs ${
                active ? 'text-white' : 'text-rose-100/60 hover:text-rose-50'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="dock-active-pill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full border border-rose-300/35 bg-gradient-to-r from-rose-400/28 via-pink-400/22 to-violet-400/28 shadow-[0_0_20px_rgba(255,126,185,0.38)]"
                />
              )}
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}

        {/* Subtle divider */}
        <span className="mx-0.5 h-5 w-[1px] shrink-0 bg-rose-200/18" />

        {/* Love Note Modal Trigger */}
        <button
          type="button"
          onClick={openLetter}
          className="flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium tracking-wide text-rose-200/92 transition-all duration-300 hover:bg-rose-400/15 hover:text-white active:scale-95 sm:px-4 sm:text-xs"
        >
          <span className="relative inline-flex shrink-0 items-center justify-center">
            <Mail className="h-3.5 w-3.5 text-rose-300" />
            <Heart className="absolute -right-1 -top-1 h-2 w-2 fill-rose-400 text-rose-300" />
          </span>
          <span className="whitespace-nowrap min-[400px]:hidden">Note</span>
          <span className="hidden whitespace-nowrap min-[400px]:inline">Love Note</span>
        </button>

        {/* Auto-Loop Toggle */}
        <button
          type="button"
          onClick={toggleAutoLoop}
          title={autoLoop ? 'Auto-loop is ON' : 'Auto-loop is OFF'}
          aria-label={autoLoop ? 'Disable auto loop' : 'Enable auto loop'}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 active:scale-90 sm:h-10 sm:w-10 ${
            autoLoop
              ? 'bg-rose-400/18 text-rose-200 shadow-[0_0_12px_rgba(255,126,185,0.3)]'
              : 'text-rose-100/35 hover:text-rose-100/75'
          }`}
        >
          <Repeat className={`h-3.5 w-3.5 ${autoLoop ? 'opacity-100' : 'opacity-60'}`} />
        </button>
      </div>
    </motion.nav>
  );
}
