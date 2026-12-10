import { useCallback, useState } from 'react';
import { BootScreen } from './modules/boot/BootScreen';
import { Dashboard } from './modules/dashboard/Dashboard';
import { AllionProSuite } from './modules/pro/AllionProSuite';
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
    openDirectApk,
    dismissUpdate,
  } = useOtaUpdater();

  const [revealing, setRevealing] = useState(false);
  const [booted, setBooted] = useState(false);

  const handleRevealStart = useCallback(() => setRevealing(true), []);
  const handleComplete = useCallback(() => setBooted(true), []);

  const showUpdateBanner =
    !dismissed &&
    (otaState === 'AVAILABLE' ||
      otaState === 'DOWNLOADING' ||
      otaState === 'READY_NEXT_BOOT' ||
      otaState === 'ERROR');

  return (
    <div className="relative w-screen h-screen bg-[#05070b] text-white overflow-hidden select-none">
      <div
        className={`w-full h-full transition-opacity duration-500 ${
          revealing || booted ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <Dashboard />
      </div>

      {booted && <AllionProSuite />}

      {booted && (
        <div className="fixed bottom-2 right-3 z-40 px-2.5 py-0.5 rounded-full bg-black/70 border border-white/10 text-[10px] font-mono text-slate-400 pointer-events-none">
          ALLION OS ULTIMATE • v{currentVersion}
        </div>
      )}

      {!booted && (
        <BootScreen onRevealStart={handleRevealStart} onComplete={handleComplete} />
      )}

      {showUpdateBanner && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-xl rounded-2xl border border-cyan-400/60 bg-[#0b1220] px-5 py-3 shadow-2xl flex items-center justify-between">
          <div className="flex items-center">
            <span className="h-3 w-3 rounded-full bg-cyan-400 animate-ping mr-3" />
            <div>
              <p className="text-sm font-bold tracking-wide text-white">
                {otaState === 'DOWNLOADING'
                  ? `Downloading Allion OS v${latestVersion}...`
                  : otaState === 'READY_NEXT_BOOT'
                  ? `Installed v${latestVersion} — Restarting...`
                  : otaState === 'ERROR'
                  ? `Update Error (v${currentVersion})`
                  : `Allion OS v${latestVersion} Ready`}
              </p>
              <p className="text-xs text-slate-300">
                {otaState === 'DOWNLOADING'
                  ? 'Please wait a few seconds...'
                  : otaState === 'READY_NEXT_BOOT'
                  ? 'Applying new system build now.'
                  : otaState === 'ERROR'
                  ? errorDetail || 'Tap APK button to install directly'
                  : `Installed: v${currentVersion} → Tap Update Now`}
              </p>
            </div>
          </div>

          {otaState !== 'DOWNLOADING' && otaState !== 'READY_NEXT_BOOT' && (
            <div className="flex items-center shrink-0 ml-3">
              <button
                onClick={dismissUpdate}
                className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 mr-2"
              >
                Later
              </button>
              {otaState === 'ERROR' && (
                <button
                  onClick={openDirectApk}
                  className="px-3 py-2 rounded-xl bg-amber-500 text-xs font-bold text-slate-950 mr-2"
                >
                  APK
                </button>
              )}
              <button
                onClick={latestVersion ? installUpdateNow : () => checkForUpdate(false)}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-xs font-bold text-slate-950"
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
