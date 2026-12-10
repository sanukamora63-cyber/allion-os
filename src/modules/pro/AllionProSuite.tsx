import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Clock,
  Compass,
  Fuel,
  Gauge,
  MapPin,
  Moon,
  RotateCcw,
  ShieldAlert,
  Timer,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';

type ProTab = 'HUD' | 'PERF' | 'TRIP' | 'SERVICE' | 'DISPLAY';

interface ServiceItem {
  id: string;
  name: string;
  dueInfo: string;
  done: boolean;
}

const DEFAULT_SERVICES: ServiceItem[] = [
  { id: 'oil', name: 'Engine Oil & Filter (0W-20 / 5W-30)', dueInfo: 'Every 5,000 km', done: false },
  { id: 'atf', name: 'ATF / Transmission Fluid (Toyota T-IV)', dueInfo: 'Every 40,000 km', done: false },
  { id: 'license', name: 'Revenue License & Emission Test', dueInfo: 'Annual Renewal', done: false },
  { id: 'insurance', name: 'Motor Insurance Policy', dueInfo: 'Annual Renewal', done: false },
  { id: 'tires', name: 'Tire Rotation & Wheel Alignment', dueInfo: 'Every 10,000 km', done: false },
];

function getCompassDir(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

function speakAlert(text: string) {
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    }
  } catch {}
}

