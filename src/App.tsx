import { useCallback, useEffect, useState } from 'react';
import { BootScreen } from './modules/boot/BootScreen';
import { Dashboard } from './modules/dashboard/Dashboard';
import { AllionProSuite } from './modules/pro/AllionProSuite';

export function App() {
  const [revealing, setRevealing] = useState(false);
  const [booted, setBooted] = useState(false);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleRevealStart = useCallback(() => setRevealing(true), []);
  const handleComplete = useCallback(() => setBooted(true), []);

  // Auto-Fit Scaler: Keeps exact 1280x720 desktop proportions edge-to-edge on smaller 1024x550 car screens
  const scale = Math.min(1, viewport.w / 1280, viewport.h / 720);
  const logicalW = viewport.w / scale;
  const logicalH = viewport.h / scale;

  return (
    <div className="relative w-screen h-screen bg-[#05070b] text-white overflow-hidden select-none">
      <div
        style={{
          width: `${logicalW}px`,
          height: `${logicalH}px`,
          transform: scale < 0.999 ? `scale(${scale})` : 'none',
          transformOrigin: 'top left',
        }}
        className="relative overflow-hidden"
      >
        <div
          className={`w-full h-full transition-opacity duration-500 ${
            revealing || booted ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Dashboard />
        </div>

        {booted && <AllionProSuite />}

        {!booted && (
          <BootScreen onRevealStart={handleRevealStart} onComplete={handleComplete} />
        )}
      </div>
    </div>
  );
}

export default App;
