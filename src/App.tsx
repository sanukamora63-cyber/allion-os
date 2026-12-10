import { useCallback, useState } from 'react';
import { BootScreen } from './modules/boot/BootScreen';
import { Dashboard } from './modules/dashboard/Dashboard';
import { useOtaUpdater } from './core/ota/useOtaUpdater';

export function App() {
  const {
    otaState,
    currentVersion,
    latestVersion,
    errorDetail,
    dismissed,
    checkForUpdate,
    installUpdateNow,
    dismissUpdate,
  } = useOtaUpdater();

  const [revealing, setRevealing] = useState(false);
  const [booted, setBooted] = useState(false);

  const handleRevealStart = useCallback(() => setRevealing(true), []);
  const handleComplete = useCallback(() => setBooted(true), []);

  const showUpdateBanner =
    !dismissed && (otaState === 'AVAILABLE' || otaState === 'DOWNLOADING' || otaState === 'ERROR');

  return (
    <div className="relative w-screen h-screen bg-[#05070b] text-white overflow-hidden select-none">
      <div
        className={`w-full h-full transition-opacity duration-500 ${
          revealing || booted ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <Dashboard />
      </div>

      {!booted && (
        <BootScreen onRevealStart={handleRevealStart} onComplete={handleComplete} />
      )}

      {showUpdateBanner && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-xl rounded-2xl border border-cyan-400/60 bg-[#0b1220] px-5 py-3 shadow-2xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-cyan-400 animate-ping" />
            <div>
              <p className="text-sm font-bold tracking-wide text-white">
                {otaState === 'DOWNLOADING'
                  ? `Updating Allion OS to v${latestVersion}...`
                  : otaState === 'ERROR'
                  ? `Update Error (Current: v${currentVersion})`
                  : `Allion OS v${latestVersion} Update Available`}
              </p>
              <p className="text-xs text-slate-300">
                {otaState === 'DOWNLOADING'
                  ? 'Downloading & applying new system build, please wait...'
                  : otaState === 'ERROR'
                  ? errorDetail || 'Unknown OTA error'
                  : `Current v${currentVersion} → Tap Update Now to install.`}
              </p>
            </div>
          </div>

          {otaState !== 'DOWNLOADING' && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={dismissUpdate}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 active:scale-95"
              >
                Later
              </button>
              <button
                onClick={latestVersion ? installUpdateNow : () => checkForUpdate(false)}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-xs font-bold text-slate-950 active:scale-95"
              >
                {otaState === 'ERROR' ? 'Retry' : 'Update Now'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
