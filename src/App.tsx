import { useCallback, useState } from 'react';
import { BootScreen } from './modules/boot/BootScreen';
import { Dashboard } from './modules/dashboard/Dashboard';
import { useOtaUpdater } from './core/ota/useOtaUpdater';

export function App() {
  useOtaUpdater();

  const [revealing, setRevealing] = useState(false);
  const [booted, setBooted] = useState(false);

  const handleRevealStart = useCallback(() => setRevealing(true), []);
  const handleComplete = useCallback(() => setBooted(true), []);

  return (
    <div className="w-screen h-screen bg-[#05070b] overflow-hidden">
      <div
        className={`w-full h-full transition-all duration-1000 ease-out ${
          revealing || booted ? 'opacity-100 scale-100' : 'opacity-40 scale-95'
        }`}
      >
        <Dashboard />
      </div>

      {!booted && (
        <BootScreen onRevealStart={handleRevealStart} onComplete={handleComplete} />
      )}
    </div>
  );
}

export default App;