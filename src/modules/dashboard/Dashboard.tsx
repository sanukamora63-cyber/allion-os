import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bluetooth,
  CloudRain,
  Compass,
  Eye,
  Fuel,
  Gauge,
  Home,
  LayoutGrid,
  Lightbulb,
  MapPin,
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

  const [now, setNow] = useState(new Date());
  const [isPlaying, setIsPlaying] = useState(true);
  const [volumePct, setVolumePct] = useState(72);
  const [roadView, setRoadView] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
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

  const handleFlashLights = () => {
    toggleHeadlights();
    setFlashPulse(true);
    setTimeout(() => setFlashPulse(false), 750);
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dayStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const isOverLimit = speed > speedLimit;
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName = SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'BMW i8';
  const [speedInt, speedDec] = speed.toFixed(1).split('.');

  // 24-Segment Porsche/BMW-style LED Tachometer
  const activeSegments = Math.max(1, Math.min(24, Math.round((rpm / 7000) * 24)));

  const studioAmbient =
    driveMode === 'SPORT'
      ? 'radial-gradient(ellipse 85% 65% at 50% 62%, rgba(220, 38, 38, 0.24) 0%, rgba(15, 18, 24, 0) 70%)'
      : driveMode === 'ECO'
      ? 'radial-gradient(ellipse 85% 65% at 50% 62%, rgba(16, 185, 129, 0.22) 0%, rgba(15, 18, 24, 0) 70%)'
      : 'radial-gradient(ellipse 85% 65% at 50% 62%, rgba(56, 130, 246, 0.24) 0%, rgba(15, 18, 24, 0) 70%)';

  const modePrimary =
    driveMode === 'SPORT' ? '#f43f5e' : driveMode === 'ECO' ? '#10b981' : '#3b82f6';

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, label: 'Home' },
    { id: 'MAPS', icon: Navigation, label: 'Maps' },
    { id: 'APPS', icon: LayoutGrid, label: 'Apps' },
    { id: 'TELEMETRY', icon: Gauge, label: 'GPS' },
    { id: 'VAULT', icon: ShieldCheck, label: 'Vault', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, label: 'Studio' },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none bg-[#07090e] text-white flex"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* ==================== 1. APPLE CARPLAY / HYPEROS SLIM LEFT RAIL (76px) ==================== */}
      <aside className="relative z-30 w-[76px] h-full shrink-0 bg-[#0c0e14] border-r border-white/[0.08] flex flex-col items-center justify-between py-4">
        {/* Top Time & Live Signal */}
        <div className="flex flex-col items-center text-center">
          <div className="text-[15px] font-bold tracking-tight font-mono text-white leading-none">
            {timeStr}
          </div>
          <div className="flex items-center mt-2 text-white/60">
            <Wifi size={12} className="mr-1.5 text-emerald-400" />
            <span className="text-[9px] font-mono font-bold">
              {simulatorEnabled ? 'SIM' : gpsStatus.fix ? `${gpsStatus.sats}S` : 'GPS'}
            </span>
          </div>
        </div>

        {/* Large Thumb-Friendly Tactile Navigation Icons */}
        <nav className="flex flex-col items-center space-y-2.5">
          {dockItems.map(({ id, icon: Icon, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                title={label}
                className={`relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#07090e] shadow-[0_6px_20px_rgba(255,255,255,0.22)]'
                    : 'bg-[#161922] text-white/65 hover:text-white border border-white/[0.06]'
                }`}
              >
                <Icon size={21} />
                {badge && badge > 0 ? (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Bottom Direct Voice AI Trigger */}
        <button
          onClick={triggerManualListen}
          title="Hey Allion Voice"
          className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-all ${
            voiceState === 'LISTENING'
              ? 'bg-blue-500 text-white animate-pulse shadow-[0_0_24px_rgba(59,130,246,0.8)]'
              : voiceState === 'SPEAKING'
              ? 'bg-emerald-500 text-white'
              : wakeWordEnabled
              ? 'bg-blue-500/20 text-blue-300 border border-blue-400/50'
              : 'bg-[#161922] text-white/75 border border-white/[0.08]'
          }`}
        >
          {voiceState === 'SPEAKING' ? (
            <Volume2 size={20} />
          ) : voiceState === 'LISTENING' || wakeWordEnabled ? (
            <Mic size={20} />
          ) : (
            <MicOff size={18} />
          )}
        </button>
      </aside>

      {/* ==================== 2. MAIN SPATIAL COCKPIT WORKSPACE ==================== */}
      <main className="relative flex-1 h-full overflow-hidden flex flex-col">
        {activeModule === 'HOME' ? (
          <div className="w-full h-full p-4 grid grid-cols-12 gap-4 overflow-hidden">
            {/* ========== LEFT 7 COLUMNS: FLAGSHIP HERO STAGE + INSTRUMENT CLUSTER ========== */}
            <section className="col-span-7 h-full oem-card rounded-[26px] relative overflow-hidden flex flex-col justify-between">
              {/* Background: Either Architectural Studio Showcase OR 60fps Road View */}
              {roadView ? (
                <div className="absolute inset-0 z-0">
                  <CarStage />
                  <div
                    style={{
                      position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
                      background:
                        'linear-gradient(180deg, rgba(10,12,18,0.82) 0%, rgba(10,12,18,0.05) 30%, rgba(10,12,18,0.05) 74%, rgba(10,12,18,0.92) 100%)',
                    }}
                    className="pointer-events-none"
                  />
                </div>
              ) : (
                <div
                  className="absolute inset-0 z-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, #0b0e16 0%, #090b11 54%, #111520 74%, #090b10 100%)',
                  }}
                >
                  {/* Studio Overhead Softbox Ceiling Light Reflection */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '14%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: '72%',
                      height: '2px',
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 50%, transparent 100%)',
                    }}
                  />
                  {/* Horizon Floor Split Line */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '66%',
                      left: 0,
                      right: 0,
                      height: '1px',
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)',
                    }}
                  />
                  {/* Mode-Reactive Studio Floor Ambient Glow (Strictly BEHIND the car!) */}
                  <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, background: studioAmbient }} />
                </div>
              )}

              {/* TOP CLUSTER HEADER: Giant Decimal Speedometer + 24-LED RPM Bar + Gear Strip */}
              <div className="relative z-20 px-6 pt-5 flex items-start justify-between">
                <div>
                  <div className="flex items-center mb-1">
                    <span className="text-[11px] font-bold tracking-[0.26em] text-white/50 uppercase">
                      ALLION 240 • NZT240
                    </span>
                    <span className="mx-2 text-white/25">•</span>
                    <span className="text-[11px] font-medium text-white/60">{dayStr}</span>
                  </div>

                  {/* Flagship Precision Decimal Speedometer */}
                  <div className="flex items-baseline">
                    <span
                      className={`text-[76px] font-semibold font-mono tracking-tighter leading-none ${
                        isOverLimit ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {speedInt}
                    </span>
                    <span className="text-3xl font-mono font-medium text-white/55 leading-none">
                      .{speedDec}
                    </span>
                    <div className="ml-3 flex flex-col">
                      <span className="text-xs font-bold tracking-[0.2em] text-white/50">KM/H</span>
                      <span className="text-[11px] font-mono text-white/70 mt-0.5">
                        {Math.round(rpm)} RPM
                      </span>
                    </div>
                  </div>

                  {/* 24-Segment Automotive LED Tachometer Strip */}
                  <div className="mt-3 flex items-center space-x-1">
                    {Array.from({ length: 24 }).map((_, idx) => {
                      const lit = idx < activeSegments;
                      const segColor =
                        idx >= 20 ? '#ef4444' : idx >= 15 ? '#f59e0b' : modePrimary;
                      return (
                        <div
                          key={idx}
                          className="h-2.5 w-2 rounded-[2px]"
                          style={{
                            backgroundColor: lit ? segColor : 'rgba(255,255,255,0.09)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Right-Top Gear Indicator Strip (P R N D) + Drive Mode Selector */}
                <div className="flex flex-col items-end">
                  <div className="flex items-center bg-[#0a0c12]/90 border border-white/10 rounded-xl px-2.5 py-1.5 font-mono text-xs space-x-2.5">
                    {(['P', 'R', 'N', gear > 0 ? gearLabel : 'D'] as string[]).map((g) => {
                      const isCur = (g === 'P' && gear === 0) || (g.startsWith('D') && gear > 0);
                      return (
                        <span
                          key={g}
                          className={`px-2 py-0.5 rounded-md font-bold ${
                            isCur ? 'bg-white text-black' : 'text-white/35'
                          }`}
                        >
                          {g}
                        </span>
                      );
                    })}
                  </div>

                  {/* 3-Mode Tactile Segmented Switch */}
                  <div className="mt-3 flex p-1 rounded-xl bg-[#0a0c12]/90 border border-white/10">
                    {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => executeCommand(`${m} mode`)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-wider cursor-pointer transition-colors ${
                          driveMode === m
                            ? m === 'SPORT'
                              ? 'bg-rose-500 text-white'
                              : m === 'ECO'
                              ? 'bg-emerald-500 text-black'
                              : 'bg-blue-500 text-white'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* CENTER HERO CAR VISUALIZATION (FEATHER-MASKED — ZERO BOX EDGE, ZERO BUMPER OVERLAP!) */}
              {!roadView && (
                <div className="relative z-10 flex-1 flex items-center justify-center px-4 pointer-events-none">
                  {/* Soft Elliptical Ground Shadow strictly BEHIND car */}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '10%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: '82%',
                      height: '46px',
                      borderRadius: '50%',
                      background: `radial-gradient(ellipse at center, ${modePrimary}55 0%, rgba(0,0,0,0) 74%)`,
                    }}
                  />

                  <div className="relative w-[92%] max-w-[680px] car-seamless-mask">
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

                    {/* Crisp Interactive Headlight Flash */}
                    {(flashPulse || headlightsOn) && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            left: '21%',
                            top: '53%',
                            width: flashPulse ? '190px' : '90px',
                            height: flashPulse ? '190px' : '90px',
                            transform: 'translate(-50%, -50%)',
                            borderRadius: '50%',
                            background:
                              'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(191,219,254,0.4) 35%, transparent 72%)',
                            transition: 'all 220ms ease-out',
                          }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            left: '48.2%',
                            top: '53.5%',
                            width: flashPulse ? '210px' : '100px',
                            height: flashPulse ? '210px' : '100px',
                            transform: 'translate(-50%, -50%)',
                            borderRadius: '50%',
                            background:
                              'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(191,219,254,0.4) 35%, transparent 72%)',
                            transition: 'all 220ms ease-out',
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* BOTTOM STAGE QUICK CONTROLS BAR */}
              <div className="relative z-20 px-5 py-3.5 bg-[#0b0d13]/92 border-t border-white/[0.07] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleFlashLights}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center cursor-pointer ${
                      headlightsOn ? 'bg-white text-black' : 'bg-[#1a1e29] text-white/80'
                    }`}
                  >
                    <Lightbulb size={14} className="mr-1.5" /> Lights
                  </button>
                  <button
                    onClick={() => setRoadView((r) => !r)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center cursor-pointer ${
                      roadView ? 'bg-blue-500 text-white' : 'bg-[#1a1e29] text-white/80'
                    }`}
                  >
                    <Eye size={14} className="mr-1.5" /> {roadView ? 'Studio' : 'Road View'}
                  </button>
                  <button
                    onClick={toggleRain}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center cursor-pointer ${
                      isRaining ? 'bg-sky-500 text-black' : 'bg-[#1a1e29] text-white/80'
                    }`}
                  >
                    <CloudRain size={14} className="mr-1.5" /> Rain
                  </button>
                  <button
                    onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center cursor-pointer ${
                      antiGlareDimmer ? 'bg-amber-400 text-black' : 'bg-[#1a1e29] text-white/80'
                    }`}
                  >
                    <Moon size={14} className="mr-1.5" /> Dim
                  </button>
                </div>

                {/* Live Trip / Boost OR Demo Speed Slider */}
                <div className="flex items-center">
                  {simulatorEnabled ? (
                    <div className="flex items-center">
                      <input
                        type="range"
                        min={0}
                        max={160}
                        value={targetSpeed}
                        onChange={(e) => setSpeed(Number(e.target.value))}
                        className="oem-slider w-28 mr-2.5"
                      />
                      <button
                        onClick={() => setSpeed(0)}
                        className="px-3 py-1.5 rounded-lg bg-red-500/25 text-red-300 text-[11px] font-bold cursor-pointer"
                      >
                        BRAKE
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center font-mono text-xs text-white/65 space-x-3">
                      <span>TRIP {tripDistance.toFixed(1)} km</span>
                      <span>•</span>
                      <span>{turboBoost >= 0 ? `+${turboBoost.toFixed(1)}` : turboBoost.toFixed(1)} BAR</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* ========== RIGHT 5 COLUMNS: FLAGSHIP AUTOMOTIVE BENTO WIDGETS (ZERO DEAD SPACE!) ========== */}
            <section className="col-span-5 h-full flex flex-col space-y-4 overflow-hidden">
              {/* WIDGET 1: LIVE NAVIGATION, COMPASS & REAL ROAD-SIGN SPEED LIMIT */}
              <div className="oem-card rounded-[24px] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    {/* Authentic European/JDM Red-Ring Road Speed Limit Sign */}
                    <button
                      onClick={() => setActiveModule('TELEMETRY')}
                      className="w-12 h-12 rounded-full bg-white border-[4px] border-red-600 text-black font-black font-mono text-base flex items-center justify-center shadow-lg mr-3.5 shrink-0 cursor-pointer"
                      title="Change Speed Limit"
                    >
                      {speedLimit}
                    </button>
                    <div>
                      <div className="text-xs font-bold text-white/50 uppercase tracking-wider">
                        GPS Telemetry & Nav
                      </div>
                      <div className="text-base font-semibold text-white flex items-center mt-0.5">
                        <Compass size={15} className="text-blue-400 mr-1.5" />
                        <span>
                          {compassDir(gpsStatus.heading)} {gpsStatus.heading}° • {gpsStatus.alt}m
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => CarHardware.launchCarFunction('MAPS')}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center active:scale-95 cursor-pointer"
                  >
                    <Navigation size={14} className="mr-1.5" /> Maps
                  </button>
                </div>

                {/* 3 Instant Route Chips */}
                <div className="grid grid-cols-3 gap-2 mt-3.5">
                  <button
                    onClick={() => CarHardware.openGeoIntent('geo:0,0?q=Fuel+Station+near+me')}
                    className="oem-tile py-2.5 px-2 rounded-xl text-[11px] font-semibold text-white/90 flex items-center justify-center cursor-pointer"
                  >
                    <Fuel size={13} className="text-amber-400 mr-1.5" /> Fuel
                  </button>
                  <button
                    onClick={() => CarHardware.openGeoIntent('geo:0,0?q=Kandy,Sri+Lanka')}
                    className="oem-tile py-2.5 px-2 rounded-xl text-[11px] font-semibold text-white/90 flex items-center justify-center cursor-pointer"
                  >
                    <MapPin size={13} className="text-blue-400 mr-1.5" /> Kandy
                  </button>
                  <button
                    onClick={() => CarHardware.openGeoIntent('geo:0,0?q=Rikillagaskada,Sri+Lanka')}
                    className="oem-tile py-2.5 px-2 rounded-xl text-[11px] font-semibold text-white/90 flex items-center justify-center cursor-pointer"
                  >
                    <Home size={13} className="text-emerald-400 mr-1.5" /> Home
                  </button>
                </div>
              </div>

              {/* WIDGET 2: ACTIVE MEDIA PLAYER, VOLUME & ENGINE ACOUSTICS */}
              <div className="oem-card rounded-[24px] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="flex items-center min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center mr-3 shrink-0 shadow-lg">
                      <Music size={20} className="text-white" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">Allion Audio Stage</div>
                      <div className="text-[11px] text-white/50 truncate">Bluetooth • Spotify • Media</div>
                    </div>
                  </div>

                  {/* Tactile Media Controls */}
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => CarHardware.mediaControl('prev')}
                      className="w-9 h-9 rounded-xl bg-[#1e2330] flex items-center justify-center text-white active:scale-95 cursor-pointer"
                    >
                      <SkipBack size={16} />
                    </button>
                    <button
                      onClick={() => {
                        setIsPlaying((p) => !p);
                        CarHardware.mediaControl('play_pause');
                      }}
                      className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                    </button>
                    <button
                      onClick={() => CarHardware.mediaControl('next')}
                      className="w-9 h-9 rounded-xl bg-[#1e2330] flex items-center justify-center text-white active:scale-95 cursor-pointer"
                    >
                      <SkipForward size={16} />
                    </button>
                  </div>
                </div>

                {/* Live Master Volume + Engine Exhaust Selector */}
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex-1 flex items-center mr-3">
                    <Volume2 size={15} className="text-white/60 mr-2.5 shrink-0" />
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
                      className="oem-slider flex-1"
                    />
                    <span className="ml-2.5 text-[11px] font-mono text-white/60 w-8 text-right">
                      {volumePct}%
                    </span>
                  </div>

                  <button
                    onClick={cycleEngineSoundProfile}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center shrink-0 cursor-pointer ${
                      engineSoundEnabled
                        ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                        : 'bg-[#1c202c] text-white/55'
                    }`}
                  >
                    <Zap size={12} className="mr-1.5" />
                    <span>{engineSoundEnabled ? currentSoundName : 'Exhaust Off'}</span>
                  </button>
                </div>
              </div>

              {/* WIDGET 3: 2×2 LARGE NATIVE HARDWARE & VOICE COMMAND GRID */}
              <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-3 min-h-0">
                <button
                  onClick={() => CarHardware.launchCarFunction('RADIO')}
                  className="oem-tile rounded-[22px] p-4 flex flex-col justify-between text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center">
                    <Radio size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">FM Radio</div>
                    <div className="text-[11px] text-white/45">Head Unit Tuner</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
                  className="oem-tile rounded-[22px] p-4 flex flex-col justify-between text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <Bluetooth size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">BT Phone</div>
                    <div className="text-[11px] text-white/45">Hands-Free Calls</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                  className="oem-tile rounded-[22px] p-4 flex flex-col justify-between text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Sliders size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">DSP Equalizer</div>
                    <div className="text-[11px] text-white/45">Cabin Sound Stage</div>
                  </div>
                </button>

                <button
                  onClick={toggleWakeWord}
                  className={`rounded-[22px] p-4 flex flex-col justify-between text-left cursor-pointer transition-all ${
                    wakeWordEnabled || voiceState === 'LISTENING'
                      ? 'bg-gradient-to-br from-blue-600/35 to-indigo-900/40 border border-blue-400/50'
                      : 'oem-tile'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        wakeWordEnabled || voiceState === 'LISTENING'
                          ? 'bg-blue-500 text-white'
                          : 'bg-white/10 text-white/80'
                      }`}
                    >
                      <Mic size={20} className={voiceState === 'LISTENING' ? 'animate-pulse' : ''} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                      {wakeWordEnabled ? 'ACTIVE' : 'OFF'}
                    </span>
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="text-sm font-bold text-white">Hey Allion</div>
                    <div className="text-[11px] text-white/55 truncate">
                      {heardLive ? `"${heardLive}"` : reply}
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* INTEGRATED FULL-STAGE MODULE VIEW */
          <div className="relative w-full h-full p-6 overflow-y-auto bg-[#07090e]">
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-white/50">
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

      {/* Overspeed Edge Warning */}
      {isOverLimit && (
        <div
          className="absolute inset-0 z-40 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 55px rgba(239, 68, 68, 0.6)' }}
        />
      )}

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#181c26] border border-white/15 text-xs font-semibold text-white shadow-2xl">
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