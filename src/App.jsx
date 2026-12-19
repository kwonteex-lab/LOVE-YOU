import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LoveProvider, useLove } from './context/LoveContext';
import Gate from './pages/Gate';
import RainScene from './pages/RainScene';
import GlobeScene from './pages/GlobeScene';
import RoseScene from './pages/RoseScene';
import TopControls from './components/TopControls';
import Dock from './components/Dock';
import LoveWhispers from './components/LoveWhispers';
import LoveLetterModal from './components/LoveLetterModal';
import SceneErrorBoundary from './components/SceneErrorBoundary';

function SceneTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="h-full w-full"
    >
      {children}
    </motion.div>
  );
}

/**
 * Ensures every refresh starts cleanly at the Entry Gate (`/`)
 * because `name` lives strictly in React state with zero persistence.
 */
function RequireName({ children }) {
  const { name } = useLove();
  if (!name) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isGate = location.pathname === '/';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#050205]">
      {/* Subtle cinematic vignette */}
      <div className="film-vignette fixed inset-0 z-30" />

      {/* Top-right floating Audio Pill + Cinema Mode eye toggle */}
      <TopControls showCinemaToggle={!isGate} />

      {/* Drifting poetic love whispers across scenes */}
      {!isGate && <LoveWhispers />}

      {/* Cross-fading scene routes */}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <SceneTransition>
                <Gate />
              </SceneTransition>
            }
          />
          <Route
            path="/rain"
            element={
              <RequireName>
                <SceneTransition>
                  <SceneErrorBoundary onReset={() => navigate('/rain')}>
                    <RainScene />
                  </SceneErrorBoundary>
                </SceneTransition>
              </RequireName>
            }
          />
          <Route
            path="/globe"
            element={
              <RequireName>
                <SceneTransition>
                  <SceneErrorBoundary onReset={() => navigate('/globe')}>
                    <GlobeScene />
                  </SceneErrorBoundary>
                </SceneTransition>
              </RequireName>
            }
          />
          <Route
            path="/rose"
            element={
              <RequireName>
                <SceneTransition>
                  <SceneErrorBoundary onReset={() => navigate('/rose')}>
                    <RoseScene />
                  </SceneErrorBoundary>
                </SceneTransition>
              </RequireName>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>

      {/* Bottom Glassmorphic Dock (hidden on Entry Gate & Cinema Mode) */}
      {!isGate && <Dock />}

      {/* Secret Love Letter Modal */}
      <LoveLetterModal />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LoveProvider>
        <AppShell />
      </LoveProvider>
    </BrowserRouter>
  );
}
