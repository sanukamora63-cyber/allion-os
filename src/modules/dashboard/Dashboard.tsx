import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bluetooth,
  Car,
  CloudRain,
  Compass,
  Eye,
  Gauge,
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
  const [roadView, setRoadView] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      toggleEngineSound();
      CarHardware.mediaControl('play_pause');
      setIsPlaying((p) => !p);
      showToast(engineSoundEnabled ? 'Audio Muted' : 'Audio Active');
    }
  };

  const cycleDriveMode = () => {
    const order: DriveMode[] = ['NORMAL', 'SPORT', 'ECO'];
    const next = order[(order.indexOf(driveMode) + 1) % order.length];
    executeCommand(`${next} mode`);
  };

  const handleFlashLights = () => {
    toggleHeadlights();
    setFlashPulse(true);
    setTimeout(() => setFlashPulse(false), 750);
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const isOverLimit = speed > speedLimit;
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const currentSoundName = SOUND_PROFILES.find((p) => p.id === engineSoundProfile)?.name ?? 'BMW i8';
  const [speedInt, speedDec] = speed.toFixed(1).split('.');
  const rpmPct = Math.min(100, Math.max(2, (rpm / 7000) * 100));

  const ringColor =
    driveMode === 'SPORT'
      ? 'rgba(239, 68, 68, 0.85)'
      : driveMode === 'ECO'
      ? 'rgba(16, 185, 129, 0.8)'
      : 'rgba(59, 130, 246, 0.9)';

  const ringSoftGlow =
    driveMode === 'SPORT'
      ? 'rgba(239, 68, 68, 0.25)'
      : driveMode === 'ECO'
      ? 'rgba(16, 185, 129, 0.22)'
      : 'rgba(37, 99, 235, 0.32)';

  const navItems: {
    id: string;
    module?: ActiveModule;
    label: string;
    sub: string;
    icon: React.ElementType;
    badge?: number;
    onClick: () => void;
  }[] = [
    {
      id: 'HOME',
      module: 'HOME',
      label: 'Controls',
      sub: `${driveMode} • ${speed > 1 ? `${speed.toFixed(1)} km/h` : 'Parked'}`,
      icon: Car,
      onClick: () => setActiveModule('HOME'),
    },
    {
      id: 'MAPS',
      module: 'MAPS',
      label: 'Location',
      sub: gpsStatus.fix ? `${compassDir(gpsStatus.heading)} • ${gpsStatus.alt}m • ${gpsStatus.sats} SAT` : 'GPS Navigation',
      icon: Navigation,
      onClick: () => setActiveModule('MAPS'),
    },
    {
      id: 'RADIO',
      label: 'FM Radio',
      sub: 'Native Head Unit Tuner',
      icon: Radio,
      onClick: () => {
        showToast('Opening FM Radio');
        CarHardware.launchCarFunction('RADIO');
      },
    },
    {
      id: 'BLUETOOTH',
      label: 'Bluetooth',
      sub: 'Phone Calls & Audio',
      icon: Bluetooth,
      onClick: () => {
        showToast('Opening Bluetooth');
        CarHardware.launchCarFunction('BLUETOOTH');
      },
    },
    {
      id: 'TELEMETRY',
      module: 'TELEMETRY',
      label: 'GPS & Performance',
      sub: `Trip ${tripDistance.toFixed(1)} km • 0–100 & LKR`,
      icon: Gauge,
      onClick: () => setActiveModule('TELEMETRY'),
    },
    {
      id: 'APPS',
      module: 'APPS',
      label: 'Car Apps',
      sub: 'All Android Apps & EQ',
      icon: LayoutGrid,
      onClick: () => setActiveModule('APPS'),
    },
    {
      id: 'VAULT',
      module: 'VAULT',
      label: 'Service & Security',
      sub: vaultAlerts > 0 ? `${vaultAlerts} items need attention` : 'Maintenance & Documents',
      icon: ShieldCheck,
      badge: vaultAlerts,
      onClick: () => setActiveModule('VAULT'),
    },
    {
      id: 'SETTINGS',
      module: 'SETTINGS',
      label: 'System Studio',
      sub: 'GPS Match • Sound • Hardware',
      icon: Settings,
      onClick: () => setActiveModule('SETTINGS'),
    },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none bg-[#06070a] text-[#f4f6fa] flex"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* ==================== LEFT OEM SIDEBAR (EXACT TESLA / LUXURY PROPORTIONS) ==================== */}
      <aside className="relative z-30 w-[290px] h-full shrink-0 bg-[#0c0d11] border-r border-white/[0.06] flex flex-col justify-between px-4 py-5">
        {/* Top Vehicle Title & Live Status */}
        <div className="px-2 pb-4 border-b border-white/[0.06]">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-medium tracking-tight text-white">Allion 240</h1>
            <span className="font-mono text-xs text-white/55">{timeStr}</span>
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center text-xs text-white/65">
              <span
                className={`w-2 h-2 rounded-full mr-2 ${
                  speed > 1 ? 'bg-blue-400' : 'bg-emerald-400'
                }`}
              />
              <span>{speed > 1 ? `Driving • ${gearLabel}` : 'Parked'}</span>
            </div>
            <span className="text-[11px] font-mono text-white/45">
              {simulatorEnabled ? 'SIM' : gpsStatus.fix ? `GPS ${gpsStatus.sats} SAT` : 'GPS'}
            </span>
          </div>
        </div>

        {/* Clean Flat OEM Navigation Menu */}
        <nav className="flex-1 overflow-y-auto py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.module && activeModule === item.module;
            return (
              <button
                key={item.id}
                onClick={item.onClick}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1e2027] text-white'
                    : 'bg-transparent text-white/70 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon
                  size={17}
                  className={`mr-3.5 shrink-0 ${isActive ? 'text-white' : 'text-white/45'}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className={`text-[13px] ${isActive ? 'font-semibold text-white' : 'font-medium'}`}>
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                        {item.badge}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-white/40 truncate mt-0.5">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Minimal Vehicle Plate & Native Media Controls */}
        <div className="pt-3 border-t border-white/[0.06] px-1 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.22em] text-white/40 uppercase">
              NZT240
            </div>
            <div className="text-[11px] font-medium text-white/80 tracking-wide">
              SANKALPA
            </div>
          </div>

          <div className="flex items-center bg-[#15171d] rounded-xl px-2 py-1.5 border border-white/[0.06]">
            <button
              onClick={() => CarHardware.mediaControl('prev')}
              className="p-1 text-white/65 hover:text-white cursor-pointer"
            >
              <SkipBack size={14} />
            </button>
            <button
              onClick={() => {
                setIsPlaying((p) => !p);
                CarHardware.mediaControl('play_pause');
              }}
              className="p-1 mx-1.5 text-white cursor-pointer"
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button
              onClick={() => CarHardware.mediaControl('next')}
              className="p-1 text-white/65 hover:text-white cursor-pointer"
            >
              <SkipForward size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* ==================== RIGHT PANORAMIC OEM STAGE ==================== */}
      <main className="relative flex-1 h-full bg-[#06070a] overflow-hidden flex flex-col">
        {/* HOME / CONTROLS HERO STAGE */}
        {activeModule === 'HOME' && (
          <div className="relative w-full h-full flex flex-col justify-between">
            {/* Optional Live Road Driving Mode OR Seamless Obsidian Studio 3D Car */}
            {roadView ? (
              <div className="absolute inset-0 z-0">
                <CarStage />
                <div
                  style={{
                    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
                    background:
                      'linear-gradient(180deg, rgba(6,7,10,0.72) 0%, rgba(6,7,10,0.05) 28%, rgba(6,7,10,0.05) 72%, rgba(6,7,10,0.88) 100%)',
                  }}
                  className="pointer-events-none"
                />
              </div>
            ) : (
              <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none">
                {/* Ambient Deep Blue Studio Backlight */}
                <div
                  style={{
                    position: 'absolute',
                    width: '76%',
                    height: '62%',
                    background: `radial-gradient(ellipse at 50% 62%, ${ringSoftGlow} 0%, rgba(6,7,10,0) 70%)`,
                  }}
                />

                {/* Hero Allion 240 Container + Elliptical Glowing Floor Ring (Matches Tesla Example) */}
                <div className="relative w-[78%] max-w-[740px] flex items-center justify-center translate-y-2">
                  {/* Glowing Elliptical Floor Ring Under Tires */}
                  <div
                    className="allion-floor-ring"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: '5%',
                      width: '94%',
                      height: '76px',
                      borderRadius: '50%',
                      border: `2px solid ${ringColor}`,
                      boxShadow: `0 0 28px ${ringColor}, inset 0 0 24px ${ringSoftGlow}`,
                    }}
                  />
                  {/* Soft Floor Reflection Glow */}
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: '1%',
                      transform: 'translateX(-50%)',
                      width: '86%',
                      height: '64px',
                      borderRadius: '50%',
                      background: `radial-gradient(ellipse at center, ${ringSoftGlow} 0%, rgba(6,7,10,0) 75%)`,
                    }}
                  />

                  {/* Seamless Edge-Blended Allion 240 Studio Image */}
                  <div className="relative w-full overflow-hidden">
                    <img
                      src="./car/allion-front.png"
                      alt="Toyota Allion 240"
                      decoding="sync"
                      loading="eager"
                      className="w-full h-auto block relative z-10"
                      style={{
                        mixBlendMode: 'lighten',
                        opacity: 0.98,
                      }}
                    />

                    {/* Edge Radial Vignette so photo melts 100% invisibly into #06070a */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0, right: 0, bottom: 0, left: 0,
                        zIndex: 15,
                        background:
                          'radial-gradient(ellipse 68% 64% at 50% 52%, rgba(6,7,10,0) 58%, rgba(6,7,10,0.85) 88%, #06070a 100%)',
                      }}
                    />

                    {/* Interactive Headlight Flash Overlay */}
                    {(flashPulse || headlightsOn) && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            left: '21%',
                            top: '53%',
                            width: flashPulse ? '190px' : '95px',
                            height: flashPulse ? '190px' : '95px',
                            transform: 'translate(-50%, -50%)',
                            zIndex: 20,
                            borderRadius: '50%',
                            background:
                              'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(191,219,254,0.35) 35%, transparent 70%)',
                            transition: 'all 250ms ease-out',
                          }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            left: '48%',
                            top: '53.5%',
                            width: flashPulse ? '210px' : '105px',
                            height: flashPulse ? '210px' : '105px',
                            transform: 'translate(-50%, -50%)',
                            zIndex: 20,
                            borderRadius: '50%',
                            background:
                              'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(191,219,254,0.35) 35%, transparent 70%)',
                            transition: 'all 250ms ease-out',
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TOP BAR INSIDE RIGHT STAGE: Minimal Speed Readout (Left) + Voice/Status (Right) */}
            <div className="relative z-20 flex items-start justify-between px-8 pt-6">
              {/* Ultra-Clean Tesla-Style Decimal Speed Readout */}
              <div>
                <div className="flex items-baseline font-light">
                  <span
                    className={`text-6xl font-light tracking-tight leading-none font-mono ${
                      isOverLimit ? 'text-red-400' : 'text-white'
                    }`}
                  >
                    {speedInt}
                  </span>
                  <span className="text-2xl font-light font-mono text-white/60 leading-none">
                    .{speedDec}
                  </span>
                  <span className="ml-2 text-xs font-medium tracking-[0.22em] text-white/45 uppercase">
                    KM/H
                  </span>
                  <span className="ml-3 px-2 py-0.5 rounded bg-white/10 font-mono text-xs font-semibold text-white">
                    {gearLabel}
                  </span>
                </div>

                {/* Hairline 2px Minimalist RPM Bar */}
                <div className="mt-2.5 w-48 h-[2px] bg-white/10 overflow-hidden rounded-full">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${rpmPct}%`,
                      backgroundColor: rpm > 5600 ? '#ef4444' : '#ffffff',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between w-48 mt-1 text-[10px] font-mono text-white/40">
                  <span>{Math.round(rpm)} RPM</span>
                  <span>LIMIT {speedLimit}</span>
                </div>
              </div>

              {/* Minimal Right Status + Hey Allion Voice Status Pill */}
              <div className="flex items-center">
                <button
                  onClick={toggleWakeWord}
                  className={`flex items-center px-3.5 py-2 rounded-full text-xs mr-3 transition-colors cursor-pointer ${
                    wakeWordEnabled || voiceState === 'LISTENING'
                      ? 'bg-[#1d2330] text-white border border-blue-400/40'
                      : 'bg-[#12141a] text-white/65 border border-white/[0.08]'
                  }`}
                >
                  {voiceState === 'SPEAKING' ? (
                    <Volume2 size={13} className="mr-2 text-blue-400" />
                  ) : voiceState === 'LISTENING' || wakeWordEnabled ? (
                    <Mic size={13} className="mr-2 text-blue-400 animate-pulse" />
                  ) : (
                    <MicOff size={13} className="mr-2 text-white/45" />
                  )}
                  <span className="max-w-[200px] truncate">
                    {heardLive
                      ? `"${heardLive}"`
                      : voiceState === 'LISTENING'
                      ? 'Listening...'
                      : wakeWordEnabled
                      ? 'Say "Hey Allion"'
                      : reply.length < 30
                      ? reply
                      : 'Hey Allion'}
                  </span>
                </button>

                <div className="flex items-center text-white/50 text-xs font-mono">
                  <Compass size={13} className="mr-1.5 text-white/60" />
                  <span className="mr-3">{compassDir(gpsStatus.heading)}</span>
                  <Wifi size={14} className="text-white/65" />
                </div>
              </div>
            </div>

            {/* FLOATING OEM HAIRLINE CALLOUTS OVER THE CAR (Matches Open Frunk / Lock / Open Trunk) */}
            {!roadView && (
              <div className="relative z-20 flex-1 pointer-events-none">
                {/* Left Callout: Drive Mode */}
                <button
                  onClick={cycleDriveMode}
                  style={{ position: 'absolute', left: '19%', top: '12%' }}
                  className="pointer-events-auto flex flex-col items-start text-left group cursor-pointer"
                >
                  <span className="text-[11px] text-white/45 group-hover:text-white/75">Drive Mode</span>
                  <span className="text-sm font-medium text-white tracking-wide">{driveMode}</span>
                  <span className="w-[1px] h-12 bg-gradient-to-b from-white/35 to-transparent mt-1.5 ml-3" />
                </button>

                {/* Top Center Icon Callout: Voice Command */}
                <button
                  onClick={triggerManualListen}
                  style={{ position: 'absolute', left: '52%', top: '6%', transform: 'translateX(-50%)' }}
                  className="pointer-events-auto flex flex-col items-center group cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      voiceState === 'LISTENING'
                        ? 'bg-blue-500 text-white animate-pulse'
                        : 'bg-white/[0.08] text-white/85 group-hover:bg-white/15'
                    }`}
                  >
                    <Mic size={16} />
                  </div>
                  <span className="w-[1px] h-8 bg-gradient-to-b from-white/30 to-transparent mt-1.5" />
                </button>

                {/* Right Callout: Engine Exhaust Sound */}
                <button
                  onClick={cycleEngineSoundProfile}
                  style={{ position: 'absolute', right: '13%', top: '12%' }}
                  className="pointer-events-auto flex flex-col items-end text-right group cursor-pointer"
                >
                  <span className="text-[11px] text-white/45 group-hover:text-white/75">Acoustics</span>
                  <span className="text-sm font-medium text-white tracking-wide">
                    {engineSoundEnabled ? currentSoundName : 'Silent'}
                  </span>
                  <span className="w-[1px] h-12 bg-gradient-to-b from-white/35 to-transparent mt-1.5 mr-3" />
                </button>
              </div>
            )}

            {/* BOTTOM MINIMAL OEM QUICK ACTION BAR (Matches Flash | Honk | Start | Vent) */}
            <div className="relative z-20 pb-6 px-8 flex items-center justify-between">
              <div className="w-24">
                {simulatorEnabled && (
                  <input
                    type="range"
                    min={0}
                    max={160}
                    value={targetSpeed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="oem-slider w-24"
                    title="Demo Speed"
                  />
                )}
              </div>

              <div className="flex items-center space-x-10">
                <button
                  onClick={handleFlashLights}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <Lightbulb size={20} className={headlightsOn ? 'text-white' : 'text-white/60'} />
                  <span className="text-[11px] text-white/55 mt-1.5">Flash</span>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('RADIO')}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <Radio size={20} className="text-white/75" />
                  <span className="text-[11px] text-white/55 mt-1.5">Radio</span>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <Sliders size={20} className="text-white/75" />
                  <span className="text-[11px] text-white/55 mt-1.5">DSP EQ</span>
                </button>

                <button
                  onClick={() => setRoadView((r) => !r)}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <Eye size={20} className={roadView ? 'text-blue-400' : 'text-white/75'} />
                  <span className="text-[11px] text-white/55 mt-1.5">
                    {roadView ? 'Studio' : 'Road'}
                  </span>
                </button>

                <button
                  onClick={toggleRain}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <CloudRain size={20} className={isRaining ? 'text-blue-400' : 'text-white/65'} />
                  <span className="text-[11px] text-white/55 mt-1.5">Rain</span>
                </button>

                <button
                  onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                  className="flex flex-col items-center text-white/75 hover:text-white active:scale-95 cursor-pointer"
                >
                  <Moon size={20} className={antiGlareDimmer ? 'text-blue-400' : 'text-white/65'} />
                  <span className="text-[11px] text-white/55 mt-1.5">Night</span>
                </button>
              </div>

              <div className="w-24 flex justify-end">
                {simulatorEnabled && (
                  <button
                    onClick={() => setSpeed(0)}
                    className="text-[11px] font-medium text-white/45 hover:text-white cursor-pointer"
                  >
                    Stop
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* INTEGRATED FULL-STAGE SUB-MODULES (NO AWKWARD FLOATING POPUPS) */}
        {activeModule !== 'HOME' && (
          <div className="relative w-full h-full p-6 overflow-y-auto bg-[#08090d]">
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
                <div className="max-w-2xl mx-auto">
                  <MaintenanceVault />
                </div>
              )}
              {activeModule === 'APPS' && <AppDrawerPanel />}
              {activeModule === 'MAPS' && <NavHubPanel />}
            </Suspense>
          </div>
        )}
      </main>

      {/* Subtle Anti-Glare Night Layer */}
      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/40" />
      )}

      {/* Overspeed Subtle Red Edge Pulse */}
      {isOverLimit && (
        <div
          className="absolute inset-0 z-40 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 55px rgba(239, 68, 68, 0.55)' }}
        />
      )}

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-[#1a1d24] border border-white/10 text-xs font-medium text-white">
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