import { CarHardware } from '../../core/native/carHardware';
import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  CloudRain,
  Gauge,
  Home,
  LayoutGrid,
  Lightbulb,
  Mic,
  MicOff,
  Moon,
  Navigation,
  Pause,
  Play,
  Radio,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
  Wifi,
} from 'lucide-react';
import { CarStage } from '../../engine/CarStage';
import {
  SOUND_PROFILES,
  useCarStore,
  type ActiveModule,
  type DriveMode,
} from '../../core/store/useCarStore';
import { useGpsSpeed } from '../../core/sensors/useGpsSpeed';
import { useEngineSound } from '../../core/audio/useEngineSound';
import { useVoiceAssistant } from '../../core/voice/useVoiceAssistant';
import { getVaultAlertCount } from '../vault/MaintenanceVault';

const TelemetryPanel = lazy(() =>
  import('../telemetry/TelemetryPanel').then((m) => ({ default: m.TelemetryPanel }))
);
const ControlPanel = lazy(() =>
  import('../settings/ControlPanel').then((m) => ({ default: m.ControlPanel }))
);
const MaintenanceVault = lazy(() =>
  import('../vault/MaintenanceVault').then((m) => ({ default: m.MaintenanceVault }))
);
const AppDrawerPanel = lazy(() =>
  import('../apps/AppsAndNavPanel').then((m) => ({ default: m.AppDrawerPanel }))
);
const NavHubPanel = lazy(() =>
  import('../apps/AppsAndNavPanel').then((m) => ({ default: m.NavHubPanel }))
);
const CabinOverlay = lazy(() =>
  import('../cabin/CabinOverlay').then((m) => ({ default: m.CabinOverlay }))
);

