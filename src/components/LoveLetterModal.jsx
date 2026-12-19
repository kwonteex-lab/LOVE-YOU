import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, X } from 'lucide-react';
import { useLove } from '../context/LoveContext';
import { getLoveLetter } from '../data/quotes';

export default function LoveLetterModal() {
  const { name, isLetterOpen, closeLetter } = useLove();
  const [isOpenedEnvelope, setIsOpenedEnvelope] = useState(false);

  const letter = useMemo(() => getLoveLetter(name || 'My Love'), [name]);

  useEffect(() => {
    if (isLetterOpen) {
      setIsOpenedEnvelope(false);
      const timer = setTimeout(() => setIsOpenedEnvelope(true), 680);
      return () => clearTimeout(timer);
    }
  }, [isLetterOpen]);

  useEffect(() => {
    if (!isLetterOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeLetter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLetterOpen, closeLetter]);

  return (
    <AnimatePresence>
      {isLetterOpen && (
        <motion.div
          key="love-letter-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          onClick={closeLetter}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040106]/78 p-4 backdrop-blur-md sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-[540px] flex-col items-center justify-center"
          >
            <AnimatePresence mode="wait">
              {!isOpenedEnvelope ? (
                /* Animated Dark-Glass Envelope Intro */
                <motion.div
                  key="envelope-sealed"
                  initial={{ opacity: 0, scale: 0.86, y: 24 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.08, y: -20 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => setIsOpenedEnvelope(true)}
                  className="glass-panel relative flex h-56 w-full max-w-[360px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl"
                >
                  {/* Animated triangular top flap */}
                  <motion.div
                    initial={{ rotateX: 0 }}
                    animate={{ rotateX: -160 }}
                    transition={{ delay: 0.25, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transformOrigin: 'top center',
                      clipPath: 'polygon(0 0, 100% 0, 50% 56%)',
                    }}
                    className="absolute inset-x-0 top-0 h-full bg-gradient-to-b from-rose-300/20 via-pink-500/12 to-transparent border-t border-rose-200/30"
                  />

                  {/* Wax seal */}
                  <motion.div
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 1.25, opacity: 0 }}
                    transition={{ delay: 0.35, duration: 0.45 }}
                    className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border border-rose-200/60 bg-gradient-to-br from-rose-400 via-pink-500 to-purple-500 shadow-[0_0_32px_rgba(255,100,165,0.75)]"
                  >
                    <Heart className="h-6 w-6 fill-white text-white" />
                  </motion.div>

                  <span className="absolute bottom-5 font-mono text-[10px] tracking-[0.25em] uppercase text-rose-200/65">
                    For {name || 'you'}
                  </span>
                </motion.div>
              ) : (
                /* Unfolded Luxury Glass Love Letter */
                <motion.div
                  key="letter-content"
                  initial={{ opacity: 0, y: 28, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 18, scale: 0.96 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-panel relative max-h-[84vh] w-full overflow-hidden rounded-3xl"
                >
                  {/* Subtle glowing inner top border */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-rose-300/60 to-transparent" />

                  {/* Close button */}
                  <button
                    type="button"
                    onClick={closeLetter}
                    aria-label="Close love letter"
                    className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-rose-200/20 bg-black/25 text-rose-100/75 transition-colors hover:border-rose-300/50 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <div className="letter-scroll max-h-[84vh] overflow-y-auto px-7 py-9 sm:px-11 sm:py-11">
                    <div className="mb-6 flex items-center gap-3">
                      <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-rose-300/35" />
                      <Heart className="h-4 w-4 fill-rose-400/80 text-rose-200 drop-shadow-[0_0_10px_rgba(255,126,185,0.8)]" />
                      <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-rose-300/35" />
                    </div>

                    <h2 className="font-serif text-[clamp(1.5rem,4.5vw,2rem)] font-medium italic text-rose-50 text-glow-rose">
                      {letter.salutation}
                    </h2>

                    <div className="mt-5 space-y-4 font-serif text-[17px] font-light leading-relaxed tracking-[0.01em] text-rose-50/88 sm:text-[18.5px]">
                      {letter.paragraphs.map((p, idx) => (
                        <motion.p
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.14 + idx * 0.11, duration: 0.55 }}
                        >
                          {p}
                        </motion.p>
                      ))}
                    </div>

                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.65, duration: 0.6 }}
                      className="mt-8 flex flex-col items-end text-right"
                    >
                      <span className="font-serif text-base italic text-rose-200/70">
                        {letter.closing}
                      </span>
                      <span className="mt-1 font-script text-4xl text-rose-200 text-glow-rose">
                        {letter.signature}
                      </span>
                    </motion.div>

                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.82, duration: 0.6 }}
                      className="mt-7 border-t border-rose-200/12 pt-4 text-center font-mono text-[10.5px] tracking-[0.14em] text-rose-200/55"
                    >
                      {letter.postscript}
                    </motion.p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
