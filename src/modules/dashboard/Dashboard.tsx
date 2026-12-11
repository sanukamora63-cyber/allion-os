import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bluetooth,
  CloudRain,
  Compass,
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
  Sliders,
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
import { CarHardware } from '../../core/native/carHardware';
import { getVaultAlertCount } from '../vault/MaintenanceVault';

const GpsIntelligencePanel = lazy(() =>
  import('../gps/GpsIntelligencePanel').then((m) => ({ default: m.GpsIntelligencePanel }))
);
const SystemStudioPanel = lazy(() =>
  import('../settings/SystemStudioPanel').then((m) => ({ default: m.SystemStudioPanel }))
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

function compassDir(deg: number) {
  const d = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return d[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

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
  const [gpsStatus, setGpsStatus] = useState({ sats: 0, heading: 0, alt: 0, fix: false });

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      const g = (window as any).__allionGps;
      if (g) {
        setGpsStatus({
          sats: g.satellitesUsed || 0,
          heading: g.heading || 0,
          alt: g.altitude || 0,
          fix: Boolean(g.hasFix),
        });
      }
    }, 500);
    setVaultAlerts(getVaultAlertCount());
    return () => clearInterval(timer);
  }, [activeModule]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      toggleEngineSound();
      CarHardware.mediaControl('play_pause');
      setIsPlaying((p) => !p);
      setGestureToast(engineSoundEnabled ? '2-Finger Tap: Sound Muted' : '2-Finger Tap: Sound Active');
      setTimeout(() => setGestureToast(null), 1600);
    }
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayStr = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  const dateStr = `${now.getMonth() + 1}/${now.getDate()}`;
  const isOverLimit = speed > speedLimit;
  const rpmPct = Math.min(100, Math.max(4, (rpm / 7000) * 100));
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName = SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'BMW i8';

  const modeAccentBorder =
    driveMode === 'SPORT'
      ? 'border-red-500/50'
      : driveMode === 'ECO'
      ? 'border-emerald-400/45'
      : 'border-cyan-400/25';

  const modeSpeedColor = isOverLimit
    ? 'text-red-400 animate-pulse'
    : driveMode === 'SPORT'
    ? 'text-rose-200'
    : driveMode === 'ECO'
    ? 'text-emerald-200'
    : 'text-white';

  // Exact 1-decimal split (e.g., 42.5 -> "42" big + ".5" crisp decimal)
  const [speedInt, speedDec] = speed.toFixed(1).split('.');

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    color: string;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, color: 'bg-sky-500', label: 'Cockpit' },
    { id: 'APPS', icon: LayoutGrid, color: 'bg-indigo-500', label: 'Car Apps' },
    { id: 'MAPS', icon: Navigation, color: 'bg-emerald-500', label: 'Maps' },
    { id: 'TELEMETRY', icon: Gauge, color: 'bg-cyan-500', label: 'GPS Intel' },
    { id: 'VAULT', icon: ShieldCheck, color: 'bg-teal-500', label: 'Service', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, color: 'bg-slate-600', label: 'Studio' },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none font-sans bg-[#05070b]"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* Background Living Car Stage */}
      <div className="absolute inset-0 z-0">
        <CarStage />
      </div>

      {/* Overspeed Edge Glow */}
      {isOverLimit && (
        <div
          className="absolute inset-0 z-10 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 75px rgba(239, 68, 68, 0.65)' }}
        />
      )}

      {/* Anti-Glare Night Filter */}
      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/35" />
      )}

      {gestureToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/90 border border-cyan-400/40 text-xs font-semibold text-white">
          {gestureToast}
        </div>
      )}

      {/* TOP-RIGHT SYSTEM & TELEMETRY STATUS STRIP */}
      <div className="absolute top-3.5 right-5 z-20 flex items-center gap-2.5 text-xs font-medium text-white/95">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider border ${
            driveMode === 'SPORT'
              ? 'bg-red-500/30 border-red-400/50 text-red-200'
              : driveMode === 'ECO'
              ? 'bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
              : 'bg-black/55 border-white/15 text-cyan-200'
          }`}
        >
          {driveMode}
        </span>

        <span className="px-2.5 py-0.5 rounded-full bg-black/55 border border-white/15 text-[10px] font-mono">
          {simulatorEnabled ? 'SIM' : gpsStatus.fix ? `GPS ${gpsStatus.sats} SAT` : 'GPS SYNC'}
        </span>

        <span className="px-2 py-0.5 rounded-full bg-black/55 border border-white/15 text-[10px] font-mono flex items-center">
          <Compass size={11} className="mr-1 text-cyan-300" />
          {compassDir(gpsStatus.heading)}
        </span>

        <button onClick={toggleRain} title="Rain" className="p-1.5 rounded-full bg-black/50 cursor-pointer">
          <CloudRain size={14} className={isRaining ? 'text-sky-300' : 'text-white/60'} />
        </button>
        <button onClick={toggleHeadlights} title="Headlights" className="p-1.5 rounded-full bg-black/50 cursor-pointer">
          <Lightbulb size={14} className={headlightsOn ? 'text-amber-300' : 'text-white/60'} />
        </button>
        <button onClick={toggleNight} title="Day/Night" className="p-1.5 rounded-full bg-black/50 cursor-pointer">
          {isNight ? <Moon size={14} className="text-cyan-200" /> : <Sun size={14} className="text-amber-300" />}
        </button>
        <Wifi size={14} className="text-white/80" />
        <span className="font-mono font-semibold">{timeStr}</span>
      </div>

      {/* TOP-LEFT PRECISION INSTRUMENT CLUSTER (EXACT 0.0 KM/H DECIMAL GPS) */}
      <div className="absolute top-5 left-6 z-20 w-[235px] text-white">
        <div className="text-4xl font-light tracking-tight leading-none font-mono">{timeStr}</div>
        <div className="flex items-center gap-2 text-xs font-medium tracking-widest opacity-85 mt-1">
          <span>{dayStr}</span>
          <span>•</span>
          <span>{dateStr}</span>
          <span>•</span>
          <span className="text-cyan-300">{gpsStatus.alt}m</span>
        </div>

        {/* Exact Decimal Speedometer */}
        <div className="mt-4 flex items-baseline">
          <span className={`text-6xl font-bold font-mono tracking-tighter leading-none ${modeSpeedColor}`}>
            {speedInt}
          </span>
          <span className={`text-3xl font-mono font-semibold leading-none opacity-85 ${modeSpeedColor}`}>
            .{speedDec}
          </span>
          <div className="flex flex-col text-[10px] font-bold opacity-90 leading-tight ml-2.5">
            <span
              className={`inline-block px-1.5 py-0.5 rounded text-center font-mono text-xs font-black mb-0.5 ${
                gear === 0
                  ? 'bg-white/20 text-white'
                  : driveMode === 'SPORT'
                  ? 'bg-red-500 text-white'
                  : 'bg-cyan-500 text-slate-950'
              }`}
            >
              {gearLabel}
            </span>
            <span className="tracking-wider">KM/H</span>
          </div>
        </div>

        {/* Drivetrain RPM / Boost / Trip Card */}
        <div className="mt-3 p-3 rounded-2xl bg-[#080d17]/88 border border-white/15 space-y-1.5">
          <div className="flex justify-between text-[10px] font-mono text-slate-300">
            <span>{Math.round(rpm)} RPM</span>
            <span>{turboBoost >= 0 ? `+${turboBoost.toFixed(1)}` : turboBoost.toFixed(1)} BAR</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                rpm > 5600
                  ? 'bg-red-500'
                  : driveMode === 'SPORT'
                  ? 'bg-gradient-to-r from-amber-400 to-red-500'
                  : driveMode === 'ECO'
                  ? 'bg-emerald-400'
                  : 'bg-cyan-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>THR {Math.round(throttle)}%</span>
            <span>TRIP {tripDistance.toFixed(2)} km</span>
          </div>
        </div>

        {/* Direct Native Car Hardware Quick Strip (FM Radio / BT Phone / Equalizer) */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          <button
            onClick={() => CarHardware.launchCarFunction('RADIO')}
            className="py-2 rounded-xl bg-[#080d17]/88 border border-white/15 text-[10px] font-bold text-sky-300 flex flex-col items-center active:scale-95 cursor-pointer"
          >
            <Radio size={13} className="mb-0.5" />
            <span>FM Radio</span>
          </button>
          <button
            onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
            className="py-2 rounded-xl bg-[#080d17]/88 border border-white/15 text-[10px] font-bold text-indigo-300 flex flex-col items-center active:scale-95 cursor-pointer"
          >
            <Bluetooth size={13} className="mb-0.5" />
            <span>BT Phone</span>
          </button>
          <button
            onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
            className="py-2 rounded-xl bg-[#080d17]/88 border border-white/15 text-[10px] font-bold text-amber-300 flex flex-col items-center active:scale-95 cursor-pointer"
          >
            <Sliders size={13} className="mb-0.5" />
            <span>DSP EQ</span>
          </button>
        </div>
      </div>

      {/* TOP-CENTER INTELLIGENT VOICE ("HEY ALLION") & QUICK DRIVE CONTROL */}
      <div
        className={`absolute top-5 left-1/2 -translate-x-1/2 z-20 w-[460px] max-w-[46vw] p-3.5 rounded-2xl bg-[#080d17]/90 border text-white ${modeAccentBorder}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={triggerManualListen}
              className={`flex items-center justify-center w-9 h-9 rounded-full shrink-0 cursor-pointer ${
                voiceState === 'LISTENING'
                  ? 'bg-cyan-500 text-slate-950 animate-pulse'
                  : voiceState === 'SPEAKING'
                  ? 'bg-emerald-500 text-slate-950'
                  : voiceState === 'STANDBY'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                  : 'bg-white/10 text-slate-200'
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
              <div className="text-[11px] font-bold tracking-wider uppercase text-cyan-400">
                {voiceState === 'LISTENING'
                  ? 'Listening Now...'
                  : voiceState === 'SPEAKING'
                  ? 'Allion Speaking'
                  : voiceState === 'STANDBY'
                  ? 'Active • Say "Hey Allion"'
                  : 'Allion Voice AI'}
              </div>
              <div className="text-xs text-slate-200 truncate mt-0.5">
                {heardLive ? `"${heardLive}"` : reply}
              </div>
            </div>
          </div>

          <button
            onClick={toggleWakeWord}
            className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-bold tracking-wide cursor-pointer border ${
              wakeWordEnabled
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                : 'bg-white/5 border-white/15 text-slate-300'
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
              className={`py-1.5 px-2 rounded-xl font-bold cursor-pointer border ${
                driveMode === mode
                  ? mode === 'SPORT'
                    ? 'bg-red-500/35 border-red-400/70 text-red-100'
                    : mode === 'ECO'
                    ? 'bg-emerald-500/35 border-emerald-400/70 text-emerald-100'
                    : 'bg-cyan-500/30 border-cyan-400/60 text-cyan-100'
                  : 'bg-white/[0.06] border-transparent text-slate-300'
              }`}
            >
              {mode}
            </button>
          ))}

          <button
            onClick={toggleRain}
            className={`py-1.5 px-2 rounded-xl font-semibold cursor-pointer ${
              isRaining ? 'bg-sky-500/30 text-sky-200 border border-sky-400/50' : 'bg-white/[0.06] text-slate-200'
            }`}
          >
            {isRaining ? 'Rain: ON' : 'Rain Mode'}
          </button>

          <button
            onClick={cycleEngineSoundProfile}
            className={`py-1.5 px-2 rounded-xl font-semibold cursor-pointer truncate ${
              engineSoundEnabled ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50' : 'bg-white/[0.06] text-slate-300'
            }`}
          >
            {engineSoundEnabled ? currentSoundName : 'Sound: OFF'}
          </button>

          <button
            onClick={() => setActiveModule('SETTINGS')}
            className="py-1.5 px-2 rounded-xl bg-white/[0.06] text-amber-200 font-semibold cursor-pointer"
          >
            System Studio
          </button>
        </div>
      </div>

      {/* RIGHT FLOATING MODULE PANEL */}
      {activeModule !== 'HOME' && (
        <aside className="absolute right-5 top-1/2 -translate-y-1/2 z-30">
          <Suspense fallback={<div className="px-5 py-3 rounded-2xl bg-black/85 text-white text-xs">Loading...</div>}>
            {activeModule === 'TELEMETRY' && <GpsIntelligencePanel />}
            {activeModule === 'SETTINGS' && <SystemStudioPanel />}
            {activeModule === 'VAULT' && <MaintenanceVault />}
            {activeModule === 'APPS' && <AppDrawerPanel />}
            {activeModule === 'MAPS' && <NavHubPanel />}
          </Suspense>
        </aside>
      )}

      {cabinMode !== 'NONE' && (
        <Suspense fallback={null}>
          <CabinOverlay />
        </Suspense>
      )}

      {/* LUXURY BOTTOM DOCK WITH REAL ANDROID MEDIA CONTROLS */}
      <footer className="absolute bottom-0 left-0 right-0 z-20 h-14 px-5 bg-[#050810]/92 border-t border-white/10 flex items-center justify-between text-white">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-bold tracking-[0.25em] text-cyan-300">ALLION 240</span>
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
                className={`relative px-3 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                  active ? `${color} text-slate-950 font-bold` : 'bg-white/10 text-white/85'
                }`}
              >
                <Icon size={16} />
                <span className="ml-1.5 text-[11px] font-semibold hidden md:inline">{label}</span>
                {badge && badge > 0 ? (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          <div className="flex items-center gap-2.5 ml-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs">
            <button onClick={() => CarHardware.mediaControl('prev')} className="hover:text-cyan-300 cursor-pointer">
              <SkipBack size={14} />
            </button>
            <button
              onClick={() => {
                setIsPlaying((p) => !p);
                CarHardware.mediaControl('play_pause');
              }}
              className="hover:text-cyan-300 cursor-pointer"
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button onClick={() => CarHardware.mediaControl('next')} className="hover:text-cyan-300 cursor-pointer">
              <SkipForward size={14} />
            </button>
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
                className="w-24 accent-cyan-400 cursor-pointer"
              />
              <button
                onClick={() => setSpeed(0)}
                className="px-2.5 py-1 rounded-lg bg-red-500/30 text-red-200 text-[11px] font-bold cursor-pointer"
              >
                BRAKE
              </button>
            </>
          ) : (
            <span className="text-xs text-emerald-400 font-mono font-bold">LIVE GPS</span>
          )}
        </div>
      </footer>
    </div>
  );
};