export const Dashboard: React.FC = () => {
  useGpsSpeed();
  useEngineSound();

  const {
    speed,
    targetSpeed,
    rpm,
    gear,
    throttle,
    turboBoost,
    speedLimit,
    isNight,
    isRaining,
    headlightsOn,
    antiGlareDimmer,
    brightness,
    driveMode,
    activeModule,
    cabinMode,
    simulatorEnabled,
    tripDistance,
    engineSoundEnabled,
    engineSoundProfile,
    setSpeed,
    toggleNight,
    toggleRain,
    toggleHeadlights,
    toggleEngineSound,
    cycleEngineSoundProfile,
    setActiveModule,
  } = useCarStore();

  const {
    voiceState,
    wakeWordEnabled,
    heardLive,
    reply,
    toggleWakeWord,
    triggerManualListen,
    executeCommand,
  } = useVoiceAssistant();

  const [now, setNow] = useState(new Date());
  const [isPlaying, setIsPlaying] = useState(true);
  const [gestureToast, setGestureToast] = useState<string | null>(null);
  const [vaultAlerts, setVaultAlerts] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    setVaultAlerts(getVaultAlertCount());
    return () => clearInterval(timer);
  }, [activeModule]);

  // Two-finger tap gesture on car touchscreen -> Quick Audio Mute / Unmute
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      toggleEngineSound();
      setIsPlaying((p) => !p);
      setGestureToast(engineSoundEnabled ? '2-Finger Tap: Audio Muted' : '2-Finger Tap: Audio Active');
      setTimeout(() => setGestureToast(null), 1800);
    }
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayStr = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  const dateStr = `${now.getMonth() + 1}/${now.getDate()}`;
  const isOverLimit = speed > speedLimit;
  const rpmPct = Math.min(100, Math.max(4, (rpm / 7000) * 100));
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName =
    SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'AMG V8';

  const modeAccentBorder =
    driveMode === 'SPORT'
      ? 'border-red-500/45 shadow-[0_18px_45px_rgba(239,68,68,0.22)]'
      : driveMode === 'ECO'
      ? 'border-emerald-400/40 shadow-[0_18px_45px_rgba(16,185,129,0.18)]'
      : 'border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.45)]';

  const modeSpeedColor = isOverLimit
    ? 'text-red-400 animate-pulse'
    : driveMode === 'SPORT'
    ? 'text-rose-200 drop-shadow-[0_0_16px_rgba(239,68,68,0.75)]'
    : driveMode === 'ECO'
    ? 'text-emerald-200 drop-shadow-[0_0_14px_rgba(16,185,129,0.6)]'
    : 'text-white';

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    color: string;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, color: 'bg-sky-500', label: 'Home' },
    { id: 'APPS', icon: LayoutGrid, color: 'bg-indigo-500', label: 'Car Apps' },
    { id: 'MAPS', icon: Navigation, color: 'bg-emerald-500', label: 'Navigation' },
    { id: 'TELEMETRY', icon: Gauge, color: 'bg-amber-500', label: 'Telemetry' },
    { id: 'VAULT', icon: ShieldCheck, color: 'bg-teal-500', label: 'Service & Docs', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, color: 'bg-slate-600', label: 'Control & Sound' },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-screen h-screen overflow-hidden select-none font-sans"
      style={{ filter: `brightness(${brightness})` }}
    >
      <div className="absolute inset-0 z-0">
        <CarStage />
      </div>

      {isOverLimit && (
        <div
          className="absolute inset-0 z-10 pointer-events-none animate-pulse"
          style={{ boxShadow: 'inset 0 0 85px rgba(239, 68, 68, 0.6)' }}
        />
      )}

      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-amber-950/35 mix-blend-multiply" />
      )}

      {gestureToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/80 border border-white/20 text-xs font-semibold text-white backdrop-blur-xl">
          {gestureToast}
        </div>
      )}

      {/* TOP-RIGHT STATUS STRIP */}
      <div className="absolute top-3.5 right-5 z-20 flex items-center gap-3 text-xs font-medium text-white/90 drop-shadow">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${
            driveMode === 'SPORT'
              ? 'bg-red-500/35 text-red-200'
              : driveMode === 'ECO'
              ? 'bg-emerald-500/35 text-emerald-200'
              : 'bg-black/30 text-white'
          } backdrop-blur-md`}
        >
          {driveMode}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-black/30 backdrop-blur-md">
          {simulatorEnabled ? 'SIM' : 'GPS'}
        </span>
        <button onClick={toggleRain} title="Toggle Rain Mode" className="cursor-pointer hover:opacity-80">
          <CloudRain size={15} className={isRaining ? 'text-sky-300' : 'text-white/55'} />
        </button>
        <Wifi size={14} />
        <button onClick={toggleHeadlights} className="cursor-pointer hover:opacity-80">
          <Lightbulb size={15} className={headlightsOn ? 'text-amber-300' : 'text-white/50'} />
        </button>
        <button onClick={toggleNight} className="cursor-pointer hover:opacity-80">
          {isNight ? <Moon size={15} /> : <Sun size={15} className="text-amber-200" />}
        </button>
        <span className="font-mono font-semibold">{timeStr}</span>
      </div>

      {/* TOP-LEFT CLOCK + LIVE DRIVETRAIN CLUSTER */}
      <div className="absolute top-6 left-7 z-20 w-[210px] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
        <div className="text-5xl font-light tracking-tight leading-none font-mono">{timeStr}</div>
        <div className="flex items-center gap-2 text-base font-normal tracking-wide opacity-90 mt-1">
          <span>{dayStr}</span>
          <span className="opacity-60">â€¢</span>
          <span className="font-light">{dateStr}</span>
        </div>

        <div className="mt-4 flex items-baseline gap-2.5">
          <span
            className={`text-6xl font-bold font-mono tracking-tighter leading-none transition-colors duration-300 ${modeSpeedColor}`}
          >
            {Math.round(speed)}
          </span>
          <div className="flex flex-col text-[11px] font-semibold opacity-90 leading-tight">
            <span
              className={`inline-block px-1.5 py-0.5 rounded text-center font-mono text-xs font-black mb-0.5 ${
                gear === 0
                  ? 'bg-white/20 text-white'
                  : driveMode === 'SPORT'
                  ? 'bg-red-500/80 text-white'
                  : 'bg-sky-500/80 text-white'
              }`}
            >
              {gearLabel}
            </span>
            <span>KM/H</span>
          </div>
        </div>

        <div className="mt-3 p-2.5 rounded-2xl bg-black/45 border border-white/15 backdrop-blur-xl space-y-1.5">
          <div className="flex justify-between text-[10px] font-mono text-slate-300">
            <span>{Math.round(rpm)} RPM</span>
            <span>{turboBoost >= 0 ? `+${turboBoost.toFixed(1)}` : turboBoost.toFixed(1)} BAR</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                rpm > 5600
                  ? 'bg-red-500 shadow-[0_0_10px_#ef4444]'
                  : driveMode === 'SPORT'
                  ? 'bg-gradient-to-r from-amber-400 to-red-500'
                  : driveMode === 'ECO'
                  ? 'bg-emerald-400'
                  : 'bg-sky-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>THR {Math.round(throttle)}%</span>
            <span>TRIP {tripDistance.toFixed(1)} km</span>
          </div>
        </div>
      </div>

      {/* TOP-CENTER FLOATING VOICE & QUICK CONTROLS CARD */}
      <div
        className={`absolute top-6 left-1/2 -translate-x-1/2 z-20 w-[445px] max-w-[49vw] p-3.5 rounded-2xl bg-[#111419]/84 border backdrop-blur-2xl text-white transition-all duration-500 ${modeAccentBorder}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={triggerManualListen}
              className={`flex items-center justify-center w-9 h-9 rounded-full shrink-0 transition-all cursor-pointer ${
                voiceState === 'LISTENING'
                  ? 'bg-sky-500 text-white shadow-[0_0_20px_rgba(56,189,248,0.85)] animate-pulse'
                  : voiceState === 'SPEAKING'
                  ? 'bg-emerald-500 text-white'
                  : voiceState === 'STANDBY'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'bg-white/10 hover:bg-sky-500/30 text-slate-300'
              }`}
              title="Tap to Speak"
            >
              {voiceState === 'SPEAKING' ? (
                <Volume2 size={17} />
              ) : voiceState === 'LISTENING' || voiceState === 'STANDBY' ? (
                <Mic size={17} />
              ) : (
                <MicOff size={16} />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-wider uppercase text-sky-400">
                  {voiceState === 'LISTENING'
                    ? 'Listening...'
                    : voiceState === 'SPEAKING'
                    ? 'Allion Speaking'
                    : voiceState === 'STANDBY'
                    ? 'Say "Hey Allion" / "Hey Ali"'
                    : 'Voice Standby'}
                </span>
                {voiceState === 'LISTENING' && (
                  <div className="flex items-end gap-0.5 h-3">
                    {[1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className="w-0.5 bg-sky-400 rounded-full animate-bounce"
                        style={{ height: `${40 + bar * 15}%`, animationDelay: `${bar * 80}ms` }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="text-xs text-slate-200 truncate mt-0.5">
                {heardLive ? `Heard: "${heardLive}"` : reply}
              </div>
            </div>
          </div>

          <button
            onClick={toggleWakeWord}
            className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold tracking-wide cursor-pointer transition-all border ${
              wakeWordEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Radio size={12} className={wakeWordEnabled ? 'animate-pulse' : ''} />
            <span>HEY ALLION</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[11px]">
          {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => executeCommand(`${mode} mode`)}
              className={`py-1.5 px-2 rounded-xl font-semibold transition-all cursor-pointer border ${
                driveMode === mode
                  ? mode === 'SPORT'
                    ? 'bg-red-500/30 border-red-400/60 text-red-200'
                    : mode === 'ECO'
                    ? 'bg-emerald-500/30 border-emerald-400/60 text-emerald-200'
                    : 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                  : 'bg-white/[0.06] border-transparent text-slate-300 hover:bg-white/10'
              }`}
            >
              {mode}
            </button>
          ))}

          <button
            onClick={toggleRain}
            className={`py-1.5 px-2 rounded-xl font-medium cursor-pointer transition-all ${
              isRaining
                ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                : 'bg-white/[0.06] hover:bg-white/12 text-slate-200'
            }`}
          >
            {isRaining ? 'Rain: ON' : 'Rain Mode'}
          </button>

          <button
            onClick={cycleEngineSoundProfile}
            className={`py-1.5 px-2 rounded-xl font-medium cursor-pointer transition-all truncate ${
              engineSoundEnabled
                ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/12'
            }`}
          >
            {engineSoundEnabled ? currentSoundName : 'Sound: OFF'}
          </button>

          <button
            onClick={() => setActiveModule('SETTINGS')}
            className="py-1.5 px-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-amber-200 font-medium cursor-pointer"
          >
            Studio & Cabin
          </button>
        </div>
      </div>

      {/* RIGHT FLOATING LAZY-LOADED MODULES */}
      {activeModule !== 'HOME' && (
        <aside className="absolute right-5 top-1/2 -translate-y-1/2 z-30">
          <Suspense
            fallback={
              <div className="px-5 py-3 rounded-2xl bg-black/75 text-white text-xs">Loading...</div>
            }
          >
            {activeModule === 'TELEMETRY' && <TelemetryPanel />}
            {activeModule === 'SETTINGS' && <ControlPanel />}
            {activeModule === 'VAULT' && <MaintenanceVault />}
            {activeModule === 'APPS' && <AppDrawerPanel />}
            {activeModule === 'MAPS' && <NavHubPanel />}
          </Suspense>
        </aside>
      )}

      {/* CABIN MODES FULL-SCREEN OVERLAY (Relax / Night Standby / Valet PIN) */}
      {cabinMode !== 'NONE' && (
        <Suspense fallback={null}>
          <CabinOverlay />
        </Suspense>
      )}

      {/* ULTRA-SLIM BOTTOM DOCK */}
      <footer className="absolute bottom-0 left-0 right-0 z-20 h-14 px-5 bg-gradient-to-t from-black/80 via-black/55 to-transparent backdrop-blur-md flex items-center justify-between text-white">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-bold tracking-widest text-white/90">ALLION 240</span>
          <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono text-[11px] text-slate-200">
            LIMIT {speedLimit}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {dockItems.map(({ id, icon: Icon, color, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                title={label}
                className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
                  active
                    ? `${color} text-white shadow-lg ring-2 ring-white/50`
                    : 'bg-white/12 text-white/85 hover:bg-white/20'
                }`}
              >
                <Icon size={17} />
                {badge && badge > 0 ? (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          <button
            onClick={triggerManualListen}
            title="Voice Command"
            className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
              voiceState === 'LISTENING'
                ? 'bg-sky-500 text-white animate-pulse'
                : 'bg-sky-500/25 text-sky-300 hover:bg-sky-500/40'
            }`}
          >
            <Mic size={17} />
          </button>

          <div className="hidden lg:flex items-center gap-2.5 ml-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="max-w-[100px] truncate text-white/90 font-medium">Allion Mix</span>
            <button onClick={() => CarHardware.mediaControl("prev")} className="hover:text-sky-300 cursor-pointer"><SkipBack size={13} /></button>
            <button onClick={() => { setIsPlaying((p) => !p); CarHardware.mediaControl("play_pause"); }} className="hover:text-sky-300 cursor-pointer">
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button onClick={() => CarHardware.mediaControl("next")} className="hover:text-sky-300 cursor-pointer"><SkipForward size={13} /></button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {simulatorEnabled ? (
            <>
              <input
                type="range"
                min={0}
                max={160}
                value={targetSpeed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-24 accent-sky-400 cursor-pointer"
              />
              <button
                onClick={() => setSpeed(0)}
                className="px-2.5 py-1 rounded-lg bg-red-500/25 hover:bg-red-500/40 text-red-300 text-[11px] font-bold cursor-pointer"
              >
                BRAKE
              </button>
            </>
          ) : (
            <span className="text-xs text-emerald-400 font-semibold">LIVE GPS</span>
          )}
        </div>
      </footer>
    </div>
  );
};
