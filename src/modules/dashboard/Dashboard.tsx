import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bluetooth,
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
  Radio,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sliders,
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

// Sculpted Curved Fine-Tick RPM Arc Gauge (Matches Luxury Mockup 1:1)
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
        ? '#ef4444'
        : accent
      : isRed
      ? 'rgba(239,68,68,0.28)'
      : 'rgba(255,255,255,0.22)';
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

  // Glowing sweep arc path along rInner - 4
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
        stroke={rpm > 5600 ? '#ef4444' : accent}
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

  const [now, setNow] = useState(new Date());
  const [isPlaying, setIsPlaying] = useState(true);
  const [volumePct, setVolumePct] = useState(72);
  const [standbyClock, setStandbyClock] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [vaultAlerts, setVaultAlerts] = useState(0);
  const [gpsStatus, setGpsStatus] = useState({ sats: 0, heading: 315, alt: 480, fix: false });

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => setVolumePct(s.volumePct));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      const g = (window as any).__allionGps;
      if (g && g.hasFix) {
        setGpsStatus({
          sats: g.satellitesUsed || 0,
          heading: g.heading || 0,
          alt: g.altitude || 0,
          fix: true,
        });
      }
    }, 500);
    setVaultAlerts(getVaultAlertCount());
    return () => clearInterval(timer);
  }, [activeModule]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1500);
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
  const [speedInt, speedDec] = speed.toFixed(1).split('.');

  const accentHex =
    isOverLimit || driveMode === 'SPORT'
      ? '#ef4444'
      : driveMode === 'ECO'
      ? '#34d399'
      : '#E6A94C';

  const dockItems: {
    id: ActiveModule;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[] = [
    { id: 'HOME', icon: Home, label: 'Vehicle' },
    { id: 'MAPS', icon: Navigation, label: 'Nav' },
    { id: 'APPS', icon: LayoutGrid, label: 'Apps' },
    { id: 'TELEMETRY', icon: Gauge, label: 'GPS Intel' },
    { id: 'VAULT', icon: ShieldCheck, label: 'Service', badge: vaultAlerts },
    { id: 'SETTINGS', icon: Settings, label: 'Setup' },
  ];

  const eqHeights = [35, 70, 48, 92, 60, 82, 42, 95, 58, 76, 40, 64, 30, 50, 26, 38];

  return (
    <div
      onTouchStart={handleTouchStart}
      className="relative w-full h-full overflow-hidden select-none bg-[#050609] text-[#f4f5f7] flex p-3.5"
      style={{ filter: brightness !== 1 ? `brightness(${brightness})` : 'none' }}
    >
      {/* ==================== 1. SLIM FLOATING DARK-GLASS VERTICAL DOCK (68px) ==================== */}
      <aside className="relative z-30 w-[68px] h-full shrink-0 lux-dock rounded-[22px] flex flex-col items-center justify-between py-4 mr-3.5">
        {/* Top Time & Wi-Fi / Satellite Icons */}
        <div className="flex flex-col items-center">
          <span className="text-[14px] font-semibold tracking-tight font-mono text-white">
            {timeStr}
          </span>
          <div className="flex items-center mt-2 text-white/50">
            <Wifi size={12} className="mr-1.5" />
            <span className="text-[9px] font-mono">
              {simulatorEnabled ? 'SIM' : gpsStatus.fix ? `${gpsStatus.sats}S` : 'GPS'}
            </span>
          </div>
        </div>

        {/* 6 Ultra-Refined Monochrome Icons with Champagne-Gold Active Pill */}
        <nav className="flex flex-col items-center space-y-2">
          {dockItems.map(({ id, icon: Icon, label, badge }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                onClick={() => setActiveModule(id)}
                title={label}
                className="relative w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer transition-all"
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(180deg, rgba(230,169,76,0.22) 0%, rgba(230,169,76,0.08) 100%)',
                        border: `1px solid ${accentHex}80`,
                        boxShadow: `0 0 18px ${accentHex}30`,
                        color: accentHex,
                      }
                    : { color: 'rgba(255,255,255,0.5)' }
                }
              >
                <Icon size={19} strokeWidth={active ? 1.9 : 1.5} />
                {badge && badge > 0 ? (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sculpted Circular Voice Mic Button */}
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
                : 'linear-gradient(180deg, #252832 0%, #161820 100%)',
            border: `1px solid ${wakeWordEnabled || voiceState === 'LISTENING' ? accentHex : 'rgba(255,255,255,0.14)'}`,
            color: voiceState === 'LISTENING' ? '#050609' : '#f4f5f7',
          }}
        >
          <Mic size={18} strokeWidth={1.7} />
        </button>
      </aside>

      {/* ==================== 2. MAIN WORKSPACE ==================== */}
      <main className="relative flex-1 h-full overflow-hidden flex">
        {activeModule === 'HOME' ? (
          <div className="w-full h-full grid grid-cols-12 gap-4 overflow-hidden">
            {/* ========== CENTER-LEFT (7 COLS): PANORAMIC SHOWROOM STAGE & CLUSTER ========== */}
            <section className="col-span-7 h-full relative flex flex-col justify-between overflow-hidden rounded-[26px]">
              {/* Atmospheric Showroom Lighting + Champagne Floor Reflection */}
              <div
                className="absolute inset-0 z-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse 65% 40% at 48% 8%, rgba(255,255,255,0.06) 0%, rgba(5,6,9,0) 68%), #050609',
                }}
              >
                {/* Warm Champagne-Gold Floor Reflection Under Car */}
                <div
                  style={{
                    position: 'absolute',
                    left: '48%',
                    bottom: '8%',
                    transform: 'translateX(-50%)',
                    width: '86%',
                    height: '130px',
                    borderRadius: '50%',
                    background:
                      'radial-gradient(ellipse at center, rgba(230,169,76,0.16) 0%, rgba(255,255,255,0.06) 35%, rgba(5,6,9,0) 72%)',
                  }}
                />
              </div>

              {/* TOP-LEFT INSTRUMENT CLUSTER + TOP-RIGHT SEGMENTED DRIVE MODE PILL */}
              <div className="relative z-20 px-4 pt-2 flex items-start justify-between">
                <div>
                  {/* Razor-Sharp Decimal Speedometer */}
                  <div className="flex items-baseline">
                    <span
                      className={`text-[76px] font-light tracking-tight leading-none font-mono ${
                        isOverLimit ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {speedInt}
                    </span>
                    <span className="text-4xl font-light font-mono text-white/85 leading-none">
                      .{speedDec}
                    </span>
                    <span className="ml-2.5 text-sm font-normal text-white/50">km/h</span>
                  </div>

                  {/* Curved Fine-Tick RPM Arc + RPM Readout + PRND Strip */}
                  <div className="mt-1 flex items-end">
                    <div className="flex flex-col items-center">
                      <CurvedRpmArc rpm={rpm} accent={accentHex} />
                      <div className="-mt-4 text-xs font-mono text-white/85">
                        {Math.round(rpm).toLocaleString()}{' '}
                        <span className="text-white/45 text-[11px]">RPM</span>
                      </div>
                    </div>

                    <div className="ml-6 mb-0.5 flex items-center space-x-3 font-mono text-sm tracking-widest">
                      {(['P', 'R', 'N', gear > 0 ? gearLabel : 'D'] as string[]).map((g) => {
                        const isCur = (g === 'P' && gear === 0) || (g.startsWith('D') && gear > 0);
                        return (
                          <span
                            key={g}
                            className={isCur ? 'font-bold' : 'text-white/30'}
                            style={isCur ? { color: accentHex } : undefined}
                          >
                            {g}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Top-Right Tactile Segmented Drive Mode Pill (ECO | NORMAL | SPORT) */}
                <div className="flex items-center p-1 rounded-2xl lux-card">
                  {(['ECO', 'NORMAL', 'SPORT'] as DriveMode[]).map((m) => {
                    const active = driveMode === m;
                    return (
                      <button
                        key={m}
                        onClick={() => executeCommand(`${m} mode`)}
                        className="px-4 py-2 rounded-xl text-xs font-medium tracking-wider uppercase cursor-pointer transition-all"
                        style={
                          active
                            ? {
                                background:
                                  'linear-gradient(180deg, rgba(230,169,76,0.24) 0%, rgba(230,169,76,0.08) 100%)',
                                color: '#f8e2b8',
                                borderBottom: `2px solid ${accentHex}`,
                                boxShadow: `0 4px 16px ${accentHex}28`,
                              }
                            : { color: 'rgba(255,255,255,0.45)' }
                        }
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CENTER HERO: SEAMLESS PEARL WHITE ALLION 240 STUDIO PHOTO (NO VIDEO, NO SPINNING WHEELS) */}
              <div className="relative z-10 flex-1 flex items-center justify-center pointer-events-none -mt-3">
                <div className="relative w-[94%] max-w-[700px] car-studio-mask">
                  <img
                    src="./car/allion-front.png"
                    alt="Toyota Allion 240"
                    decoding="sync"
                    loading="eager"
                    className="w-full h-auto block"
                    style={{
                      mixBlendMode: 'lighten',
                      filter: 'contrast(1.05) brightness(1.02)',
                    }}
                  />

                  {/* Subtle Headlight Glow when Lights Toggle is Active */}
                  {headlightsOn && (
                    <>
                      <div
                        style={{
                          position: 'absolute', left: '20.5%', top: '53%', width: '130px', height: '130px',
                          transform: 'translate(-50%, -50%)', borderRadius: '50%',
                          background: 'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(230,169,76,0.28) 38%, transparent 72%)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute', left: '48.2%', top: '53.5%', width: '145px', height: '145px',
                          transform: 'translate(-50%, -50%)', borderRadius: '50%',
                          background: 'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(230,169,76,0.28) 38%, transparent 72%)',
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* BOTTOM FLOATING SMOKED-GLASS CONTROL PILLS */}
              <div className="relative z-20 pb-2 px-4 flex items-center justify-center">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={toggleHeadlights}
                    className="lux-pill px-5 py-2.5 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={headlightsOn ? { borderColor: `${accentHex}99`, color: accentHex } : { color: '#e5e7eb' }}
                  >
                    <Lightbulb size={15} strokeWidth={1.6} className="mr-2" />
                    <span>Lights</span>
                  </button>

                  <button
                    onClick={toggleRain}
                    className="lux-pill px-5 py-2.5 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={isRaining ? { borderColor: `${accentHex}99`, color: accentHex } : { color: '#e5e7eb' }}
                  >
                    <CloudRain size={15} strokeWidth={1.6} className="mr-2" />
                    <span>Rain</span>
                  </button>

                  <button
                    onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                    className="lux-pill px-5 py-2.5 rounded-full text-xs font-medium flex items-center cursor-pointer"
                    style={antiGlareDimmer ? { borderColor: `${accentHex}99`, color: accentHex } : { color: '#e5e7eb' }}
                  >
                    <Moon size={15} strokeWidth={1.6} className="mr-2" />
                    <span>Dim</span>
                  </button>

                  <button
                    onClick={() => setStandbyClock(true)}
                    className="lux-pill px-5 py-2.5 rounded-full text-xs font-medium text-white/85 flex items-center cursor-pointer"
                  >
                    <Clock size={15} strokeWidth={1.6} className="mr-2" />
                    <span>Standby</span>
                  </button>
                </div>

                {/* Subtle Simulator Speed Slider (Only visible in Desktop Preview / SIM mode) */}
                {simulatorEnabled && (
                  <div className="absolute right-3 bottom-3 flex items-center bg-[#12141b]/90 border border-white/10 rounded-full px-3 py-1.5">
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={targetSpeed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="lux-slider w-20 mr-2"
                    />
                    <button
                      onClick={() => setSpeed(0)}
                      className="text-[10px] font-mono text-white/60 hover:text-white cursor-pointer"
                    >
                      0
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* ========== RIGHT SIDE (5 COLS): 3 LUXURY LAYERED TITANIUM CARDS ========== */}
            <section className="col-span-5 h-full flex flex-col space-y-3.5 overflow-hidden">
              {/* CARD 1: DARK-MODE NAVIGATION MAP WITH GLOWING CHAMPAGNE ROUTE & ROAD SPEED SIGN */}
              <div
                onClick={() => CarHardware.launchCarFunction('MAPS')}
                className="lux-card rounded-[24px] h-[34%] relative overflow-hidden cursor-pointer group"
              >
                {/* Crisp Dark Charcoal Vector Road Network + Glowing Champagne-Gold Path */}
                <svg
                  viewBox="0 0 420 210"
                  preserveAspectRatio="xMidYMid slice"
                  className="absolute inset-0 w-full h-full block"
                >
                  <defs>
                    <linearGradient id="mapBg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1b212b" />
                      <stop offset="100%" stopColor="#12161d" />
                    </linearGradient>
                    <filter id="routeGlow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <rect width="420" height="210" fill="url(#mapBg)" />
                  {/* Subtle Dark City Blocks & Roads */}
                  <g stroke="#2a3240" strokeWidth="4" fill="none" opacity="0.85">
                    <path d="M-10 45 L140 60 L270 30 L430 55" />
                    <path d="M-10 115 L120 95 L235 128 L430 105" />
                    <path d="M-10 175 L160 155 L300 185 L430 165" />
                    <path d="M65 -10 L95 220" />
                    <path d="M180 -10 L145 220" />
                    <path d="M315 -10 L355 220" />
                  </g>
                  <g stroke="#222834" strokeWidth="2" fill="none">
                    <path d="M25 10 L125 190" />
                    <path d="M240 10 L290 210" />
                    <path d="M90 130 L340 70" />
                  </g>
                  {/* Glowing Champagne-Gold Route Line */}
                  <path
                    d="M 215 162 C 215 118, 282 108, 286 72 C 289 45, 338 25, 365 -5"
                    fill="none"
                    stroke="#E6A94C"
                    strokeWidth="6"
                    strokeLinecap="round"
                    filter="url(#routeGlow)"
                    opacity="0.7"
                  />
                  <path
                    d="M 215 162 C 215 118, 282 108, 286 72 C 289 45, 338 25, 365 -5"
                    fill="none"
                    stroke="#fff5df"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  {/* Navigation Cursor Triangle */}
                  <circle cx="215" cy="156" r="16" fill="rgba(230,169,76,0.22)" />
                  <polygon points="215,143 226,164 215,159 204,164" fill="#ffffff" stroke="#E6A94C" strokeWidth="1.5" />
                </svg>

                {/* Top-Left Floating Navigation Pill */}
                <div className="absolute top-3.5 left-3.5 px-3.5 py-2 rounded-xl bg-[#101319]/90 border border-white/15 flex items-center">
                  <Navigation size={14} className="text-[#E6A94C] mr-2 shrink-0" />
                  <span className="text-xs font-medium text-white">
                    {tripDistance > 0.1 ? `Trip ${tripDistance.toFixed(1)} km • Kandy` : 'Tap to Navigate • Kandy'}
                  </span>
                </div>

                {/* Top-Right Authentic White & Red Road Speed Limit Sign */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveModule('TELEMETRY');
                  }}
                  className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-white border-[3.5px] border-[#d92d20] text-[#090a0d] font-bold font-mono text-sm flex items-center justify-center shadow-lg cursor-pointer"
                  title="Speed Limit & GPS Intel"
                >
                  {speedLimit}
                </button>

                {/* Bottom-Center Live Compass Heading Pill */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-lg bg-[#0d1016]/90 border border-white/15 text-[11px] font-mono text-white/85 whitespace-nowrap">
                  {compassDir(gpsStatus.heading)} {gpsStatus.heading}° • {gpsStatus.alt}m
                </div>
              </div>

              {/* CARD 2: FLAGSHIP BLUETOOTH AUDIO DECK WITH ANIMATED EQUALIZER BARS */}
              <div className="lux-card rounded-[24px] p-4 flex flex-col justify-between h-[33%]">
                <div className="flex items-center">
                  {/* Moody Automotive Album Cover Art */}
                  <div
                    className="w-14 h-14 rounded-xl shrink-0 mr-4 border border-white/10 relative overflow-hidden flex items-center justify-center"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 30%, rgba(230,169,76,0.38) 0%, #1b222e 55%, #0c0e13 100%)',
                    }}
                  >
                    <div className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-[#E6A94C]" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-white/50">Bluetooth Audio</div>
                    <div className="text-lg font-medium tracking-tight text-white truncate">
                      Allion Stage
                    </div>
                    {/* Delicate Champagne-Gold Equalizer Micro-Bars */}
                    <div className="flex items-end space-x-1 h-3.5 mt-1">
                      {eqHeights.map((h, i) => (
                        <div
                          key={i}
                          className={isPlaying ? 'w-[2px] rounded-full eq-bar' : 'w-[2px] rounded-full'}
                          style={{
                            height: isPlaying ? `${h}%` : '22%',
                            backgroundColor: i < 10 ? '#E6A94C' : 'rgba(255,255,255,0.22)',
                            animationDelay: `${(i % 5) * 0.14}s`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sculpted White Circular Play/Pause + Prev/Next */}
                <div className="flex items-center justify-center space-x-7 my-1">
                  <button
                    onClick={() => CarHardware.mediaControl('prev')}
                    className="text-white/75 hover:text-white active:scale-90 cursor-pointer"
                  >
                    <SkipBack size={18} fill="currentColor" />
                  </button>
                  <button
                    onClick={() => {
                      setIsPlaying((p) => !p);
                      CarHardware.mediaControl('play_pause');
                    }}
                    className="w-11 h-11 rounded-full bg-[#f4f5f7] text-[#090a0d] flex items-center justify-center shadow-[0_4px_18px_rgba(255,255,255,0.22)] active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                  </button>
                  <button
                    onClick={() => CarHardware.mediaControl('next')}
                    className="text-white/75 hover:text-white active:scale-90 cursor-pointer"
                  >
                    <SkipForward size={18} fill="currentColor" />
                  </button>
                </div>

                {/* Illuminated Champagne-Gold Volume Slider */}
                <div className="flex items-center">
                  <Volume1 size={14} className="text-white/45 mr-2.5 shrink-0" />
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
                    className="lux-slider flex-1"
                    style={{
                      background: `linear-gradient(90deg, #E6A94C ${volumePct}%, rgba(255,255,255,0.16) ${volumePct}%)`,
                    }}
                  />
                  <Volume2 size={14} className="text-white/55 ml-2.5 shrink-0" />
                </div>
              </div>

              {/* CARD 3: 2×2 SCULPTED MATTE-TITANIUM HARDWARE TILES */}
              <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-3 min-h-0">
                <button
                  onClick={() => CarHardware.launchCarFunction('RADIO')}
                  className="lux-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <Radio size={20} strokeWidth={1.6} className="text-white/70 mr-3.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">FM Radio</div>
                    <div className="text-[11px] text-white/45 truncate">Head Unit Tuner</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('BLUETOOTH')}
                  className="lux-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <Bluetooth size={20} strokeWidth={1.6} className="text-white/70 mr-3.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">Bluetooth</div>
                    <div className="text-[11px] text-white/45 truncate">Hands-Free Calls</div>
                  </div>
                </button>

                <button
                  onClick={() => CarHardware.launchCarFunction('EQUALIZER')}
                  className="lux-tile rounded-[20px] px-4 py-3 flex items-center text-left cursor-pointer"
                >
                  <Sliders size={20} strokeWidth={1.6} className="text-[#E6A94C]/85 mr-3.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">DSP EQ</div>
                    <div className="text-[11px] text-white/45 truncate">Cabin Sound Stage</div>
                  </div>
                </button>

                <button
                  onClick={toggleWakeWord}
                  className="lux-tile rounded-[20px] px-4 py-3 flex items-center text-left relative cursor-pointer"
                  style={
                    wakeWordEnabled || voiceState === 'LISTENING'
                      ? { borderColor: `${accentHex}75` }
                      : undefined
                  }
                >
                  <span
                    className={`absolute top-3 right-3 w-2.5 h-2.5 rounded-full ${
                      voiceState === 'LISTENING' || wakeWordEnabled ? 'animate-pulse' : ''
                    }`}
                    style={{
                      backgroundColor:
                        voiceState === 'LISTENING' || wakeWordEnabled
                          ? accentHex
                          : 'rgba(230,169,76,0.35)',
                      boxShadow:
                        voiceState === 'LISTENING' || wakeWordEnabled
                          ? `0 0 10px ${accentHex}`
                          : 'none',
                    }}
                  />
                  <Mic size={20} strokeWidth={1.6} className="text-[#E6A94C]/90 mr-3.5 shrink-0" />
                  <div className="min-w-0 pr-3">
                    <div className="text-sm font-medium text-white truncate">Hey Allion</div>
                    <div className="text-[11px] text-white/45 truncate">
                      {heardLive ? `"${heardLive}"` : reply}
                    </div>
                  </div>
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* INTEGRATED FULL-STAGE SUB-MODULES */
          <div className="relative w-full h-full p-6 overflow-y-auto lux-card rounded-[26px]">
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

      {/* Always-On Minimal Standby Clock */}
      {standbyClock && (
        <div
          onClick={() => setStandbyClock(false)}
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9000 }}
          className="bg-black text-white flex flex-col items-center justify-center cursor-pointer"
        >
          <div className="text-[11px] tracking-[0.42em] text-[#E6A94C] uppercase mb-3">
            ALLION OS • WRYVIX
          </div>
          <div className="text-8xl font-extralight font-mono text-white">{timeStr}</div>
          <div className="text-xs text-white/35 mt-8">Tap anywhere to wake</div>
        </div>
      )}

      {/* Anti-Glare Dimmer Layer */}
      {antiGlareDimmer && (
        <div className="absolute inset-0 z-40 pointer-events-none bg-black/45" />
      )}

      {/* Overspeed Subtle Edge Alert */}
      {isOverLimit && (
        <div
          className="absolute inset-0 z-40 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 48px rgba(239, 68, 68, 0.55)' }}
        />
      )}

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2 rounded-full bg-[#151821] border border-white/15 text-xs font-medium text-white">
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