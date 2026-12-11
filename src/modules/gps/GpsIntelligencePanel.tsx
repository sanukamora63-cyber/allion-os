import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Compass,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldAlert,
  Timer,
  X,
} from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';
import { CarHardware } from '../../core/native/carHardware';

type GpsTab = 'LIVE' | 'PERF' | 'FUEL';

function getCompassDir(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export const GpsIntelligencePanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const speed = useCarStore((s) => s.speed);
  const tripDistance = useCarStore((s) => s.tripDistance);
  const speedLimit = useCarStore((s) => s.speedLimit);

  const [tab, setTab] = useState<GpsTab>('LIVE');
  const [gpsMeta, setGpsMeta] = useState({
    heading: 0,
    altitude: 0,
    accuracy: 0,
    satsUsed: 0,
    satsView: 0,
    lat: null as number | null,
    lng: null as number | null,
    hasFix: false,
  });

  const [peakSpeed, setPeakSpeed] = useState<number>(() => Number(localStorage.getItem('allion_peak_speed') || '0'));
  const [gForce, setGForce] = useState(0);
  const prevRef = useRef({ v: 0, t: Date.now() });

  // 0-60 / 0-100 Timer
  const [dragState, setDragState] = useState<'IDLE' | 'ARMED' | 'RUNNING' | 'DONE'>('IDLE');
  const [time60, setTime60] = useState<number | null>(null);
  const [time100, setTime100] = useState<number | null>(null);
  const [best100, setBest100] = useState<number | null>(() => {
    const v = localStorage.getItem('allion_best_100');
    return v ? Number(v) : null;
  });
  const dragStartRef = useRef(0);

  // Fuel LKR
  const [fuelPrice, setFuelPrice] = useState<number>(() => Number(localStorage.getItem('allion_fuel_price') || '311'));
  const [kmPerL, setKmPerL] = useState<number>(() => Number(localStorage.getItem('allion_kml') || '12.5'));

  // Parking Pin
  const [parkedPin, setParkedPin] = useState<{ lat: number; lng: number; time: string } | null>(() => {
    try {
      const s = localStorage.getItem('allion_parked_pin');
      return s ? JSON.parse(s) : null;
    } catch { return null; }
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      const g = (window as any).__allionGps || {};
      const curSpeed = useCarStore.getState().speed || 0;

      setGpsMeta({
        heading: g.heading || 0,
        altitude: g.altitude || 0,
        accuracy: g.accuracy || 0,
        satsUsed: g.satellitesUsed || 0,
        satsView: g.satellitesInView || 0,
        lat: g.lat ?? null,
        lng: g.lng ?? null,
        hasFix: Boolean(g.hasFix),
      });

      if (curSpeed > peakSpeed) {
        const p = Number(curSpeed.toFixed(1));
        setPeakSpeed(p);
        localStorage.setItem('allion_peak_speed', String(p));
      }

      const dt = Math.max(0.1, (now - prevRef.current.t) / 1000);
      const dvMs = (curSpeed - prevRef.current.v) / 3.6;
      setGForce(Number(Math.max(-1.5, Math.min(1.5, dvMs / dt / 9.81)).toFixed(2)));
      prevRef.current = { v: curSpeed, t: now };

      setDragState((st) => {
        if (st === 'ARMED' && curSpeed >= 2.5) {
          dragStartRef.current = now;
          setTime60(null);
          setTime100(null);
          return 'RUNNING';
        }
        if (st === 'RUNNING') {
          const el = Number(((now - dragStartRef.current) / 1000).toFixed(2));
          if (curSpeed >= 60) setTime60((prev) => (prev === null ? el : prev));
          if (curSpeed >= 100) {
            setTime100(el);
            setBest100((pb) => {
              if (pb === null || el < pb) {
                localStorage.setItem('allion_best_100', String(el));
                return el;
              }
              return pb;
            });
            return 'DONE';
          }
        }
        return st;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [peakSpeed]);

  const savePin = () => {
    if (gpsMeta.lat !== null && gpsMeta.lng !== null) {
      const pin = {
        lat: Number(gpsMeta.lat.toFixed(5)),
        lng: Number(gpsMeta.lng.toFixed(5)),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setParkedPin(pin);
      localStorage.setItem('allion_parked_pin', JSON.stringify(pin));
    }
  };

  const litersUsed = kmPerL > 0 ? tripDistance / kmPerL : 0;
  const costLkr = Math.round(litersUsed * fuelPrice);

  return (
    <div className="w-[430px] max-h-[545px] rounded-2xl bg-[#090e18]/95 border border-cyan-400/25 text-white flex flex-col overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Gauge size={16} className="text-cyan-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">GPS Intelligence & Performance</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer">
          <X size={15} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex px-3.5 py-2 border-b border-white/10 bg-black/30">
        {([
          ['LIVE', 'GPS & Pin', Compass],
          ['PERF', '0–100 & G-Force', Timer],
          ['FUEL', 'Trip & LKR', Fuel],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center py-1.5 rounded-xl text-xs font-bold mr-1.5 last:mr-0 cursor-pointer ${
              tab === id ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            <Icon size={13} className="mr-1.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {tab === 'LIVE' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase">Exact GPS Speed</div>
                <div className="text-2xl font-mono font-bold text-cyan-300 mt-0.5">{speed.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h</span></div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase">Satellites / Accuracy</div>
                <div className="text-lg font-mono font-bold text-emerald-400 mt-1">
                  {gpsMeta.hasFix ? `${gpsMeta.satsUsed} LOCKED • ±${gpsMeta.accuracy}m` : 'SEARCHING...'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase">Compass Heading</div>
                <div className="text-xl font-mono font-bold text-white mt-0.5">{getCompassDir(gpsMeta.heading)} ({gpsMeta.heading}°)</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase">Altitude</div>
                <div className="text-xl font-mono font-bold text-sky-300 mt-0.5">{gpsMeta.altitude} m</div>
              </div>
            </div>

            {/* Smart Speed Limit Selector */}
            <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold flex items-center text-slate-200">
                  <ShieldAlert size={13} className="text-amber-400 mr-1.5" /> Overspeed Alert Limit
                </span>
                <span className="font-mono text-amber-300 font-bold">{speedLimit} km/h</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[50, 70, 80, 100, 120].map((lim) => (
                  <button
                    key={lim}
                    onClick={() => useCarStore.setState({ speedLimit: lim })}
                    className={`py-1.5 rounded-lg font-mono font-bold cursor-pointer ${
                      speedLimit === lim ? 'bg-red-500 text-white' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {lim}
                  </button>
                ))}
              </div>
            </div>

            {/* Offline Parking Pin */}
            <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center"><MapPin size={13} className="text-cyan-400 mr-1.5" /> Parking Pin</span>
                <button onClick={savePin} className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold cursor-pointer">
                  Save Spot
                </button>
              </div>
              <div className="text-[11px] text-slate-400">
                {parkedPin ? `Saved ${parkedPin.time} • ${parkedPin.lat}, ${parkedPin.lng}` : 'Tap Save Spot when parked'}
              </div>
              {parkedPin && (
                <button
                  onClick={() => CarHardware.openGeoIntent(`geo:${parkedPin.lat},${parkedPin.lng}?q=${parkedPin.lat},${parkedPin.lng}(Parked+Allion+240)`)}
                  className="w-full py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-semibold flex items-center justify-center cursor-pointer"
                >
                  <Navigation size={12} className="mr-1.5" /> Navigate Back to Car
                </button>
              )}
            </div>
          </>
        )}

        {tab === 'PERF' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-center">
                <div className="text-[10px] text-slate-400">0–60 KM/H</div>
                <div className="text-xl font-mono font-bold text-cyan-400 mt-1">{time60 !== null ? `${time60}s` : '--'}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-center">
                <div className="text-[10px] text-slate-400">0–100 KM/H</div>
                <div className="text-xl font-mono font-bold text-amber-400 mt-1">{time100 !== null ? `${time100}s` : '--'}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-center">
                <div className="text-[10px] text-slate-400">BEST 0–100</div>
                <div className="text-xl font-mono font-bold text-emerald-400 mt-1">{best100 !== null ? `${best100}s` : '--'}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10">
              <div className="flex justify-between mb-2">
                <span className="font-semibold flex items-center"><Activity size={14} className="text-cyan-400 mr-1.5" /> Live Longitudinal G-Force</span>
                <span className="font-mono font-bold text-cyan-300">{gForce} G</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${gForce >= 0 ? 'bg-emerald-400' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(100, Math.abs(gForce) * 85)}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between">
              <div>
                <div className="font-bold">Timer: <span className="text-cyan-400">{dragState}</span></div>
                <div className="text-[11px] text-slate-400">Stop at 0.0 km/h, Arm & Launch</div>
              </div>
              <button
                onClick={() => { setTime60(null); setTime100(null); setDragState('ARMED'); }}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold cursor-pointer"
              >
                Arm Timer
              </button>
            </div>
          </>
        )}

        {tab === 'FUEL' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400">TRIP DIST</div>
                <div className="text-lg font-mono font-bold text-white mt-0.5">{tripDistance.toFixed(2)} km</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400">PEAK SPEED</div>
                <div className="text-lg font-mono font-bold text-amber-400 mt-0.5">{peakSpeed.toFixed(1)}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400">TRIP COST</div>
                <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">Rs. {costLkr}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 mb-1">Petrol Price (LKR / L)</div>
                <input
                  type="number"
                  value={fuelPrice}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 0;
                    setFuelPrice(v);
                    localStorage.setItem('allion_fuel_price', String(v));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white font-mono"
                />
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 mb-1">Allion 240 Economy (km/L)</div>
                <input
                  type="number"
                  step="0.5"
                  value={kmPerL}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 1;
                    setKmPerL(v);
                    localStorage.setItem('allion_kml', String(v));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white font-mono"
                />
              </div>
            </div>

            <button
              onClick={() => {
                useCarStore.setState({ tripDistance: 0 });
                setPeakSpeed(0);
                localStorage.setItem('allion_peak_speed', '0');
              }}
              className="w-full py-2 rounded-xl bg-white/10 text-slate-200 font-semibold flex items-center justify-center cursor-pointer"
            >
              <RotateCcw size={13} className="mr-1.5" /> Reset Trip & Peak Speed
            </button>
          </>
        )}
      </div>
    </div>
  );
};