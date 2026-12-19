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
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Scene navigation"
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 pb-[env(safe-area-inset-bottom)] sm:bottom-6"
    >
      <div className="glass-pill flex items-center gap-1 rounded-full p-1.5 sm:gap-1.5">
        {ITEMS.map(({ id, path, label, Icon }) => {
          const active = pathname === path;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(path)}
              className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium tracking-wide transition-colors duration-300 sm:px-4 ${
                active ? 'text-white' : 'text-rose-100/60 hover:text-rose-50'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="dock-active-pill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full border border-rose-300/35 bg-gradient-to-r from-rose-400/25 via-pink-400/20 to-violet-400/25 shadow-[0_0_20px_rgba(255,126,185,0.35)]"
                />
              )}
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}

        {/* Subtle divider */}
        <span className="mx-0.5 h-5 w-[1px] bg-rose-200/15" />

        {/* Love Note Modal Trigger */}
        <button
          type="button"
          onClick={openLetter}
          className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium tracking-wide text-rose-200/90 transition-all duration-300 hover:bg-rose-400/15 hover:text-white sm:px-4"
        >
          <span className="relative inline-flex items-center justify-center">
            <Mail className="h-3.5 w-3.5 text-rose-300" />
            <Heart className="absolute -right-1 -top-1 h-2 w-2 fill-rose-400 text-rose-300" />
          </span>
          <span className="whitespace-nowrap">Love Note</span>
        </button>

        {/* Auto-Loop Toggle */}
        <button
          type="button"
          onClick={toggleAutoLoop}
          title={autoLoop ? 'Auto-loop is ON' : 'Auto-loop is OFF'}
          aria-label={autoLoop ? 'Disable auto loop' : 'Enable auto loop'}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-300 ${
            autoLoop
              ? 'bg-rose-400/15 text-rose-200 shadow-[0_0_12px_rgba(255,126,185,0.28)]'
              : 'text-rose-100/35 hover:text-rose-100/75'
          }`}
        >
          <Repeat className={`h-3.5 w-3.5 ${autoLoop ? 'opacity-100' : 'opacity-60'}`} />
        </button>
      </div>
    </motion.nav>
  );
}