export const AllionProSuite: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ProTab>('HUD');

  // Fullscreen Modes
  const [hudFullscreen, setHudFullscreen] = useState(false);
  const [mirrorHud, setMirrorHud] = useState(false);
  const [clockStandby, setClockStandby] = useState(false);
  const [dimLevel, setDimLevel] = useState<number>(() => {
    return Number(localStorage.getItem('allion_dim_level') || '0');
  });

  // Live Telemetry
  const [liveSpeed, setLiveSpeed] = useState(0);
  const [heading, setHeading] = useState(0);
  const [altitude, setAltitude] = useState(0);
  const [gpsFix, setGpsFix] = useState(false);
  const [gpsTripKm, setGpsTripKm] = useState(0);
  const [gForce, setGForce] = useState(0);
  const [peakSpeed, setPeakSpeed] = useState<number>(() => {
    return Number(localStorage.getItem('allion_peak_speed') || '0');
  });
  const [driveSeconds, setDriveSeconds] = useState(0);
  const [nowTime, setNowTime] = useState(new Date());

  // Overspeed Voice Alert
  const [speedLimit, setSpeedLimit] = useState<number>(() => {
    return Number(localStorage.getItem('allion_speed_alert') || '80');
  });
  const [speedAlertOn, setSpeedAlertOn] = useState<boolean>(true);
  const [overspeedActive, setOverspeedActive] = useState(false);
  const lastAlertRef = useRef<number>(0);

  // 0-60 & 0-100 km/h Drag Timer
  const [dragState, setDragState] = useState<'IDLE' | 'ARMED' | 'RUNNING' | 'DONE'>('IDLE');
  const [time60, setTime60] = useState<number | null>(null);
  const [time100, setTime100] = useState<number | null>(null);
  const [best100, setBest100] = useState<number | null>(() => {
    const v = localStorage.getItem('allion_best_100');
    return v ? Number(v) : null;
  });
  const dragStartRef = useRef<number>(0);
  const prevSpeedRef = useRef<{ v: number; t: number }>({ v: 0, t: Date.now() });

  // Fuel Calculator (Sri Lanka LKR)
  const [fuelPriceLkr, setFuelPriceLkr] = useState<number>(() => {
    return Number(localStorage.getItem('allion_fuel_price') || '311');
  });
  const [avgKmPerL, setAvgKmPerL] = useState<number>(() => {
    return Number(localStorage.getItem('allion_kml') || '12.5');
  });

  // Offline Parking Pin
  const [parkedPin, setParkedPin] = useState<{ lat: number; lng: number; time: string } | null>(() => {
    try {
      const saved = localStorage.getItem('allion_parked_pin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Service Tracker
  const [services, setServices] = useState<ServiceItem[]>(() => {
    try {
      const saved = localStorage.getItem('allion_services_v1');
      return saved ? JSON.parse(saved) : DEFAULT_SERVICES;
    } catch {
      return DEFAULT_SERVICES;
    }
  });

  // Main 250ms Telemetry, G-Force, Overspeed & Drag Timer Loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowTime(new Date());

      const storeState = useCarStore.getState();
      const gps = (window as any).__allionGps || {};
      const v = gps.hasFix ? Math.max(gps.speedKmh || 0, storeState.speed || 0) : Math.round(storeState.speed || 0);

      setLiveSpeed(v);
      setHeading(gps.heading || 0);
      setAltitude(gps.altitude || 0);
      setGpsFix(Boolean(gps.hasFix));
      setGpsTripKm(Number(((gps.tripKm || 0) + (storeState.tripDistance || 0)).toFixed(2)));

      if (v > 2) {
        setDriveSeconds((s) => s + 0.25);
      }

      if (v > peakSpeed) {
        setPeakSpeed(v);
        localStorage.setItem('allion_peak_speed', String(v));
      }

      // Calculate Longitudinal G-Force
      const dt = Math.max(0.1, (now - prevSpeedRef.current.t) / 1000);
      const dvMs = (v - prevSpeedRef.current.v) / 3.6;
      const g = Math.max(-1.5, Math.min(1.5, dvMs / dt / 9.81));
      setGForce(Number(g.toFixed(2)));
      prevSpeedRef.current = { v, t: now };

      // Overspeed Alert Check
      if (speedAlertOn && speedLimit > 0 && v > speedLimit) {
        setOverspeedActive(true);
        if (now - lastAlertRef.current > 12000) {
          lastAlertRef.current = now;
          speakAlert(`Warning. Speed limit ${speedLimit} exceeded.`);
        }
      } else {
        setOverspeedActive(false);
      }

      // 0-60 / 0-100 Drag Timer Logic
      setDragState((cur) => {
        if (cur === 'ARMED' && v >= 3) {
          dragStartRef.current = now;
          setTime60(null);
          setTime100(null);
          return 'RUNNING';
        }
        if (cur === 'RUNNING') {
          const elapsed = Number(((now - dragStartRef.current) / 1000).toFixed(2));
          if (v >= 60) {
            setTime60((prev) => (prev === null ? elapsed : prev));
          }
          if (v >= 100) {
            setTime100(elapsed);
            setBest100((prevBest) => {
              if (prevBest === null || elapsed < prevBest) {
                localStorage.setItem('allion_best_100', String(elapsed));
                return elapsed;
              }
              return prevBest;
            });
            speakAlert(`Zero to one hundred in ${elapsed} seconds.`);
            return 'DONE';
          }
        }
        return cur;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [peakSpeed, speedAlertOn, speedLimit]);

  const handleSaveParkPin = () => {
    const gps = (window as any).__allionGps;
    if (gps && gps.lat !== null && gps.lng !== null) {
      const pin = {
        lat: Number(gps.lat.toFixed(5)),
        lng: Number(gps.lng.toFixed(5)),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setParkedPin(pin);
      localStorage.setItem('allion_parked_pin', JSON.stringify(pin));
      speakAlert('Parking location saved.');
    } else {
      speakAlert('Waiting for GPS signal to save parking location.');
    }
  };

  const toggleServiceDone = (id: string) => {
    setServices((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
      localStorage.setItem('allion_services_v1', JSON.stringify(next));
      return next;
    });
  };

  const fuelUsedLiters = avgKmPerL > 0 ? gpsTripKm / avgKmPerL : 0;
  const tripCostLkr = Math.round(fuelUsedLiters * fuelPriceLkr);
  const avgSpeed = driveSeconds > 10 ? Math.round((gpsTripKm / (driveSeconds / 3600)) || 0) : 0;

  return (
    <>
      {/* 1. Anti-Glare Night Dimmer Overlay */}
      {dimLevel > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: `rgba(0, 0, 0, ${dimLevel / 100})`,
            zIndex: 8000,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 2. Overspeed Red Flash Warning Banner */}
      {overspeedActive && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[8500] px-6 py-2.5 rounded-full bg-red-600 border-2 border-red-300 text-white font-bold text-sm tracking-widest uppercase shadow-2xl flex items-center">
          <ShieldAlert size={18} className="mr-2" />
          <span>OVERSPEED • {liveSpeed} KM/H (LIMIT {speedLimit})</span>
        </div>
      )}

      {/* 3. Sleek Floating PRO SUITE Launcher Pill (Bottom-Left — Zero Conflict with Dashboard) */}
      {!open && !hudFullscreen && !clockStandby && (
        <div className="fixed bottom-16 left-6 z-[7000] flex items-center">
          <button
            onClick={() => setOpen(true)}
            className="flex items-center px-3.5 py-2 rounded-full bg-[#0b1324] border border-cyan-400/60 text-cyan-300 text-xs font-bold tracking-wider shadow-xl active:scale-95"
          >
            <Zap size={14} className="mr-1.5 text-cyan-400" />
            <span>PRO SUITE</span>
          </button>

          <button
            onClick={() => setHudFullscreen(true)}
            className="ml-2 flex items-center px-3 py-2 rounded-full bg-[#0b1324] border border-slate-700 text-slate-200 text-xs font-semibold shadow-xl active:scale-95"
          >
            <Gauge size={14} className="mr-1 text-emerald-400" />
            <span>HUD</span>
          </button>

          <button
            onClick={() => setClockStandby(true)}
            className="ml-2 flex items-center px-2.5 py-2 rounded-full bg-[#0b1324] border border-slate-700 text-slate-300 text-xs shadow-xl active:scale-95"
            title="Night Clock Standby"
          >
            <Clock size={14} />
          </button>
        </div>
      )}

      {/* 4. Fullscreen Night HUD (With Windshield Mirror Mode!) */}
      {hudFullscreen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 9200,
            transform: mirrorHud ? 'scaleY(-1)' : 'none',
          }}
          className="bg-black text-white flex flex-col items-center justify-between p-8 select-none"
        >
          <div className="w-full flex items-center justify-between">
            <div className="flex items-center text-cyan-400 font-mono text-sm">
              <Compass size={18} className="mr-2" />
              <span>{getCompassDir(heading)} ({heading}°) • ALT {altitude}m</span>
            </div>
            <div className="flex items-center">
              <button
                onClick={() => setMirrorHud((m) => !m)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-cyan-500/50 text-xs font-bold text-cyan-300 mr-2"
              >
                {mirrorHud ? 'Normal View' : 'Windshield Mirror'}
              </button>
              <button
                onClick={() => {
                  setMirrorHud(false);
                  setHudFullscreen(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-600/80 text-xs font-bold text-white"
              >
                Exit HUD
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div
              className={`font-mono font-black leading-none ${
                overspeedActive ? 'text-red-500' : 'text-cyan-400'
              }`}
              style={{ fontSize: '150px' }}
            >
              {liveSpeed}
            </div>
            <div className="text-xl tracking-[0.45em] text-slate-400 uppercase mt-2">
              KM / H • ALLION 240
            </div>
          </div>

          <div className="w-full max-w-2xl flex items-center justify-around border-t border-slate-800 pt-4 text-center font-mono">
            <div>
              <div className="text-xs text-slate-400">TRIP</div>
              <div className="text-xl font-bold text-white">{gpsTripKm.toFixed(1)} km</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">PEAK</div>
              <div className="text-xl font-bold text-amber-400">{peakSpeed} km/h</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">GPS</div>
              <div className={`text-xl font-bold ${gpsFix ? 'text-emerald-400' : 'text-slate-500'}`}>
                {gpsFix ? 'LOCKED' : 'SEARCHING'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">TIME</div>
              <div className="text-xl font-bold text-white">
                {nowTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Fullscreen OLED Night Standby Clock (Tap anywhere to wake) */}
      {clockStandby && (
        <div
          onClick={() => setClockStandby(false)}
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9300 }}
          className="bg-black text-white flex flex-col items-center justify-center select-none cursor-pointer"
        >
          <div className="text-xs tracking-[0.45em] text-slate-500 uppercase mb-4">
            TOYOTA ALLION 240 • SANKALPA
          </div>
          <div className="font-mono font-extralight text-cyan-300" style={{ fontSize: '120px', lineHeight: 1 }}>
            {nowTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className="text-base text-slate-400 mt-4">
            {nowTime.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <div className="text-xs text-slate-600 mt-10">Tap anywhere to return to Dashboard</div>
        </div>
      )}

      {/* 6. PRO SUITE Control Modal */}
      {open && (
        <div
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9000 }}
          className="bg-black/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl h-[88%] bg-[#0a101d] border border-cyan-500/40 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#070c16]">
              <div className="flex items-center">
                <Zap size={18} className="text-cyan-400 mr-2" />
                <span className="font-bold tracking-wider text-sm uppercase text-white">
                  Allion 240 Pro Suite
                </span>
                <span className="ml-3 px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-emerald-400">
                  {gpsFix ? `GPS LOCKED • ${liveSpeed} km/h` : 'GPS SEARCHING'}
                </span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 active:scale-95"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center px-4 py-2.5 border-b border-slate-800 bg-[#080e1a] overflow-x-auto">
              {(
                [
                  ['HUD', 'HUD & GPS', Gauge],
                  ['PERF', '0-100 & G-Force', Timer],
                  ['TRIP', 'Trip & Fuel (LKR)', Fuel],
                  ['SERVICE', 'Service & Pin', Wrench],
                  ['DISPLAY', 'Night Dimmer', Moon],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex items-center px-3.5 py-2 rounded-xl text-xs font-bold mr-2 shrink-0 ${
                    tab === id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <Icon size={14} className="mr-1.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 text-sm">
              {tab === 'HUD' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">LIVE SPEED</div>
                      <div className="text-3xl font-mono font-bold text-cyan-400 mt-1">{liveSpeed} km/h</div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">COMPASS HEADING</div>
                      <div className="text-3xl font-mono font-bold text-white mt-1">
                        {getCompassDir(heading)} {heading}°
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">ALTITUDE</div>
                      <div className="text-3xl font-mono font-bold text-emerald-400 mt-1">{altitude} m</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">Overspeed Voice Warning</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Alerts via voice + red flash when exceeding limit
                      </div>
                    </div>
                    <div className="flex items-center">
                      {[60, 80, 100, 120].map((lim) => (
                        <button
                          key={lim}
                          onClick={() => {
                            setSpeedLimit(lim);
                            localStorage.setItem('allion_speed_alert', String(lim));
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ml-1.5 ${
                            speedLimit === lim ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {lim}
                        </button>
                      ))}
                      <button
                        onClick={() => setSpeedAlertOn((a) => !a)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ml-2 ${
                          speedAlertOn ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {speedAlertOn ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <button
                      onClick={() => {
                        setOpen(false);
                        setHudFullscreen(true);
                      }}
                      className="flex-1 py-3 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm mr-3"
                    >
                      Launch Full-Screen Night HUD
                    </button>
                    <button
                      onClick={() => {
                        setOpen(false);
                        setMirrorHud(true);
                        setHudFullscreen(true);
                      }}
                      className="flex-1 py-3 rounded-xl bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-sm"
                    >
                      Launch Windshield Mirror HUD
                    </button>
                  </div>
                </div>
              )}

              {tab === 'PERF' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">0–60 KM/H</div>
                      <div className="text-3xl font-mono font-bold text-cyan-400 mt-1">
                        {time60 !== null ? `${time60}s` : '--'}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">0–100 KM/H</div>
                      <div className="text-3xl font-mono font-bold text-amber-400 mt-1">
                        {time100 !== null ? `${time100}s` : '--'}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400">PERSONAL BEST (0–100)</div>
                      <div className="text-3xl font-mono font-bold text-emerald-400 mt-1">
                        {best100 !== null ? `${best100}s` : '--'}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-white flex items-center">
                        <Activity size={16} className="mr-2 text-cyan-400" />
                        Live Longitudinal G-Force
                      </span>
                      <span className="font-mono text-lg font-bold text-cyan-300">{gForce} G</span>
                    </div>
                    <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden relative">
                      <div
                        className={`h-full transition-all duration-150 ${
                          gForce >= 0 ? 'bg-emerald-400' : 'bg-red-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.abs(gForce) * 80)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div>
                      <div className="font-bold text-white">
                        Status: <span className="text-cyan-400">{dragState}</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        Stop at 0 km/h, tap Arm Timer, then accelerate smoothly.
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setTime60(null);
                        setTime100(null);
                        setDragState('ARMED');
                        speakAlert('Drag timer armed. Launch when ready.');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
                    >
                      Arm 0–100 Timer
                    </button>
                  </div>
                </div>
              )}

              {tab === 'TRIP' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">TRIP DIST</div>
                      <div className="text-2xl font-mono font-bold text-white mt-1">{gpsTripKm} km</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">AVG SPEED</div>
                      <div className="text-2xl font-mono font-bold text-cyan-400 mt-1">{avgSpeed} km/h</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">PEAK SPEED</div>
                      <div className="text-2xl font-mono font-bold text-amber-400 mt-1">{peakSpeed} km/h</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">EST. FUEL COST</div>
                      <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">Rs. {tripCostLkr}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400 mb-2">Petrol 92/95 Price (LKR / Liter)</div>
                      <input
                        type="number"
                        value={fuelPriceLkr}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setFuelPriceLkr(val);
                          localStorage.setItem('allion_fuel_price', String(val));
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                      />
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-xs text-slate-400 mb-2">Allion 240 Economy (km / Liter)</div>
                      <input
                        type="number"
                        step="0.5"
                        value={avgKmPerL}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1;
                          setAvgKmPerL(val);
                          localStorage.setItem('allion_kml', String(val));
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if ((window as any).__allionGps) (window as any).__allionGps.tripKm = 0;
                      setGpsTripKm(0);
                      setDriveSeconds(0);
                      setPeakSpeed(0);
                      localStorage.setItem('allion_peak_speed', '0');
                    }}
                    className="flex items-center px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
                  >
                    <RotateCcw size={14} className="mr-1.5" />
                    <span>Reset Trip & Peak Speed</span>
                  </button>
                </div>
              )}

              {tab === 'SERVICE' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white flex items-center">
                        <MapPin size={16} className="mr-2 text-cyan-400" />
                        Offline Parking Pin
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {parkedPin
                          ? `Saved at ${parkedPin.time} • Lat ${parkedPin.lat}, Lng ${parkedPin.lng}`
                          : 'No parking pin saved yet.'}
                      </div>
                    </div>
                    <button
                      onClick={handleSaveParkPin}
                      className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
                    >
                      Save Current Location
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Toyota Allion 240 Maintenance Checklist
                    </div>
                    {services.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => toggleServiceDone(item.id)}
                        className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                          item.done
                            ? 'bg-emerald-950/30 border-emerald-500/40'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div>
                          <div className={`font-semibold text-sm ${item.done ? 'line-through text-slate-400' : 'text-white'}`}>
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-400">{item.dueInfo}</div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            item.done ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {item.done ? 'DONE' : 'PENDING'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'DISPLAY' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-bold text-white">Night Anti-Glare Screen Dimmer</span>
                      <span className="font-mono text-cyan-400 font-bold">{dimLevel}% Darkened</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={75}
                      step={5}
                      value={dimLevel}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDimLevel(val);
                        localStorage.setItem('allion_dim_level', String(val));
                      }}
                      className="w-full accent-cyan-400"
                    />
                    <div className="flex justify-between text-xs text-slate-400 mt-2">
                      <span>0% (Daytime Bright)</span>
                      <span>75% (Deep Night Comfort)</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setOpen(false);
                      setClockStandby(true);
                    }}
                    className="w-full py-3.5 rounded-xl bg-slate-800 border border-cyan-500/40 text-cyan-300 font-bold text-sm flex items-center justify-center"
                  >
                    <Clock size={16} className="mr-2" />
                    <span>Enter Full-Screen OLED Standby Clock</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

