import React from 'react';
import {
  CloudDownload,
  CloudRain,
  EyeOff,
  Flame,
  Lock,
  Moon,
  Satellite,
  ShieldAlert,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SOUND_PROFILES, useCarStore } from '../../core/store/useCarStore';
import { useOtaUpdater } from '../../core/ota/useOtaUpdater';

export const ControlPanel: React.FC = () => {
  const {
    speedLimit,
    antiGlareDimmer,
    brightness,
    isRaining,
    simulatorEnabled,
    engineSoundEnabled,
    engineSoundProfile,
    engineSoundVolume,
    revvingInPark,
    setSpeedLimit,
    toggleAntiGlare,
    setBrightness,
    toggleRain,
    toggleSimulator,
    setCabinMode,
    toggleEngineSound,
    setEngineSoundEnabled,
    setEngineSoundProfile,
    setEngineSoundVolume,
    setRevvingInPark,
    setActiveModule,
  } = useCarStore();

  const { otaState, currentVersion, latestVersion, checkForUpdate, applyNow } = useOtaUpdater();

  return (
    <div className="w-[385px] max-h-[80vh] overflow-y-auto p-5 rounded-3xl bg-[#111419]/92 border border-white/15 backdrop-blur-2xl shadow-2xl text-slate-100 space-y-3.5">
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm tracking-wide">CONTROL & SOUND STUDIO</span>
        <button
          onClick={() => setActiveModule('HOME')}
          className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      {/* CABIN MODES */}
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        <button
          onClick={() => setCabinMode('RELAX')}
          className="p-2.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 flex flex-col items-center gap-1 font-semibold text-sky-200 cursor-pointer"
        >
          <Sparkles size={16} />
          <span>Relax Mode</span>
        </button>
        <button
          onClick={() => setCabinMode('NIGHT_STANDBY')}
          className="p-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/15 border border-white/10 flex flex-col items-center gap-1 font-semibold text-slate-200 cursor-pointer"
        >
          <Moon size={16} />
          <span>Standby</span>
        </button>
        <button
          onClick={() => setCabinMode('VALET')}
          className="p-2.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 flex flex-col items-center gap-1 font-semibold text-amber-200 cursor-pointer"
        >
          <Lock size={16} />
          <span>Valet Lock</span>
        </button>
      </div>

      {/* PRO ACTIVE SOUND STUDIO */}
      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-white">
            {engineSoundEnabled ? (
              <Volume2 size={15} className="text-sky-400" />
            ) : (
              <VolumeX size={15} className="text-slate-400" />
            )}
            Active Sound Design (8 Cars)
          </span>
          <button
            onClick={toggleEngineSound}
            className={`px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
              engineSoundEnabled
                ? 'bg-sky-500 text-white shadow-[0_0_12px_rgba(56,189,248,0.65)]'
                : 'bg-white/10 text-slate-400'
            }`}
          >
            {engineSoundEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-left">
          {SOUND_PROFILES.map((item) => {
            const active = engineSoundProfile === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setEngineSoundProfile(item.id);
                  if (!engineSoundEnabled) setEngineSoundEnabled(true);
                }}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 border-sky-400/60 text-white'
                    : 'bg-black/35 border-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="text-[11px] font-bold leading-tight">{item.name}</div>
                <div className="text-[9px] text-slate-400 mt-0.5">{item.tag}</div>
              </button>
            );
          })}
        </div>

        <button
          onMouseDown={() => {
            if (!engineSoundEnabled) setEngineSoundEnabled(true);
            setRevvingInPark(true);
          }}
          onMouseUp={() => setRevvingInPark(false)}
          onMouseLeave={() => setRevvingInPark(false)}
          onTouchStart={() => {
            if (!engineSoundEnabled) setEngineSoundEnabled(true);
            setRevvingInPark(true);
          }}
          onTouchEnd={() => setRevvingInPark(false)}
          className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all border ${
            revvingInPark
              ? 'bg-red-500/35 border-red-400 text-red-100'
              : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
          }`}
        >
          <Flame
            size={15}
            className={revvingInPark ? 'text-amber-300 animate-pulse' : 'text-amber-400'}
          />
          <span>{revvingInPark ? 'REVVING ENGINE...' : 'HOLD TO REV ENGINE (TEST)'}</span>
        </button>

        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>Cabin Exhaust Mix</span>
            <span className="font-mono text-sky-300">{Math.round(engineSoundVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={engineSoundVolume}
            onChange={(e) => setEngineSoundVolume(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
      </div>

      {/* DISPLAY BRIGHTNESS & SPEED LIMIT */}
      <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Sun size={14} className="text-amber-300" /> Display Brightness
            </span>
            <span className="font-mono text-amber-200">{Math.round(brightness * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.35}
            max={1}
            step={0.05}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            className="w-full accent-amber-300 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <ShieldAlert size={14} className="text-red-400" /> Speed Limit Warning
            </span>
            <span className="font-mono font-bold text-red-400">{speedLimit} km/h</span>
          </div>
          <input
            type="range"
            min={40}
            max={140}
            step={5}
            value={speedLimit}
            onChange={(e) => setSpeedLimit(Number(e.target.value))}
            className="w-full accent-red-400 cursor-pointer"
          />
        </div>
      </div>

      {/* QUICK SYSTEM TOGGLES */}
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        <button
          onClick={toggleRain}
          className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer ${
            isRaining
              ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <CloudRain size={15} />
          <span>Rain FX</span>
        </button>

        <button
          onClick={toggleSimulator}
          className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer ${
            !simulatorEnabled
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <Satellite size={15} />
          <span>{simulatorEnabled ? 'Sim Mode' : 'Live GPS'}</span>
        </button>

        <button
          onClick={toggleAntiGlare}
          className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer ${
            antiGlareDimmer
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <EyeOff size={15} />
          <span>Anti-Glare</span>
        </button>
      </div>

      {/* SILENT OTA SOFTWARE UPDATE */}
      <button
        onClick={() => (otaState === 'READY_NEXT_BOOT' ? applyNow() : checkForUpdate(false))}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-xs font-semibold text-sky-300 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <CloudDownload size={15} /> OTA Update (v{currentVersion})
        </span>
        <span>
          {otaState === 'CHECKING'
            ? 'Checking...'
            : otaState === 'DOWNLOADING'
            ? `Downloading v${latestVersion}...`
            : otaState === 'READY_NEXT_BOOT'
            ? 'Tap to Apply Now'
            : otaState === 'UP_TO_DATE'
            ? 'Up to Date'
            : otaState === 'ERROR'
            ? 'Retry'
            : 'Check'}
        </span>
      </button>
    </div>
  );
};