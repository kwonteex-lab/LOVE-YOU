import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLove } from '../context/LoveContext';
import { getLoveWhispers } from '../data/quotes';

const POSITIONS = [
  'left-5 top-[34%] text-left max-w-[210px]',
  'right-5 top-[28%] text-right max-w-[210px]',
  'left-6 bottom-[24%] text-left max-w-[220px]',
  'right-6 bottom-[28%] text-right max-w-[220px]',
];

export default function LoveWhispers() {
  const { name, loopCount, cinemaMode } = useLove();
  const whispers = useMemo(() => getLoveWhispers(name || 'love'), [name]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setIndex(loopCount % whispers.length);
  }, [loopCount, whispers.length]);

  useEffect(() => {
    let hideTimer;
    const cycle = () => {
      setVisible(true);
      hideTimer = setTimeout(() => {
        setVisible(false);
      }, 5200);
    };

    const initial = setTimeout(cycle, 2600);
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % whispers.length);
      cycle();
    }, 8400);

    return () => {
      clearTimeout(initial);
      clearTimeout(hideTimer);
      clearInterval(interval);
    };
  }, [whispers.length]);

  if (cinemaMode) return null;

  const text = whispers[index % whispers.length];
  const posClass = POSITIONS[index % POSITIONS.length];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 hidden overflow-hidden sm:block">
      <AnimatePresence mode="wait">
        {visible && (
          <motion.p
            key={`${index}-${text}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 0.34, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
            className={`absolute font-serif text-sm italic leading-relaxed tracking-wide text-rose-100 md:text-[15px] ${posClass}`}
          >
            “{text}”
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
