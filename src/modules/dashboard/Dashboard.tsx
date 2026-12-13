import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Clock,
  CloudRain,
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
  Volume1,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  useCarStore,
  type ActiveModule,
  type DriveMode,
} from '../../core/store/useCarStore';
import { useGpsSpeed } from '../../core/sensors/useGpsSpeed';
import { useVoiceAssistant } from '../../core/voice/useVoiceAssistant';
import { CarHardware } from '../../core/native/carHardware';
import { OfficialAppLogo } from '../../core/ui/OfficialAppLogos';
import { LiveOfflineMap } from '../map/LiveOfflineMap';
import { getVaultAlertCount } from '../vault/MaintenanceVault';
import {
  getAccentHex,
  getApplePrefs,
  getStudioBackgroundCss,
  type ApplePrefs,
} from '../../core/ui/applePrefs';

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

const CurvedRpmArc: React.FC<{ rpm: number; accent: string }> = ({ rpm, accent }) => {
  const ratio = Math.max(0.03, Math.min(1, rpm / 7000));
  const totalTicks = 29;
  const activeTicks = Math.max(1, Math.round(ratio * totalTicks));
  const cx = 105;
  const cy = 122;
  const rInner = 90;
  const rOuter = 102;
  const startDeg = -132;
  const endDeg = -48;

  const ticks = Array.from({ length: totalTicks }).map((_, i) => {
    const frac = i / (totalTicks - 1);
    const deg = startDeg + frac * (endDeg - startDeg);
    const rad = (deg * Math.PI) / 180;
    const isMajor = i % 4 === 0;
    const r1 = isMajor ? rInner - 3 : rInner;
    const x1 = cx + r1 * Math.cos(rad);
    const y1 = cy + r1 * Math.sin(rad);
    const x2 = cx + rOuter * Math.cos(rad);
    const y2 = cy + rOuter * Math.sin(rad);
    const isRed = i >= 24;
    const isLit = i < activeTicks;
    const color = isLit
      ? isRed
        ? '#FF453A'
        : accent
      : isRed
      ? 'rgba(255,69,58,0.38)'
      : 'rgba(255,255,255,0.32)';
    return (
      <line
        key={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={isMajor ? 1.8 : 1.1}
        strokeLinecap="round"
      />
    );
  });

  const rArc = rInner - 5;
  const activeEndDeg = startDeg + ratio * (endDeg - startDeg);
  const pStart = {
    x: cx + rArc * Math.cos((startDeg * Math.PI) / 180),
    y: cy + rArc * Math.sin((startDeg * Math.PI) / 180),
  };
  const pEnd = {
    x: cx + rArc * Math.cos((activeEndDeg * Math.PI) / 180),
    y: cy + rArc * Math.sin((activeEndDeg * Math.PI) / 180),
  };

  return (
    <svg width="210" height="58" viewBox="0 0 210 58" className="overflow-visible">
      <defs>
        <filter id="rpmGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {ticks}
      <path
        d={`M ${pStart.x} ${pStart.y} A ${rArc} ${rArc} 0 0 1 ${pEnd.x} ${pEnd.y}`}
        fill="none"
        stroke={rpm > 5600 ? '#FF453A' : accent}
        strokeWidth="3"
        strokeLinecap="round"
        filter="url(#rpmGlow)"
      />
    </svg>
  );
};

export const Dashboard: React.FC = () => {
  useGpsSpeed();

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
    setSpeed,
    toggleRain,
    toggleHeadlights,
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

  const [prefs, setPrefs] = useState<ApplePrefs>(() => getApplePrefs());
  const [bgImgError, setBgImgError] = useState(false);
  const [now, setNow] = useState(new Date());
  const [isPlaying, setIsPlaying] = useState(true);
  const [volumePct, setVolumePct] = useState(72);
  const [standbyClock, setStandbyClock] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [vaultAlerts, setVaultAlerts] = useState(0);
  const [gpsSats, setGpsSats] = useState({ sats: 0, fix: false });

  useEffect(() => {
    const syncPrefs = () => setPrefs(getApplePrefs());
    window.addEventListener('allion-prefs-changed', syncPrefs);
    CarHardware.getSystemStats().then((s) => setVolumePct(s.volumePct));
    return () => window.removeEventListener('allion-prefs-changed', syncPrefs);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      const g = (window as any).__allionGps;
      if (g && g.hasFix) {
        setGpsSats({ sats: g.satellitesUsed || 0, fix: true });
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
      CarHardware.mediaControl('play_pause');
      setIsPlaying((p) => !p);
      showToast('Media Toggled');
    }
  };

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const isOverLimit = speed > speedLimit;
  const gearLabel = gear === 0 ? 'P' : `D${gear}`;
  const displaySpeed = prefs.speedUnit === 'MPH' ? speed * 0.621371 : speed;
  const [speedInt, speedDec] = displaySpeed.toFixed(1).split('.');

  const baseAccent = getAccentHex(prefs.accent);
  const accentHex =
    isOverLimit || driveMode === 'SPORT'
      ? '#FF453A'
      : driveMode === 'ECO'
      ? '#30D158'
      : baseAccent;

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, label: 'Vehicle' },
    { id: 'MAPS', icon: Navigation, label: 'Maps' },
    { id: 'APPS', icon: LayoutGrid, label: 'Apps' },
    { id: 'TELEMETRY', icon: Gauge, label: 'GPS Intel' },
    { id: 'VAULT', icon: ShieldCheck, label: 'Service', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, label: 'Settings' },
  ];

  const eqHeights = [35, 70, 48, 92, 60, 82, 42, 95, 58, 76, 40, 64, 30, 50, 26, 38];
  const useShowroomPhoto = prefs.studioTone === 'SHOWROOM_PHOTO' && !bgImgError;

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none bg-[#000000] text-[#F5F5F7] flex p-3.5"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* ==================== 1. APPLE CARPLAY VERTICAL DOCK (70px) ==================== */}
      <aside className="relative z-30 w-[70px] h-full shrink-0 apple-dock rounded-[24px] flex flex-col items-center justify-between py-4 mr-3.5">
        <div className="flex flex-col items-center">
          <span className="text-[15px] font-semibold tracking-tight tabular-nums text-white">
            {timeStr}
          </span>
          <div className="flex items-center mt-1.5 text-white/60">
            <Wifi size={12} className="mr-1" />
            <span className="text-[9px] font-medium tabular-nums">
              {simulatorEnabled ? 'SIM' : gpsSats.fix ? `${gpsSats.sats}S` : 'GPS'}
            </span>
          </div>
        </div>

        <nav className="flex flex-col items-center space-y-1.5">
          {dockItems.map(({ id, icon: Icon, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                title={label}
                className="relative w-11 h-11 rounded-[14px] flex items-center justify-center cursor-pointer transition-all"
                style={
                  active
                    ? {
                        backgroundColor: `${accentHex}2A`,
                        border: `1px solid ${accentHex}99`,
                        color: accentHex,
                      }
                    : { color: 'rgba(255,255,255,0.55)' }
                }
              >
                <Icon size={19} strokeWidth={active ? 2 : 1.6} />
                {badge && badge > 0 ? (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF453A]" />
                ) : null}
              </button>
            );
          })}

          {/* Official Apple CarPlay Launcher */}
          <button
            onClick={async () => {
              const ok = await CarHardware.launchCarFunction('CARPLAY');
              if (!ok) showToast('Bind ZLink/CarPlay in Settings → CarPlay & Links');
            }}
            title="Apple CarPlay"
            className="w-11 h-11 rounded-[14px] flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.14] active:scale-95 transition-all cursor-pointer"
          >
            <OfficialAppLogo id="carplay" size={26} />
          </button>
        </nav>

        <button
          onClick={triggerManualListen}
          title="Hey Allion Voice"
          className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-all ${
            voiceState === 'LISTENING' ? 'animate-pulse' : ''
          }`}
          style={{
            background:
              voiceState === 'LISTENING'
                ? accentHex
                : 'linear-gradient(180deg, #2C2C2E 0%, #1C1C1E 100%)',
            border: `1px solid ${wakeWordEnabled || voiceState === 'LISTENING' ? accentHex : 'rgba(255,255,255,0.16)'}`,
            color: voiceState === 'LISTENING' ? '#000000' : '#FFFFFF',
          }}
        >
          <Mic size={18} strokeWidth={1.8} />
        </button>
      </aside>

      {/* ==================== 2. MAIN WORKSPACE ==================== */}
      <main className="relative flex-1 h-full overflow-hidden flex">
        {activeModule === 'HOME' ? (
          <div className="w-full h-full grid grid-cols-12 gap-4 overflow-hidden">
            {/* ========== CENTER-LEFT (7 COLS): LUXURY ARCHITECTURAL SHOWROOM STAGE ========== */}
            <section
              className="col-span-7 h-full relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.1]"
              style={{ background: getStudioBackgroundCss(prefs.studioTone) }}
            >
              {/* Luxury Showroom Architectural Background Photo OR Studio Gradient */}
              <div className="absolute inset-0 z-0 pointer-events-none">
                {useShowroomPhoto ? (
                  <>
                    <img
                      src="./car/showroom-bg.jpg"
                      alt="Luxury Showroom"
                      decoding="sync"
                      loading="eager"
                      onError={() => setBgImgError(true)}
                      className="w-full h-full object-cover object-center block"
                      style={{ filter: 'brightness(0.84) contrast(1.06)' }}
                    />
                    {/* Top readability vignette so white Speedometer & RPM Arc pop over ceiling light */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background:
                          'linear-gradient(180deg, rgba(8,10,14,0.82) 0%, rgba(8,10,14,0.42) 28%, rgba(8,10,14,0.06) 54%, rgba(8,10,14,0.18) 82%, rgba(6,8,12,0.72) 100%)',
                      }}
                    />
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        position: 'absolute',
                        top: '-6%',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '82%',
                        height: '44%',
                        background:
                          'radial-gradient(ellipse at 50% 18%, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 70%)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '58%',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(200,212,230,0.04) 26%, rgba(10,12,18,0.52) 100%)',
                        borderTop: '1px solid rgba(255,255,255,0.1)',
                      }}
                    />
                  </>
                )}
              </div>

              {/* TOP-LEFT APPLE INSTRUMENT CLUSTER + TOP-RIGHT SEGMENTED PILL */}
              <div className="relative z-20 px-5 pt-4 flex items-start justify-between">
                <div>
                  <div className="flex items-baseline" style={{ textShadow: '0 4px 18px rgba(0,0,0,0.65)' }}>
                    <span
                      className={`text-[74px] font-light tracking-tight leading-none tabular-nums ${
                        isOverLimit ? 'text-[#FF453A]' : 'text-white'
                      }`}
                    >
                      {speedInt}
                    </span>
                    <span className="text-4xl font-light tabular-nums text-white/85 leading-none">
                      .{speedDec}
                    </span>
                    <span className="ml-2.5 text-sm font-medium text-white/65">
                      {prefs.speedUnit === 'MPH' ? 'mph' : 'km/h'}
                    </span>
                  </div>

                  <div className="mt-1 flex items-end">
                    <div className="flex flex-col items-center">
                      <CurvedRpmArc rpm={rpm} accent={accentHex} />
                      <div className="-mt-4 text-xs font-medium tabular-nums text-white/90">
                        {Math.round(rpm).toLocaleString()}{' '}
                        <span className="text-white/55 text-[11px]">RPM</span>
                      </div>
                    </div>

                    <div className="ml-6 mb-0.5 flex items-center space-x-3 text-sm font-semibold tracking-widest">
                      {(['P', 'R', 'N', gear > 0 ? gearLabel : 'D'] as string[]).map((g) => {
                        const isCur = (g === 'P' && gear === 0) || (g.startsWith('D') && gear > 0);
                        return (
                          <span
                            key={g}
                            className={isCur ? 'font-bold' : 'text-white/40'}
                            style={isCur ? { color: accentHex } : undefined}
                          >
                            {g}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center p-1 rounded-[14px] bg-[#1C1C1E]/90 border border-white/15">
                  {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((m) => {
                    const active = driveMode === m;
                    return (
                      <button
                        key={m}
                        onClick={() => executeCommand(`${m} mode`)}
                        className="px-4 py-1.5 rounded-[10px] text-xs font-semibold tracking-wide uppercase cursor-pointer transition-all"
                        style={
                          active
                            ? { backgroundColor: accentHex, color: prefs.accent === 'WHITE' ? '#000' : '#FFF' }
                            : { color: 'rgba(255,255,255,0.6)' }
                        }
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CENTER HERO: PLANTED TRANSPARENT ALLION 240 ON SHOWROOM CONCRETE FLOOR */}
              <div className="relative z-10 flex-1 flex items-end justify-center pointer-events-none">
                <div className="relative w-[96%] max-w-[740px] translate-y-6">
                  {/* Layer 1: Wide Soft Showroom Ambient Shadow (-6deg to match 3/4 stance) */}
                  <div
                    style={{
                      position: 'absolute',
                      left: '51%',
                      bottom: '13%',
                      transform: 'translateX(-50%) rotate(-6deg)',
                      width: '86%',
                      height: '46px',
                      borderRadius: '50%',
                      background:
                        'radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.52) 50%, rgba(0,0,0,0) 78%)',
                    }}
                  />
                  {/* Layer 2: Deep Tight Contact Shadow Directly Under Tires & Chassis */}
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: '15%',
                      transform: 'translateX(-50%) rotate(-6deg)',
                      width: '78%',
                      height: '24px',
                      borderRadius: '50%',
                      background:
                        'radial-gradient(ellipse at center, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.78) 58%, rgba(0,0,0,0) 82%)',
                    }}
                  />

                  <img
                    src="./car/allion-front.png"
                    alt="Toyota Allion 240"
                    decoding="sync"
                    loading="eager"
                    className="w-full h-auto object-contain block relative z-10"
                  />

                  {headlightsOn && (
                    <>
                      <div
                        style={{
                          position: 'absolute', left: '12%', top: '52%', width: '135px', height: '135px',
                          transform: 'translate(-50%, -50%)', borderRadius: '50%', zIndex: 20,
                          background: 'radial-gradient(circle, rgba(255,255,255,0.94) 0%, rgba(230,190,130,0.34) 38%, transparent 72%)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute', left: '46%', top: '53%', width: '150px', height: '150px',
                          transform: 'translate(-50%, -50%)', borderRadius: '50%', zIndex: 20,
                          background: 'radial-gradient(circle, rgba(255,255,255,0.94) 0%, rgba(230,190,130,0.34) 38%, transparent 72%)',
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* BOTTOM APPLE CONTROL PILLS */}
              <div className="relative z-20 pb-3.5 px-4 flex items-center justify-center">
                <div className="flex items-center space-x-2.5">
                  <button
                    onClick={toggleHeadlights}
                    className="apple-pill px-4 py-2 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={headlightsOn ? { borderColor: accentHex, color: accentHex } : { color: '#F5F5F7' }}
                  >
                    <Lightbulb size={14} strokeWidth={1.8} className="mr-1.5" />
                    <span>Lights</span>
                  </button>

                  <button
                    onClick={toggleRain}
                    className="apple-pill px-4 py-2 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={isRaining ? { borderColor: accentHex, color: accentHex } : { color: '#F5F5F7' }}
                  >
                    <CloudRain size={14} strokeWidth={1.8} className="mr-1.5" />
                    <span>Rain</span>
                  </button>

                  <button
                    onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                    className="apple-pill px-4 py-2 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={antiGlareDimmer ? { borderColor: accentHex, color: accentHex } : { color: '#F5F5F7' }}
                  >
                    <Moon size={14} strokeWidth={1.8} className="mr-1.5" />
                    <span>Dim</span>
                  </button>

                  <button
                    onClick={() => setStandbyClock(true)}
                    className="apple-pill px-4 py-2 rounded-full text-xs font-medium text-white/90 flex items-center cursor-pointer"
                  >
                    <Clock size={14} strokeWidth={1.8} className="mr-1.5" />
                    <span>Standby</span>
                  </button>
                </div>

                {simulatorEnabled && (
                  <div className="absolute right-3 bottom-3.5 flex items-center bg-[#1C1C1E]/90 border border-white/10 rounded-full px-3 py-1.5">
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={targetSpeed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="apple-slider w-20 mr-2"
                    />
                    <button
                      onClick={() => setSpeed(0)}
                      className="text-[10px] font-semibold text-white/70 hover:text-white cursor-pointer"
                    >
                      0
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* ========== RIGHT SIDE (5 COLS): LIVE OFFLINE GPS MAP + APPLE MEDIA + HARDWARE TILES ========== */}
            <section className="col-span-5 h-full flex flex-col space-y-3.5 overflow-hidden">
              <LiveOfflineMap
                speedLimit={speedLimit}
                onOpenMaps={() => CarHardware.launchCarFunction('MAPS')}
                onOpenTelemetry={() => setActiveModule('TELEMETRY')}
              />

              <div className="apple-card rounded-[24px] p-4 flex flex-col justify-between h-[33%]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center min-w-0">
                    <div
                      className="w-12 h-12 rounded-xl shrink-0 mr-3.5 border border-white/10 flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${accentHex}66 0%, #2C2C2E 100%)`,
                      }}
                    >
                      <div className="w-5 h-5 rounded-full border border-white/40 flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full bg-white" />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-white/50">Now Playing</div>
                      <div className="text-base font-semibold tracking-tight text-white truncate">
                        Bluetooth Audio
                      </div>
                      <div className="flex items-end space-x-1 h-3 mt-1">
                        {eqHeights.map((h, i) => (
                          <div
                            key={i}
                            className={isPlaying ? 'w-[2px] rounded-full eq-bar' : 'w-[2px] rounded-full'}
                            style={{
                              height: isPlaying ? `${h}%` : '22%',
                              backgroundColor: i < 10 ? accentHex : 'rgba(255,255,255,0.22)',
                              animationDelay: `${(i % 5) * 0.14}s`,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={() => CarHardware.launchCarFunction('YOUTUBE')}
                      title="YouTube"
                      className="p-1.5 rounded-xl bg-[#2C2C2E] hover:bg-[#3A3A3C] active:scale-95 cursor-pointer"
                    >
                      <OfficialAppLogo id="youtube" size={24} />
                    </button>
                    <button
                      onClick={() => CarHardware.launchCarFunction('SPOTIFY')}
                      title="Spotify"
                      className="p-1.5 rounded-xl bg-[#2C2C2E] hover:bg-[#3A3A3C] active:scale-95 cursor-pointer"
                    >
                      <OfficialAppLogo id="spotify" size={24} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-center space-x-7 my-0.5">
                  <button
                    onClick={() => CarHardware.mediaControl('prev')}
                    className="text-white/80 hover:text-white active:scale-90 cursor-pointer"
                  >
                    <SkipBack size={18} fill="currentColor" />
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying((p) => !p);
                      CarHardware.mediaControl('play_pause');
                    }}
                    className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-lg active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                  </button>
                  <button
                    onClick={() => CarHardware.mediaControl('next')}
                    className="text-white/80 hover:text-white active:scale-90 cursor-pointer"
                  >
                    <SkipForward size={18} fill="currentColor" />
                  </button>
                </div>

                <div className="flex items-center">
                  <Volume1 size={14} className="text-white/50 mr-2.5 shrink-0" />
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
                    className="apple-slider flex-1"
                    style={{
                      background: `linear-gradient(90deg, ${accentHex} ${volumePct}%, rgba(255,255,255,0.18) ${volumePct}%)`,
                    }}
                  />
                  <Volume2 size={14} className="text-white/60 ml-2.5 shrink-0" />
                </div>
              </div>

              <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-3 min-h-0">
                <button
                  onClick={() => CarHardware.launchCarFunction('RADIO')}
                  className="apple-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <span className="mr-3 shrink-0"><OfficialAppLogo id="radio" size={32} /></span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">FM Radio</div>
                    <div className="text-[11px] text-white/50 truncate">Head Unit Tuner</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
                  className="apple-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <span className="mr-3 shrink-0"><OfficialAppLogo id="bluetooth" size={32} /></span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">Bluetooth</div>
                    <div className="text-[11px] text-white/50 truncate">Phone & Audio</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                  className="apple-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <span className="mr-3 shrink-0"><OfficialAppLogo id="equalizer" size={32} /></span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">DSP EQ</div>
                    <div className="text-[11px] text-white/50 truncate">Sound Stage</div>
                  </div>
                </button>

                <button
                  onClick={toggleWakeWord}
                  className="apple-tile rounded-[20px] px-4 py-3 flex items-center text-left relative cursor-pointer"
                  style={
                    wakeWordEnabled || voiceState === 'LISTENING'
                      ? { borderColor: `${accentHex}99` }
                      : undefined
                  }
                >
                  <span
                    className={`absolute top-3 right-3 w-2.5 h-2.5 rounded-full ${
                      voiceState === 'LISTENING' || wakeWordEnabled ? 'animate-pulse' : ''
                    }`}
                    style={{
                      backgroundColor:
                        voiceState === 'LISTENING' || wakeWordEnabled ? '#34C759' : 'rgba(255,255,255,0.22)',
                    }}
                  />
                  <div
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center mr-3 shrink-0"
                    style={{ backgroundColor: `${accentHex}26`, color: accentHex }}
                  >
                    <Mic size={17} strokeWidth={2} />
                  </div>
                  <div className="min-w-0 pr-3">
                    <div className="text-sm font-semibold text-white truncate">Hey Allion</div>
                    <div className="text-[11px] text-white/50 truncate">
                      {heardLive ? `"${heardLive}"` : reply}
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="relative w-full h-full overflow-y-auto">
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs text-white/50">
                  Loading...
                </div>
              }
            >
              {activeModule === 'SETTINGS' ? (
                <SystemStudioPanel />
              ) : (
                <div className="w-full h-full p-6 overflow-y-auto apple-card rounded-[26px]">
                  {activeModule === 'TELEMETRY' && <GpsIntelligencePanel />}
                  {activeModule === 'VAULT' && (
                    <div className="max-w-3xl mx-auto">
                      <MaintenanceVault />
                    </div>
                  )}
                  {activeModule === 'APPS' && <AppDrawerPanel />}
                  {activeModule === 'MAPS' && <NavHubPanel />}
                </div>
              )}
            </Suspense>
          </div>
        )}
      </main>

      {standbyClock && (
        <div
          onClick={() => setStandbyClock(false)}
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9000 }}
          className="bg-black text-white flex flex-col items-center justify-center cursor-pointer"
        >
          <div className="text-[11px] tracking-[0.42em] text-white/45 uppercase mb-3">
            ALLION OS • WRYVIX
          </div>
          <div className="text-8xl font-light tabular-nums text-white">{timeStr}</div>
          <div className="text-xs text-white/35 mt-8">Tap anywhere to wake</div>
        </div>
      )}

      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/45" />
      )}

      {isOverLimit && (
        <div
          className="absolute inset-0 z-40 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 48px rgba(255, 69, 58, 0.55)' }}
        />
      )}

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-white shadow-2xl">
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