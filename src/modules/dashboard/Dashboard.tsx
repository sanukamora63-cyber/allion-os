import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  CloudRain,
  Compass,
  Eye,
  Gauge,
  Home,
  LayoutGrid,
  Lightbulb,
  Mic,
  Moon,
  Navigation,
  Pause,
  Play,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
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
    turboBoost,
    speedLimit,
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [now, setNow] = useState(new Date());
  const [isPlaying, setIsPlaying] = useState(true);
  const [volumePct, setVolumePct] = useState(72);
  const [roadView, setRoadView] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [vaultAlerts, setVaultAlerts] = useState(0);
  const [gpsStatus, setGpsStatus] = useState({ sats: 0, heading: 0, alt: 0, fix: false });

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => setVolumePct(s.volumePct));
  }, []);

  // Ensure 360 video always auto-plays smoothly on Android WebView
  useEffect(() => {
    const v = videoRef.current;
    if (v && !videoFailed && !roadView && activeModule === 'HOME') {
      v.play().catch(() => {});
    }
  }, [videoFailed, roadView, activeModule]);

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      toggleEngineSound();
      CarHardware.mediaControl('play_pause');
      setIsPlaying((p) => !p);
      showToast(engineSoundEnabled ? 'Audio Muted' : 'Audio Active');
    }
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();
  const isOverLimit = speed > speedLimit;
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName = SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'BMW i8';
  const [speedInt, speedDec] = speed.toFixed(1).split('.');
  const rpmPct = Math.min(100, Math.max(2, (rpm / 7000) * 100));

  // Single refined automotive accent (Polestar Warm Amber / Crimson in Sport / Crisp White in Normal)
  const accentColor =
    isOverLimit || driveMode === 'SPORT'
      ? '#d94848'
      : driveMode === 'ECO'
      ? '#4ade80'
      : '#e59a38';

  const railItems: {
    id: ActiveModule;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, label: 'Vehicle' },
    { id: 'MAPS', icon: Navigation, label: 'Nav' },
    { id: 'APPS', icon: LayoutGrid, label: 'Apps' },
    { id: 'TELEMETRY', icon: Gauge, label: 'Data' },
    { id: 'VAULT', icon: ShieldCheck, label: 'Service', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, label: 'Setup' },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none bg-[#050507] text-[#f3f4f6] flex"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* ==================== 1. PORSCHE / POLESTAR MINIMALIST LEFT RAIL (68px) ==================== */}
      <aside className="relative z-30 w-[68px] h-full shrink-0 bg-[#08090c] border-r border-white/[0.07] flex flex-col items-center justify-between py-5">
        {/* Top Clock & Signal */}
        <div className="flex flex-col items-center">
          <span className="text-[14px] font-medium tracking-tight font-mono text-white">
            {timeStr}
          </span>
          <div className="flex items-center mt-2 text-white/45">
            <Wifi size={11} className="mr-1" />
            <span className="text-[9px] font-mono">
              {simulatorEnabled ? 'SIM' : gpsStatus.fix ? `${gpsStatus.sats}S` : 'GPS'}
            </span>
          </div>
        </div>

        {/* Borderless Razor-Thin Monochrome Icons with 2px Active Bar */}
        <nav className="w-full flex flex-col items-center space-y-2">
          {railItems.map(({ id, icon: Icon, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                title={label}
                className={`relative w-full h-12 flex items-center justify-center cursor-pointer transition-colors ${
                  active ? 'text-white' : 'text-white/35 hover:text-white/75'
                }`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r"
                    style={{ backgroundColor: accentColor }}
                  />
                )}
                <Icon size={20} strokeWidth={active ? 1.9 : 1.4} />
                {badge && badge > 0 ? (
                  <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-red-500" />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Bottom Direct Voice Trigger (Clean Monochrome Ring) */}
        <button
          onClick={triggerManualListen}
          title="Hey Allion Voice"
          className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer border transition-all ${
            voiceState === 'LISTENING'
              ? 'border-white bg-white text-black animate-pulse'
              : wakeWordEnabled
              ? 'border-white/50 text-white'
              : 'border-white/15 text-white/45 hover:text-white'
          }`}
        >
          <Mic size={17} strokeWidth={1.6} />
        </button>
      </aside>

      {/* ==================== 2. MAIN ARCHITECTURAL COCKPIT ==================== */}
      <main className="relative flex-1 h-full overflow-hidden flex">
        {activeModule === 'HOME' ? (
          <div className="w-full h-full grid grid-cols-12 overflow-hidden">
            {/* ========== LEFT 7 COLUMNS: 3D 360° LIVE STAGE & PRECISION INSTRUMENT CLUSTER ========== */}
            <section className="col-span-7 h-full relative bg-[#050507] border-r border-white/[0.07] flex flex-col justify-between overflow-hidden">
              {/* Background: 3D 360° Seamless Turntable Video OR Road View */}
              {roadView ? (
                <div className="absolute inset-0 z-0">
                  <CarStage />
                  <div
                    style={{
                      position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
                      background:
                        'linear-gradient(180deg, rgba(5,5,7,0.85) 0%, rgba(5,5,7,0.08) 32%, rgba(5,5,7,0.08) 72%, rgba(5,5,7,0.92) 100%)',
                    }}
                    className="pointer-events-none"
                  />
                </div>
              ) : (
                <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none bg-[#050507]">
                  {/* Subtle Horizon Line */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '65%',
                      left: '8%',
                      right: '8%',
                      height: '1px',
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.07) 50%, transparent 100%)',
                    }}
                  />

                  {/* 3D 360° Continuously Rotating Allion 240 Video */}
                  <div className="relative w-[96%] max-w-[740px] translate-y-4 car-video-mask">
                    {!videoFailed ? (
                      <video
                        ref={videoRef}
                        src="./car/allion-360.mp4"
                        poster="./car/allion-front.png"
                        autoPlay
                        loop
                        muted
                        playsInline
                        onError={() => setVideoFailed(true)}
                        className="w-full h-auto block"
                        style={{
                          mixBlendMode: 'lighten',
                          filter: 'contrast(1.06) brightness(1.02)',
                        }}
                      />
                    ) : (
                      <img
                        src="./car/allion-front.png"
                        alt="Toyota Allion 240"
                        decoding="sync"
                        loading="eager"
                        className="w-full h-auto block"
                        style={{
                          mixBlendMode: 'lighten',
                          filter: 'contrast(1.06) brightness(1.02)',
                        }}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* TOP INSTRUMENT HEADER: Pure Editorial Swiss Typography */}
              <div className="relative z-20 px-8 pt-6 flex items-start justify-between">
                <div>
                  <div className="flex items-center text-[10px] tracking-[0.28em] text-white/40 uppercase font-medium">
                    <span>TOYOTA ALLION 240</span>
                    <span className="mx-2 text-white/20">/</span>
                    <span>{dayStr}</span>
                    {!roadView && !videoFailed && (
                      <>
                        <span className="mx-2 text-white/20">/</span>
                        <span className="text-white/60">360° LIVE</span>
                      </>
                    )}
                  </div>

                  {/* Clean Light-Weight Precision Speedometer */}
                  <div className="mt-2 flex items-baseline">
                    <span
                      className={`text-[74px] font-light font-mono tracking-tighter leading-none ${
                        isOverLimit ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {speedInt}
                    </span>
                    <span className="text-3xl font-light font-mono text-white/45 leading-none">
                      .{speedDec}
                    </span>
                    <div className="ml-3.5 flex flex-col">
                      <span className="text-[10px] font-medium tracking-[0.24em] text-white/45">
                        KM/H
                      </span>
                      <span className="text-[11px] font-mono text-white/65 mt-0.5">
                        {Math.round(rpm)} RPM
                      </span>
                    </div>
                  </div>

                  {/* Hairline Precision Tachometer Scale */}
                  <div className="mt-3 w-64">
                    <div className="w-full h-[2px] bg-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-100"
                        style={{
                          width: `${rpmPct}%`,
                          backgroundColor: rpm > 5600 ? '#d94848' : accentColor,
                        }}
                      />
                    </div>
                    <div className="flex justify-between mt-1 text-[9px] font-mono text-white/25">
                      <span>0</span>
                      <span>2</span>
                      <span>4</span>
                      <span>6</span>
                      <span>7k</span>
                    </div>
                  </div>
                </div>

                {/* Right-Top Gear Selector & Architectural Drive Mode Tabs */}
                <div className="flex flex-col items-end">
                  {/* Minimal PRND Strip */}
                  <div className="flex items-center space-x-3 font-mono text-xs tracking-widest">
                    {(['P', 'R', 'N', gear > 0 ? gearLabel : 'D'] as string[]).map((g) => {
                      const isCur = (g === 'P' && gear === 0) || (g.startsWith('D') && gear > 0);
                      return (
                        <span
                          key={g}
                          className={`pb-0.5 ${
                            isCur
                              ? 'text-white font-semibold border-b-2 border-white'
                              : 'text-white/25'
                          }`}
                        >
                          {g}
                        </span>
                      );
                    })}
                  </div>

                  {/* Architectural Underlined Drive Mode Selector (No cartoon blue pill) */}
                  <div className="mt-5 flex items-center space-x-5">
                    {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((m) => {
                      const active = driveMode === m;
                      return (
                        <button
                          key={m}
                          onClick={() => executeCommand(`${m} mode`)}
                          className={`pb-1 text-[11px] tracking-[0.2em] uppercase cursor-pointer transition-colors ${
                            active
                              ? 'text-white font-semibold'
                              : 'text-white/35 hover:text-white/70 font-normal'
                          }`}
                          style={{
                            borderBottom: active ? `2px solid ${accentColor}` : '2px solid transparent',
                          }}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* BOTTOM STAGE UTILITY STRIP (Borderless Hairline Bar) */}
              <div className="relative z-20 px-8 py-4 border-t border-white/[0.06] bg-[#07080b]/90 flex items-center justify-between">
                <div className="flex items-center space-x-6 text-xs">
                  <button
                    onClick={toggleHeadlights}
                    className={`flex items-center cursor-pointer transition-colors ${
                      headlightsOn ? 'text-white font-medium' : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    <Lightbulb size={15} strokeWidth={1.5} className="mr-2" />
                    <span>Lights</span>
                  </button>

                  <button
                    onClick={() => setRoadView((r) => !r)}
                    className={`flex items-center cursor-pointer transition-colors ${
                      roadView ? 'text-white font-medium' : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    <Eye size={15} strokeWidth={1.5} className="mr-2" />
                    <span>{roadView ? '360° View' : 'Road View'}</span>
                  </button>

                  <button
                    onClick={toggleRain}
                    className={`flex items-center cursor-pointer transition-colors ${
                      isRaining ? 'text-white font-medium' : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    <CloudRain size={15} strokeWidth={1.5} className="mr-2" />
                    <span>Rain</span>
                  </button>

                  <button
                    onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                    className={`flex items-center cursor-pointer transition-colors ${
                      antiGlareDimmer ? 'text-white font-medium' : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    <Moon size={15} strokeWidth={1.5} className="mr-2" />
                    <span>Dim</span>
                  </button>
                </div>

                <div className="flex items-center">
                  {simulatorEnabled ? (
                    <div className="flex items-center">
                      <input
                        type="range"
                        min={0}
                        max={160}
                        value={targetSpeed}
                        onChange={(e) => setSpeed(Number(e.target.value))}
                        className="hmi-slider w-24 mr-3"
                      />
                      <button
                        onClick={() => setSpeed(0)}
                        className="text-[11px] font-medium tracking-widest uppercase text-white/55 hover:text-white cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center font-mono text-[11px] text-white/45 space-x-3">
                      <span>TRIP {tripDistance.toFixed(1)} KM</span>
                      <span>•</span>
                      <span>{turboBoost >= 0 ? `+${turboBoost.toFixed(1)}` : turboBoost.toFixed(1)} BAR</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* ========== RIGHT 5 COLUMNS: PURE EDITORIAL AUTOMOTIVE HMI (ZERO COLORED ICON BOXES) ========== */}
            <section className="col-span-5 h-full bg-[#08090d] flex flex-col divide-y divide-white/[0.07] overflow-hidden">
              {/* SECTION 1: NAVIGATION & ROAD SIGN TELEMETRY */}
              <div className="p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    {/* Clean High-Precision Speed Limit Sign */}
                    <button
                      onClick={() => setActiveModule('TELEMETRY')}
                      className="w-11 h-11 rounded-full bg-[#f4f5f7] border-[3.5px] border-[#c82829] text-[#09090b] font-bold font-mono text-sm flex items-center justify-center mr-4 shrink-0 cursor-pointer"
                      title="Speed Limit"
                    >
                      {speedLimit}
                    </button>
                    <div>
                      <div className="text-[10px] tracking-[0.26em] text-white/40 uppercase">
                        Navigation & Heading
                      </div>
                      <div className="text-base font-normal text-white flex items-center mt-0.5 font-mono">
                        <Compass size={14} strokeWidth={1.5} className="text-white/55 mr-2" />
                        <span>
                          {compassDir(gpsStatus.heading)} {gpsStatus.heading}°
                        </span>
                        <span className="mx-2 text-white/20">•</span>
                        <span className="text-white/70">{gpsStatus.alt}m</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => CarHardware.launchCarFunction('MAPS')}
                    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:bg-white hover:text-black transition-colors cursor-pointer"
                  >
                    Open Maps
                  </button>
                </div>

                {/* Minimalist Text-First Quick Routes (No cartoon icons) */}
                <div className="grid grid-cols-3 gap-2.5 mt-4">
                  {[
                    ['Fuel', 'geo:0,0?q=Fuel+Station+near+me'],
                    ['Kandy', 'geo:0,0?q=Kandy,Sri+Lanka'],
                    ['Home', 'geo:0,0?q=Rikillagaskada,Sri+Lanka'],
                  ].map(([label, uri]) => (
                    <button
                      key={label}
                      onClick={() => CarHardware.openGeoIntent(uri)}
                      className="hmi-interactive py-2.5 px-3 rounded-lg text-xs font-medium text-white/80 flex items-center justify-between cursor-pointer"
                    >
                      <span>{label}</span>
                      <ChevronRight size={13} strokeWidth={1.5} className="text-white/35" />
                    </button>
                  ))}
                </div>
              </div>

              {/* SECTION 2: CABIN AUDIO & ACOUSTICS DECK */}
              <div className="p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] tracking-[0.26em] text-white/40 uppercase">
                      Media Source
                    </div>
                    <div className="text-base font-medium text-white mt-0.5">
                      Bluetooth & System Audio
                    </div>
                  </div>

                  {/* Precision Monochrome Transport Controls */}
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => CarHardware.mediaControl('prev')}
                      className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-white/75 hover:text-white hover:border-white/30 cursor-pointer"
                    >
                      <SkipBack size={15} strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={() => {
                        setIsPlaying((p) => !p);
                        CarHardware.mediaControl('play_pause');
                      }}
                      className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      {isPlaying ? <Pause size={16} strokeWidth={2} /> : <Play size={16} strokeWidth={2} />}
                    </button>
                    <button
                      onClick={() => CarHardware.mediaControl('next')}
                      className="w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-white/75 hover:text-white hover:border-white/30 cursor-pointer"
                    >
                      <SkipForward size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                {/* Hairline Volume + Exhaust Profile Row */}
                <div className="mt-5 flex items-center justify-between">
                  <div className="flex-1 flex items-center mr-5">
                    <Volume2 size={14} strokeWidth={1.5} className="text-white/45 mr-3 shrink-0" />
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
                      className="hmi-slider flex-1"
                    />
                    <span className="ml-3 text-[11px] font-mono text-white/45 w-8 text-right">
                      {volumePct}%
                    </span>
                  </div>

                  <button
                    onClick={cycleEngineSoundProfile}
                    className="px-3 py-1.5 rounded-lg border border-white/15 text-[11px] font-mono tracking-wider text-white/80 hover:border-white/40 cursor-pointer shrink-0"
                  >
                    {engineSoundEnabled ? currentSoundName.toUpperCase() : 'EXHAUST OFF'}
                  </button>
                </div>
              </div>

              {/* SECTION 3: CLEAN TYPOGRAPHY-FIRST HARDWARE MATRIX (ZERO AMATEURISH ICON BOXES!) */}
              <div className="flex-1 grid grid-cols-2 grid-rows-2 bg-white/[0.06] gap-[1px] min-h-0">
                <button
                  onClick={() => CarHardware.launchCarFunction('RADIO')}
                  className="bg-[#0a0b10] hover:bg-[#11131b] active:bg-[#161923] p-6 flex flex-col justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono tracking-[0.26em] text-white/35 uppercase">
                      01 / TUNER
                    </span>
                    <ChevronRight size={15} strokeWidth={1.4} className="text-white/30" />
                  </div>
                  <div>
                    <div className="text-lg font-medium tracking-tight text-white">FM Radio</div>
                    <div className="text-xs text-white/40 mt-0.5">Head Unit Broadcast</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
                  className="bg-[#0a0b10] hover:bg-[#11131b] active:bg-[#161923] p-6 flex flex-col justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono tracking-[0.26em] text-white/35 uppercase">
                      02 / PHONE
                    </span>
                    <ChevronRight size={15} strokeWidth={1.4} className="text-white/30" />
                  </div>
                  <div>
                    <div className="text-lg font-medium tracking-tight text-white">Bluetooth</div>
                    <div className="text-xs text-white/40 mt-0.5">Hands-Free & Dialer</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                  className="bg-[#0a0b10] hover:bg-[#11131b] active:bg-[#161923] p-6 flex flex-col justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono tracking-[0.26em] text-white/35 uppercase">
                      03 / AUDIO
                    </span>
                    <ChevronRight size={15} strokeWidth={1.4} className="text-white/30" />
                  </div>
                  <div>
                    <div className="text-lg font-medium tracking-tight text-white">DSP Equalizer</div>
                    <div className="text-xs text-white/40 mt-0.5">Cabin Sound Stage</div>
                  </div>
                </button>

                <button
                  onClick={toggleWakeWord}
                  className="bg-[#0a0b10] hover:bg-[#11131b] active:bg-[#161923] p-6 flex flex-col justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono tracking-[0.26em] text-white/35 uppercase">
                      04 / VOICE
                    </span>
                    <span className="flex items-center text-[10px] font-mono tracking-widest uppercase">
                      <span
                        className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                          voiceState === 'LISTENING' || wakeWordEnabled ? 'animate-pulse' : ''
                        }`}
                        style={{
                          backgroundColor:
                            voiceState === 'LISTENING' || wakeWordEnabled
                              ? accentColor
                              : 'rgba(255,255,255,0.2)',
                        }}
                      />
                      <span className={wakeWordEnabled ? 'text-white' : 'text-white/35'}>
                        {voiceState === 'LISTENING' ? 'LIVE' : wakeWordEnabled ? 'ON' : 'OFF'}
                      </span>
                    </span>
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="text-lg font-medium tracking-tight text-white">Hey Allion</div>
                    <div className="text-xs text-white/40 truncate mt-0.5">
                      {heardLive ? `"${heardLive}"` : reply}
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* INTEGRATED FULL-STAGE MODULE VIEW */
          <div className="relative w-full h-full p-7 overflow-y-auto bg-[#06070a]">
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-white/45">
                  Loading...
                </div>
              }
            >
              {activeModule === 'TELEMETRY' && <GpsIntelligencePanel />}
              {activeModule === 'SETTINGS' && <SystemStudioPanel />}
              {activeModule === 'VAULT' && (
                <div className="max-w-3xl mx-auto">
                  <MaintenanceVault />
                </div>
              )}
              {activeModule === 'APPS' && <AppDrawerPanel />}
              {activeModule === 'MAPS' && <NavHubPanel />}
            </Suspense>
          </div>
        )}
      </main>

      {/* Anti-Glare Dimmer Layer */}
      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/45" />
      )}

      {/* Subtle Overspeed Edge Alert */}
      {isOverLimit && (
        <div
          className="absolute inset-0 z-40 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 45px rgba(217, 72, 72, 0.55)' }}
        />
      )}

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-[#12141a] border border-white/15 text-xs font-medium text-white">
          {toast}
        </div>
      )}

      {cabinMode !== 'NONE' && (
        <Suspense fallback={null}>
          <CabinOverlay />
        </Suspense>
      )}
    </div>
  );
};