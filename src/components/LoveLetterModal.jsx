import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Sparkles, X } from 'lucide-react';
import { useLove } from '../context/LoveContext';
import { getLoveLetter } from '../data/quotes';

export default function LoveLetterModal() {
  const { name, isLetterOpen, closeLetter } = useLove();
  const [isOpenedEnvelope, setIsOpenedEnvelope] = useState(false);

  const letter = useMemo(() => getLoveLetter(name || 'My Love'), [name]);

  useEffect(() => {
    if (isLetterOpen) {
      setIsOpenedEnvelope(false);
      const timer = setTimeout(() => setIsOpenedEnvelope(true), 780);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040106]/80 p-3.5 backdrop-blur-md sm:p-6"
          style={{
            paddingTop: 'max(14px, env(safe-area-inset-top))',
            paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
          }}
        >
          {/* Warm soft glow behind the letter */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(255, 110, 175, 0.14) 0%, rgba(120, 40, 110, 0.08) 38%, rgba(4, 1, 6, 0) 70%)',
            }}
          />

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
                  exit={{ opacity: 0, scale: 1.06, y: -18 }}
                  transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => setIsOpenedEnvelope(true)}
                  className="glass-panel relative flex h-52 w-full max-w-[340px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl sm:h-56 sm:max-w-[360px]"
                >
                  {/* Animated triangular top flap */}
                  <motion.div
                    initial={{ rotateX: 0 }}
                    animate={{ rotateX: -165 }}
                    transition={{ delay: 0.25, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transformOrigin: 'top center',
                      clipPath: 'polygon(0 0, 100% 0, 50% 56%)',
                    }}
                    className="absolute inset-x-0 top-0 h-full border-t border-rose-200/30 bg-gradient-to-b from-rose-300/24 via-pink-500/14 to-transparent"
                  />

                  {/* Wax seal */}
                  <motion.div
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 1.32, opacity: 0 }}
                    transition={{ delay: 0.38, duration: 0.48 }}
                    className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border border-rose-200/65 bg-gradient-to-br from-rose-400 via-pink-500 to-purple-500 shadow-[0_0_34px_rgba(255,100,165,0.78)]"
                  >
                    <Heart className="h-6 w-6 fill-white text-white" />
                  </motion.div>

                  <span className="absolute bottom-5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] uppercase text-rose-200/70">
                    <Sparkles className="h-3 w-3 text-rose-300/80" />
                    For {name || 'you'}
                  </span>
                </motion.div>
              ) : (
                /* Unfolded Luxury Glass Love Letter */
                <motion.div
                  key="letter-content"
                  initial={{ opacity: 0, y: 24, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 16, scale: 0.96 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-panel relative max-h-[82dvh] w-full overflow-hidden rounded-3xl"
                >
                  {/* Subtle glowing inner top border */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-rose-300/70 to-transparent" />

                  {/* Close button */}
                  <button
                    type="button"
                    onClick={closeLetter}
                    aria-label="Close love letter"
                    className="absolute right-3.5 top-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-rose-200/22 bg-black/35 text-rose-100/80 transition-colors hover:border-rose-300/55 hover:text-white active:scale-90 sm:right-4 sm:top-4"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <div className="letter-scroll max-h-[82dvh] overflow-y-auto overscroll-contain px-6 py-8 sm:px-11 sm:py-11">
                    <div className="mb-5 flex items-center gap-3 sm:mb-6">
                      <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-rose-300/38" />
                      <Heart className="h-4 w-4 fill-rose-400/85 text-rose-200 drop-shadow-[0_0_12px_rgba(255,126,185,0.85)]" />
                      <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-rose-300/38" />
                    </div>

                    <h2 className="pr-8 font-serif text-[clamp(1.45rem,4.8vw,2.05rem)] font-medium italic text-rose-50 text-glow-rose">
                      {letter.salutation}
                    </h2>

                    <div className="mt-4 space-y-3.5 font-serif text-[16.5px] font-light leading-relaxed tracking-[0.01em] text-rose-50/90 sm:mt-5 sm:space-y-4 sm:text-[18.5px]">
                      {letter.paragraphs.map((p, idx) => (
                        <motion.p
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.12 + idx * 0.1, duration: 0.5 }}
                        >
                          {p}
                        </motion.p>
                      ))}
                    </div>

                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.58, duration: 0.55 }}
                      className="mt-7 flex flex-col items-end text-right sm:mt-8"
                    >
                      <span className="font-serif text-[15px] italic text-rose-200/72 sm:text-base">
                        {letter.closing}
                      </span>
                      <span className="mt-1 font-script text-[2.2rem] leading-tight text-rose-200 text-glow-rose sm:text-4xl">
                        {letter.signature}
                      </span>
                    </motion.div>

                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.74, duration: 0.55 }}
                      className="mt-6 border-t border-rose-200/14 pt-4 text-center font-mono text-[10px] leading-relaxed tracking-[0.12em] text-rose-200/58 sm:mt-7 sm:text-[10.5px]"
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
