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

// Full-Width Panoramic Luxury Dual-Wing Cluster (Layered BETWEEN Showroom Background and Car!)
const PanoramicClusterBackdrop: React.FC<{
  speed: number;
  displaySpeed: number;
  speedUnit: 'KMH' | 'MPH';
  rpm: number;
  gear: number;
  gearLabel: string;
  tripDistance: number;
  isOverLimit: boolean;
  accent: string;
  gpsLocked: boolean;
  sats: number;
}> = ({
  speed,
  displaySpeed,
  speedUnit,
  rpm,
  gear,
  gearLabel,
  tripDistance,
  isOverLimit,
  accent,
  gpsLocked,
  sats,
}) => {
  const cx = 380;
  const cy = 358;
  const rOuter = 306;
  const rTrack = 294;
  const rInner = 282;
  const rLabel = 256;

  // Left Wing: Speedometer (0 - 180 km/h) spanning -168deg -> -112deg
  const spdStart = -168;
  const spdEnd = -112;
  const spdRatio = Math.max(0, Math.min(1, speed / 180));
  const spdActiveDeg = spdStart + spdRatio * (spdEnd - spdStart);

  // Right Wing: Tachometer (0 - 7000 RPM) spanning -12deg -> -68deg
  const rpmStart = -12;
  const rpmEnd = -68;
  const rpmRatio = Math.max(0.03, Math.min(1, rpm / 7000));
  const rpmActiveDeg = rpmStart + rpmRatio * (rpmEnd - rpmStart);

  const pt = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcPath = (r: number, a1: number, a2: number, sweep: 0 | 1) => {
    const p1 = pt(r, a1);
    const p2 = pt(r, a2);
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 0 ${sweep} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  };

  const speedTicks = Array.from({ length: 37 }).map((_, i) => {
    const frac = i / 36;
    const deg = spdStart + frac * (spdEnd - spdStart);
    const isMajor = i % 6 === 0; // 0, 30, 60, 90, 120, 150, 180
    const p1 = pt(isMajor ? rInner - 6 : rInner, deg);
    const p2 = pt(rOuter, deg);
    const lbl = pt(rLabel, deg);
    const val = i * 5;
    const isLit = frac <= spdRatio + 0.005;
    return (
      <g key={`s-${i}`}>
        <line
          x1={p1.x}
          y1={p1.y}
          x2={p2.x}
          y2={p2.y}
          stroke={isLit ? (isOverLimit ? '#FF453A' : accent) : 'rgba(255,255,255,0.28)'}
          strokeWidth={isMajor ? 2.2 : 1.1}
          strokeLinecap="round"
        />
        {isMajor && (
          <text
            x={lbl.x}
            y={lbl.y + 4}
            textAnchor="middle"
            fill={isLit ? '#FFFFFF' : 'rgba(255,255,255,0.52)'}
            fontSize="11.5"
            fontWeight="600"
            fontFamily="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
          >
            {val}
          </text>
        )}
      </g>
    );
  });

  const rpmTicks = Array.from({ length: 29 }).map((_, i) => {
    const frac = i / 28;
    const deg = rpmStart + frac * (rpmEnd - rpmStart);
    const isMajor = i % 4 === 0; // 0, 1, 2, 3, 4, 5, 6, 7
    const isRed = i >= 23;
    const p1 = pt(isMajor ? rInner - 6 : rInner, deg);
    const p2 = pt(rOuter, deg);
    const lbl = pt(rLabel, deg);
    const isLit = frac <= rpmRatio + 0.005;
    return (
      <g key={`r-${i}`}>
        <line
          x1={p1.x}
          y1={p1.y}
          x2={p2.x}
          y2={p2.y}
          stroke={
            isLit
              ? isRed
                ? '#FF453A'
                : accent
              : isRed
              ? 'rgba(255,69,58,0.42)'
              : 'rgba(255,255,255,0.28)'
          }
          strokeWidth={isMajor ? 2.2 : 1.1}
          strokeLinecap="round"
        />
        {isMajor && (
          <text
            x={lbl.x}
            y={lbl.y + 4}
            textAnchor="middle"
            fill={isRed ? '#FF6961' : isLit ? '#FFFFFF' : 'rgba(255,255,255,0.52)'}
            fontSize="11.5"
            fontWeight="600"
            fontFamily="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
          >
            {i / 4}
          </text>
        )}
      </g>
    );
  });

  const [speedInt, speedDec] = displaySpeed.toFixed(1).split('.');
  const spdStroke = isOverLimit ? '#FF453A' : accent;
  const rpmStroke = rpm > 5600 ? '#FF453A' : accent;

  return (
    <div className="absolute inset-x-0 top-2 z-[6] pointer-events-none flex flex-col items-center">
      {/* Sweeping Panoramic Dual-Wing SVG Arch Behind the Car */}
      <svg
        viewBox="0 0 760 365"
        className="w-full max-w-[760px] h-auto overflow-visible"
      >
        <defs>
          <filter id="panoGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="haloArchGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.03)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.16)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.03)" />
          </linearGradient>
        </defs>

        {/* Subtle Architectural Connecting Halo Behind Car Roof */}
        <path
          d={arcPath(rOuter + 8, -168, -12, 1)}
          fill="none"
          stroke="url(#haloArchGrad)"
          strokeWidth="1.2"
        />
        <path
          d={arcPath(rInner - 12, -168, -12, 1)}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="3 6"
        />

        {/* Background Track Arcs */}
        <path d={arcPath(rTrack, spdStart, spdEnd, 1)} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="6" strokeLinecap="round" />
        <path d={arcPath(rTrack, rpmStart, rpmEnd, 0)} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="6" strokeLinecap="round" />

        {/* Active Glowing Speed Arc (Left Wing) */}
        {spdRatio > 0.005 && (
          <path
            d={arcPath(rTrack, spdStart, spdActiveDeg, 1)}
            fill="none"
            stroke={spdStroke}
            strokeWidth="6"
            strokeLinecap="round"
            filter="url(#panoGlow)"
          />
        )}

        {/* Active Glowing RPM Arc (Right Wing) */}
        <path
          d={arcPath(rTrack, rpmStart, rpmActiveDeg, 0)}
          fill="none"
          stroke={rpmStroke}
          strokeWidth="6"
          strokeLinecap="round"
          filter="url(#panoGlow)"
        />

        {/* Precision Ticks & Numbers */}
        {speedTicks}
        {rpmTicks}

        {/* Wing Captions */}
        <text
          x="132"
          y="302"
          fill="rgba(255,255,255,0.45)"
          fontSize="10"
          fontWeight="600"
          letterSpacing="2"
          fontFamily="-apple-system, Inter, sans-serif"
        >
          {speedUnit === 'MPH' ? 'MPH' : 'KM/H'}
        </text>
        <text
          x="592"
          y="302"
          fill="rgba(255,255,255,0.45)"
          fontSize="10"
          fontWeight="600"
          letterSpacing="2"
          fontFamily="-apple-system, Inter, sans-serif"
        >
          x1000 RPM
        </text>
      </svg>

      {/* Center Precision Digital Readout Nested Cleanly Inside the Top Arch Above the Car Roof */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
        <div
          className="flex items-baseline"
          style={{ textShadow: '0 6px 26px rgba(0,0,0,0.85)' }}
        >
          <span
            className={`text-[76px] font-light tracking-tight leading-none tabular-nums ${
              isOverLimit ? 'text-[#FF453A]' : 'text-white'
            }`}
          >
            {speedInt}
          </span>
          <span className="text-4xl font-light tabular-nums text-white/85 leading-none">
            .{speedDec}
          </span>
          <span className="ml-2 text-sm font-medium text-white/65 uppercase">
            {speedUnit === 'MPH' ? 'mph' : 'km/h'}
          </span>
        </div>

        {/* Integrated Telemetry Strip: PRND • RPM • TRIP • GPS */}
        <div className="mt-2 px-4 py-1.5 rounded-full bg-[#11141c]/80 border border-white/15 flex items-center space-x-3.5 text-xs tabular-nums">
          <div className="flex items-center space-x-2 font-semibold tracking-wider">
            {(['P', 'R', 'N', gear > 0 ? gearLabel : 'D'] as string[]).map((g) => {
              const isCur = (g === 'P' && gear === 0) || (g.startsWith('D') && gear > 0);
              return (
                <span
                  key={g}
                  className={isCur ? 'font-bold' : 'text-white/35'}
                  style={isCur ? { color: accent } : undefined}
                >
                  {g}
                </span>
              );
            })}
          </div>

          <span className="text-white/20">|</span>
          <span className="text-white/90 font-medium">{Math.round(rpm).toLocaleString()} RPM</span>

          <span className="text-white/20">|</span>
          <span className="text-white/75">TRIP {tripDistance.toFixed(1)} km</span>

          <span className="text-white/20">|</span>
          <span className={gpsLocked ? 'text-[#30D158] font-semibold' : 'text-white/55'}>
            {gpsLocked ? `GPS ${sats}S` : 'GPS'}
          </span>
        </div>
      </div>
    </div>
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
    tripDistance,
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
            {/* ========== CENTER-LEFT (7 COLS): 3-LAYER LUXURY SHOWROOM + PANORAMIC CLUSTER + CAR ========== */}
            <section
              className="col-span-7 h-full relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.1]"
              style={{ background: getStudioBackgroundCss(prefs.studioTone) }}
            >
              {/* LAYER 1 (z-0): LUXURY ARCHITECTURAL SHOWROOM BACKGROUND */}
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
                      style={{ filter: 'brightness(0.80) contrast(1.06)' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background:
                          'linear-gradient(180deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.52) 32%, rgba(6,8,12,0.08) 58%, rgba(6,8,12,0.18) 84%, rgba(6,8,12,0.75) 100%)',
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

              {/* LAYER 2 (z-[6]): FULL-WIDTH PANORAMIC DUAL-WING METER BEHIND THE CAR */}
              <PanoramicClusterBackdrop
                speed={speed}
                displaySpeed={displaySpeed}
                speedUnit={prefs.speedUnit}
                rpm={rpm}
                gear={gear}
                gearLabel={gearLabel}
                tripDistance={tripDistance}
                isOverLimit={isOverLimit}
                accent={accentHex}
                gpsLocked={gpsSats.fix}
                sats={gpsSats.sats}
              />

              {/* TOP CORNERS (z-30): ALLION BADGE (LEFT) & DRIVE MODE PILL (RIGHT) */}
              <div className="relative z-30 px-4 pt-3.5 flex items-center justify-between">
                <div className="px-3 py-1 rounded-full bg-[#14171f]/80 border border-white/10 text-[10px] font-semibold tracking-[0.22em] text-white/70 uppercase">
                  ALLION 240 • NZT240
                </div>

                <div className="flex items-center p-1 rounded-[13px] bg-[#1C1C1E]/90 border border-white/15">
                  {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((m) => {
                    const active = driveMode === m;
                    return (
                      <button
                        key={m}
                        onClick={() => executeCommand(`${m} mode`)}
                        className="px-3 py-1 rounded-[9px] text-[11px] font-semibold tracking-wide uppercase cursor-pointer transition-all"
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

              {/* LAYER 3 (z-20): PLANTED TRANSPARENT ALLION 240 IN FRONT OF THE PANORAMIC METER */}
              <div className="relative z-20 flex-1 flex items-end justify-center pointer-events-none">
                <div className="relative w-[92%] max-w-[700px] translate-y-6">
                  {/* Layer 1: Wide Soft Showroom Ambient Shadow (-6deg) */}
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
                  {/* Layer 2: Tight Contact Shadow Under Tires */}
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

              {/* BOTTOM APPLE CONTROL PILLS (z-30) */}
              <div className="relative z-30 pb-3.5 px-4 flex items-center justify-center">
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
                      max={180}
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

            {/* ========== RIGHT SIDE (5 COLS): FIXED LIVE OFFLINE GPS MAP + APPLE MEDIA + TILES ========== */}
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