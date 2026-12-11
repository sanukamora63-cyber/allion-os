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
  Music,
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
  Zap,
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
  const [volumePct, setVolumePct] = useState(70);
  const [gestureToast, setGestureToast] = useState<string | null>(null);
  const [vaultAlerts, setVaultAlerts] = useState(0);
  const [gpsStatus, setGpsStatus] = useState({ sats: 0, heading: 0, alt: 0, fix: false });

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => setVolumePct(s.volumePct));
  }, []);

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
      setGestureToast(engineSoundEnabled ? '2-Finger Tap: Audio Muted' : '2-Finger Tap: Audio Active');
      setTimeout(() => setGestureToast(null), 1600);
    }
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayDateStr = `${now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()} • ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}`;
  const isOverLimit = speed > speedLimit;
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName = SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'BMW i8';
  const [speedInt, speedDec] = speed.toFixed(1).split('.');

  // Circular SVG Gauge Arc math (270 degree sweep)
  const gaugeRadius = 92;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const arcMax = gaugeCircumference * 0.75; // 270°
  const rpmRatio = Math.max(0.03, Math.min(1, rpm / 7000));
  const arcDashOffset = arcMax * (1 - rpmRatio);

  const accentHex =
    isOverLimit
      ? '#ef4444'
      : driveMode === 'SPORT'
      ? '#f43f5e'
      : driveMode === 'ECO'
      ? '#10b981'
      : '#38bdf8';

  const accentBorder =
    driveMode === 'SPORT'
      ? 'border-rose-500/45'
      : driveMode === 'ECO'
      ? 'border-emerald-400/40'
      : 'border-cyan-400/30';

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, label: 'Cockpit' },
    { id: 'APPS', icon: LayoutGrid, label: 'Car Apps' },
    { id: 'MAPS', icon: Navigation, label: 'Navigation' },
    { id: 'TELEMETRY', icon: Gauge, label: 'GPS Intel' },
    { id: 'VAULT', icon: ShieldCheck, label: 'Service Vault', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, label: 'System Studio' },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none font-sans bg-[#04070d] flex flex-col"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* 1. SLEEK TOP AUTOMOTIVE STATUS BAR (46px) */}
      <header className="relative z-30 h-[46px] px-5 bg-[#060a14] border-b border-white/10 flex items-center justify-between shrink-0">
        {/* Brand & Drive Mode */}
        <div className="flex items-center">
          <div className="w-2.5 h-2.5 rounded-full mr-2.5" style={{ backgroundColor: accentHex }} />
          <span className="text-xs font-extrabold tracking-[0.3em] text-white">ALLION 240</span>
          <span className="ml-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-widest bg-white/10 text-cyan-300 border border-white/10">
            SANKALPA EDITION
          </span>
        </div>

        {/* Center Live Clock + Compass + Altitude */}
        <div className="flex items-center font-mono text-xs text-slate-200">
          <span className="text-base font-bold text-white mr-3">{timeStr}</span>
          <span className="text-[11px] text-slate-400 mr-3">{dayDateStr}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-cyan-300 flex items-center mr-2">
            <Compass size={12} className="mr-1" />
            {compassDir(gpsStatus.heading)} {gpsStatus.heading}°
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-slate-300">
            ALT {gpsStatus.alt}m
          </span>
        </div>

        {/* Right Hardware Status & Environment Controls */}
        <div className="flex items-center">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold mr-2.5 border ${
              simulatorEnabled
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                : gpsStatus.fix
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-slate-800 border-white/10 text-slate-300'
            }`}
          >
            {simulatorEnabled ? 'SIM MODE' : gpsStatus.fix ? `GPS ${gpsStatus.sats} SAT` : 'GPS SYNC'}
          </span>

          <button onClick={toggleRain} title="Rain" className="p-1.5 rounded-lg bg-white/5 mr-1.5 cursor-pointer">
            <CloudRain size={14} className={isRaining ? 'text-sky-300' : 'text-slate-400'} />
          </button>
          <button onClick={toggleHeadlights} title="Headlights" className="p-1.5 rounded-lg bg-white/5 mr-1.5 cursor-pointer">
            <Lightbulb size={14} className={headlightsOn ? 'text-amber-300' : 'text-slate-400'} />
          </button>
          <button onClick={toggleNight} title="Day/Night" className="p-1.5 rounded-lg bg-white/5 mr-2.5 cursor-pointer">
            {isNight ? <Moon size={14} className="text-cyan-300" /> : <Sun size={14} className="text-amber-300" />}
          </button>
          <Wifi size={14} className="text-emerald-400" />
        </div>
      </header>

      {/* 2. MAIN 3-ZONE LUXURY COCKPIT WORKSPACE */}
      <main className="relative flex-1 flex overflow-hidden">
        {/* LEFT ZONE: PRECISION DIGITAL INSTRUMENT CLUSTER POD (310px) */}
        <section className={`relative z-20 w-[310px] shrink-0 bg-[#070c17] border-r ${accentBorder} p-4 flex flex-col justify-between`}>
          {/* Circular SVG Tachometer + Exact 0.0 Decimal Speedometer */}
          <div className="flex flex-col items-center justify-center pt-1">
            <div className="relative w-[224px] h-[224px] flex items-center justify-center">
              <svg width="224" height="224" viewBox="0 0 224 224" className="block">
                {/* Background Track Arc (270 deg) */}
                <circle
                  cx="112"
                  cy="112"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${arcMax} ${gaugeCircumference}`}
                  transform="rotate(135 112 112)"
                />
                {/* Live RPM Glow Arc */}
                <circle
                  cx="112"
                  cy="112"
                  r={gaugeRadius}
                  fill="none"
                  stroke={rpm > 5600 ? '#ef4444' : accentHex}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${arcMax} ${gaugeCircumference}`}
                  strokeDashoffset={arcDashOffset}
                  transform="rotate(135 112 112)"
                  style={{ transition: 'stroke-dashoffset 80ms linear' }}
                />
              </svg>

              {/* Center Exact Decimal Digital Speed Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase mb-0.5">
                  {isOverLimit ? 'OVERSPEED' : 'LIVE SPEED'}
                </div>
                <div className="flex items-baseline font-mono">
                  <span
                    className={`text-6xl font-black tracking-tighter leading-none ${
                      isOverLimit ? 'text-red-400' : 'text-white'
                    }`}
                  >
                    {speedInt}
                  </span>
                  <span className="text-2xl font-bold leading-none" style={{ color: accentHex }}>
                    .{speedDec}
                  </span>
                </div>
                <div className="text-[11px] font-bold tracking-[0.28em] text-slate-400 mt-1">KM / H</div>

                {/* Gear Pill */}
                <div
                  className="mt-2.5 px-3.5 py-0.5 rounded-full font-mono text-xs font-black tracking-wider"
                  style={{
                    backgroundColor: gear === 0 ? 'rgba(255,255,255,0.14)' : accentHex,
                    color: gear === 0 ? '#ffffff' : '#030712',
                  }}
                >
                  {gearLabel} • {Math.round(rpm)} RPM
                </div>
              </div>
            </div>
          </div>

          {/* Live Drivetrain Telemetry Grid */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="py-2 px-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="text-[9px] text-slate-400 uppercase">BOOST</div>
              <div className="text-xs font-mono font-bold text-cyan-300 mt-0.5">
                {turboBoost >= 0 ? `+${turboBoost.toFixed(1)}` : turboBoost.toFixed(1)}
              </div>
            </div>
            <div className="py-2 px-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="text-[9px] text-slate-400 uppercase">THROTTLE</div>
              <div className="text-xs font-mono font-bold text-white mt-0.5">{Math.round(throttle)}%</div>
            </div>
            <div className="py-2 px-1.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="text-[9px] text-slate-400 uppercase">TRIP</div>
              <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">{tripDistance.toFixed(1)}k</div>
            </div>
          </div>

          {/* 3-Mode Drive Selector */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400 mb-1.5">
              Drive Dynamics
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => executeCommand(`${mode} mode`)}
                  className={`py-2.5 rounded-xl text-[11px] font-extrabold tracking-wider cursor-pointer border ${
                    driveMode === mode
                      ? mode === 'SPORT'
                        ? 'bg-rose-500 text-white border-rose-300'
                        : mode === 'ECO'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-white/[0.05] text-slate-300 border-white/10'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CENTER ZONE: PANORAMIC LIVING ALLION 240 STAGE + SLIM VOICE & MEDIA BARS */}
        <section className="relative flex-1 overflow-hidden bg-[#05070b]">
          {/* Living 60fps Car Stage */}
          <div className="absolute inset-0 z-0">
            <CarStage />
          </div>

          {/* Overspeed Border Pulse */}
          {isOverLimit && (
            <div
              className="absolute inset-0 z-10 pointer-events-none"
              style={{ boxShadow: 'inset 0 0 65px rgba(239, 68, 68, 0.7)' }}
            />
          )}

          {/* Top Slim "Hey Allion" AI Voice Strip (Does NOT block the car!) */}
          <div className="absolute top-3.5 left-4 right-4 z-20 flex items-center justify-between px-3.5 py-2 rounded-2xl bg-[#060b15]/90 border border-white/15">
            <div className="flex items-center min-w-0">
              <button
                onClick={triggerManualListen}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mr-3 cursor-pointer ${
                  voiceState === 'LISTENING'
                    ? 'bg-cyan-400 text-slate-950 animate-pulse'
                    : voiceState === 'SPEAKING'
                    ? 'bg-emerald-400 text-slate-950'
                    : voiceState === 'STANDBY'
                    ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/50'
                    : 'bg-white/10 text-white'
                }`}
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
                <div className="text-[10px] font-extrabold tracking-[0.22em] uppercase text-cyan-400">
                  {voiceState === 'LISTENING'
                    ? 'Listening Now...'
                    : voiceState === 'SPEAKING'
                    ? 'Allion Speaking'
                    : voiceState === 'STANDBY'
                    ? 'Standby • Say "Hey Allion"'
                    : 'Allion Voice AI'}
                </div>
                <div className="text-xs text-slate-200 truncate">
                  {heardLive ? `"${heardLive}"` : reply}
                </div>
              </div>
            </div>

            <button
              onClick={toggleWakeWord}
              className={`ml-3 px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider shrink-0 flex items-center border cursor-pointer ${
                wakeWordEnabled
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : 'bg-white/10 border-white/15 text-slate-300'
              }`}
            >
              <Radio size={12} className={`mr-1.5 ${wakeWordEnabled ? 'animate-pulse' : ''}`} />
              <span>HEY ALLION</span>
            </button>
          </div>

          {/* Bottom Slim Native Media & Engine Sound Strip */}
          <div className="absolute bottom-3.5 left-4 right-4 z-20 flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#060b15]/92 border border-white/15">
            <div className="flex items-center">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center mr-2.5">
                <Music size={15} className="text-cyan-300" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Car Audio Bridge</div>
                <div className="text-[10px] text-slate-400">BT / Spotify / Media</div>
              </div>
            </div>

            <div className="flex items-center">
              <button
                onClick={() => CarHardware.mediaControl('prev')}
                className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white mr-2 active:scale-95 cursor-pointer"
              >
                <SkipBack size={15} />
              </button>
              <button
                onClick={() => {
                  setIsPlaying((p) => !p);
                  CarHardware.mediaControl('play_pause');
                }}
                className="w-10 h-10 rounded-xl bg-cyan-500 text-slate-950 flex items-center justify-center mr-2 active:scale-95 cursor-pointer"
              >
                {isPlaying ? <Pause size={17} /> : <Play size={17} />}
              </button>
              <button
                onClick={() => CarHardware.mediaControl('next')}
                className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white active:scale-95 cursor-pointer"
              >
                <SkipForward size={15} />
              </button>
            </div>

            <button
              onClick={cycleEngineSoundProfile}
              className={`px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center cursor-pointer ${
                engineSoundEnabled
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-white/5 border-white/15 text-slate-400'
              }`}
            >
              <Zap size={13} className="mr-1.5" />
              <span>{engineSoundEnabled ? currentSoundName : 'Exhaust OFF'}</span>
            </button>
          </div>
        </section>

        {/* RIGHT ZONE: LUXURY HARDWARE COMMAND DECK (290px) */}
        <section className={`relative z-20 w-[290px] shrink-0 bg-[#070c17] border-l ${accentBorder} p-4 flex flex-col justify-between`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-slate-400">
                Quick Command Deck
              </span>
              <span className="text-[10px] font-mono text-cyan-400">LIMIT {speedLimit}</span>
            </div>

            {/* Large High-Contrast Touch Tiles (Direct Native Android Hardware) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => CarHardware.launchCarFunction('RADIO')}
                className="p-3.5 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <Radio size={20} className="text-sky-300 mb-2" />
                <span className="text-xs font-bold text-white">FM Radio</span>
                <span className="text-[10px] text-sky-300/80">Car Tuner</span>
              </button>

              <button
                onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
                className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/35 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <Bluetooth size={20} className="text-indigo-300 mb-2" />
                <span className="text-xs font-bold text-white">BT Phone</span>
                <span className="text-[10px] text-indigo-300/80">Calls & Audio</span>
              </button>

              <button
                onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <Sliders size={20} className="text-amber-300 mb-2" />
                <span className="text-xs font-bold text-white">DSP EQ</span>
                <span className="text-[10px] text-amber-300/80">Sound Stage</span>
              </button>

              <button
                onClick={() => CarHardware.launchCarFunction('MAPS')}
                className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <Navigation size={20} className="text-emerald-300 mb-2" />
                <span className="text-xs font-bold text-white">Maps GPS</span>
                <span className="text-[10px] text-emerald-300/80">Navigate</span>
              </button>

              <button
                onClick={() => setActiveModule('TELEMETRY')}
                className="p-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <Gauge size={20} className="text-cyan-300 mb-2" />
                <span className="text-xs font-bold text-white">GPS Intel</span>
                <span className="text-[10px] text-cyan-300/80">0–100 & LKR</span>
              </button>

              <button
                onClick={() => setActiveModule('APPS')}
                className="p-3.5 rounded-2xl bg-white/[0.07] border border-white/15 flex flex-col items-start active:scale-95 cursor-pointer"
              >
                <LayoutGrid size={20} className="text-slate-200 mb-2" />
                <span className="text-xs font-bold text-white">All Apps</span>
                <span className="text-[10px] text-slate-400">Android OS</span>
              </button>
            </div>
          </div>

          {/* Live Android Head Unit Master Volume Bar */}
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-bold text-slate-200 flex items-center">
                <Volume2 size={14} className="text-cyan-400 mr-1.5" /> Master Volume
              </span>
              <span className="font-mono font-bold text-cyan-300">{volumePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={volumePct}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolumePct(v);
                CarHardware.setMediaVolume(v);
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </section>

        {/* SLIDE-IN MODULE DRAWER OVERLAY (APPS / MAPS / GPS INTEL / VAULT / STUDIO) */}
        {activeModule !== 'HOME' && (
          <aside className="absolute right-4 top-1/2 -translate-y-1/2 z-40">
            <Suspense
              fallback={
                <div className="px-6 py-4 rounded-2xl bg-[#070c17] border border-cyan-400/30 text-white text-xs">
                  Loading Module...
                </div>
              }
            >
              {activeModule === 'TELEMETRY' && <GpsIntelligencePanel />}
              {activeModule === 'SETTINGS' && <SystemStudioPanel />}
              {activeModule === 'VAULT' && <MaintenanceVault />}
              {activeModule === 'APPS' && <AppDrawerPanel />}
              {activeModule === 'MAPS' && <NavHubPanel />}
            </Suspense>
          </aside>
        )}
      </main>

      {/* Anti-Glare Night Filter */}
      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/35" />
      )}

      {gestureToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-[#060b15] border border-cyan-400/50 text-xs font-bold text-white">
          {gestureToast}
        </div>
      )}

      {cabinMode !== 'NONE' && (
        <Suspense fallback={null}>
          <CabinOverlay />
        </Suspense>
      )}

      {/* 3. ULTRA-CLEAN BOTTOM NAVIGATION DOCK (56px) */}
      <footer className="relative z-30 h-[56px] px-5 bg-[#060a14] border-t border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center">
          {dockItems.map(({ id, icon: Icon, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                className={`relative flex items-center px-3.5 h-10 rounded-xl mr-2 text-xs font-bold cursor-pointer border ${
                  active
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-white/[0.06] text-slate-200 border-white/10'
                }`}
              >
                <Icon size={16} />
                <span className="ml-2">{label}</span>
                {badge && badge > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center">
          {simulatorEnabled ? (
            <div className="flex items-center">
              <span className="text-[10px] font-mono text-amber-300 mr-2">SIM</span>
              <input
                type="range"
                min={0}
                max={160}
                value={targetSpeed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-28 accent-cyan-400 mr-2 cursor-pointer"
              />
              <button
                onClick={() => setSpeed(0)}
                className="px-3 py-1.5 rounded-lg bg-red-500/30 border border-red-400/40 text-red-200 text-[11px] font-bold cursor-pointer"
              >
                BRAKE
              </button>
            </div>
          ) : (
            <button
              onClick={() => setActiveModule('SETTINGS')}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-bold cursor-pointer"
            >
              LIVE GPS • CALIBRATE
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};