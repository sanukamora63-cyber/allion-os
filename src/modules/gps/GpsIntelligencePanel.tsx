import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Compass,
  Fuel,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldAlert,
  Timer,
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
    heading: 0, altitude: 0, accuracy: 0, satsUsed: 0, lat: null as number | null, lng: null as number | null, hasFix: false,
  });

  const [peakSpeed, setPeakSpeed] = useState<number>(() => Number(localStorage.getItem('allion_peak_speed') || '0'));
  const [gForce, setGForce] = useState(0);
  const prevRef = useRef({ v: 0, t: Date.now() });

  const [dragState, setDragState] = useState<'IDLE' | 'ARMED' | 'RUNNING' | 'DONE'>('IDLE');
  const [time60, setTime60] = useState<number | null>(null);
  const [time100, setTime100] = useState<number | null>(null);
  const [best100, setBest100] = useState<number | null>(() => {
    const v = localStorage.getItem('allion_best_100');
    return v ? Number(v) : null;
  });
  const dragStartRef = useRef(0);

  const [fuelPrice, setFuelPrice] = useState<number>(() => Number(localStorage.getItem('allion_fuel_price') || '311'));
  const [kmPerL, setKmPerL] = useState<number>(() => Number(localStorage.getItem('allion_kml') || '12.5'));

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

  const costLkr = Math.round((kmPerL > 0 ? tripDistance / kmPerL : 0) * fuelPrice);

  return (
    <div className="w-full max-w-3xl mx-auto text-white space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">GPS & Performance</h2>
          <p className="text-xs text-white/45 mt-0.5">Live satellite telemetry, 0–100 drag timer & LKR trip computer</p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Controls
        </button>
      </div>

      {/* Minimal Segmented Tabs */}
      <div className="flex p-1 rounded-xl bg-[#13151b] border border-white/[0.06]">
        {([
          ['LIVE', 'GPS & Parking', Compass],
          ['PERF', '0–100 & G-Force', Timer],
          ['FUEL', 'Trip & Fuel (LKR)', Fuel],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === id ? 'bg-[#252832] text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Icon size={14} className="mr-1.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'LIVE' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Exact Speed</div>
              <div className="text-2xl font-mono font-light mt-1">{speed.toFixed(1)}</div>
              <div className="text-[10px] text-white/35">KM/H</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Satellites</div>
              <div className="text-2xl font-mono font-light mt-1">{gpsMeta.hasFix ? gpsMeta.satsUsed : '--'}</div>
              <div className="text-[10px] text-white/35">{gpsMeta.hasFix ? `±${gpsMeta.accuracy}m` : 'Searching'}</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Heading</div>
              <div className="text-2xl font-mono font-light mt-1">{getCompassDir(gpsMeta.heading)}</div>
              <div className="text-[10px] text-white/35">{gpsMeta.heading}°</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Altitude</div>
              <div className="text-2xl font-mono font-light mt-1">{gpsMeta.altitude}</div>
              <div className="text-[10px] text-white/35">Meters</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center">
              <ShieldAlert size={16} className="text-white/60 mr-3" />
              <div>
                <div className="text-sm font-medium">Speed Limit Warning</div>
                <div className="text-xs text-white/45">Alerts when exceeding {speedLimit} km/h</div>
              </div>
            </div>
            <div className="flex items-center">
              {[50, 70, 80, 100, 120].map((lim) => (
                <button
                  key={lim}
                  onClick={() => useCarStore.setState({ speedLimit: lim })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono ml-1.5 cursor-pointer ${
                    speedLimit === lim ? 'bg-white text-black font-semibold' : 'bg-[#1f222b] text-white/70'
                  }`}
                >
                  {lim}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center">
              <MapPin size={16} className="text-white/60 mr-3" />
              <div>
                <div className="text-sm font-medium">Offline Parking Pin</div>
                <div className="text-xs text-white/45">
                  {parkedPin ? `Saved ${parkedPin.time} • ${parkedPin.lat}, ${parkedPin.lng}` : 'No parked location saved'}
                </div>
              </div>
            </div>
            <div className="flex items-center">
              <button onClick={savePin} className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer">
                Save Pin
              </button>
              {parkedPin && (
                <button
                  onClick={() => CarHardware.openGeoIntent(`geo:${parkedPin.lat},${parkedPin.lng}?q=${parkedPin.lat},${parkedPin.lng}(Allion+240)`)}
                  className="ml-2 px-3.5 py-2 rounded-xl bg-[#222530] text-white text-xs font-medium flex items-center cursor-pointer"
                >
                  <Navigation size={13} className="mr-1.5" /> Route
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'PERF' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">0–60 KM/H</div>
              <div className="text-3xl font-mono font-light mt-1">{time60 !== null ? `${time60}s` : '--'}</div>
            </div>
            <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">0–100 KM/H</div>
              <div className="text-3xl font-mono font-light mt-1">{time100 !== null ? `${time100}s` : '--'}</div>
            </div>
            <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">Personal Best</div>
              <div className="text-3xl font-mono font-light mt-1">{best100 !== null ? `${best100}s` : '--'}</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
            <div className="flex justify-between text-xs mb-2.5">
              <span className="text-white/70 flex items-center"><Activity size={14} className="mr-2" /> Longitudinal G-Force</span>
              <span className="font-mono text-white">{gForce} G</span>
            </div>
            <div className="w-full h-1.5 bg-[#232630] rounded-full overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-100"
                style={{ width: `${Math.min(100, Math.abs(gForce) * 85)}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Drag Timer Status: {dragState}</div>
              <div className="text-xs text-white/45">Stop at 0.0 km/h, arm timer, then launch</div>
            </div>
            <button
              onClick={() => { setTime60(null); setTime100(null); setDragState('ARMED'); }}
              className="px-5 py-2.5 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer"
            >
              Arm Timer
            </button>
          </div>
        </div>
      )}

      {tab === 'FUEL' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">Trip Distance</div>
              <div className="text-2xl font-mono font-light mt-1">{tripDistance.toFixed(2)} km</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">Peak Speed</div>
              <div className="text-2xl font-mono font-light mt-1">{peakSpeed.toFixed(1)} km/h</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">Estimated Cost</div>
              <div className="text-2xl font-mono font-light mt-1">Rs. {costLkr}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45 mb-2">Petrol Price (LKR / Liter)</div>
              <input
                type="number"
                value={fuelPrice}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  setFuelPrice(v);
                  localStorage.setItem('allion_fuel_price', String(v));
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#0c0d11] border border-white/[0.08] text-white font-mono text-sm outline-none"
              />
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45 mb-2">Allion 240 Economy (km / L)</div>
              <input
                type="number"
                step="0.5"
                value={kmPerL}
                onChange={(e) => {
                  const v = Number(e.target.value) || 1;
                  setKmPerL(v);
                  localStorage.setItem('allion_kml', String(v));
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#0c0d11] border border-white/[0.08] text-white font-mono text-sm outline-none"
              />
            </div>
          </div>

          <button
            onClick={() => {
              useCarStore.setState({ tripDistance: 0 });
              setPeakSpeed(0);
              localStorage.setItem('allion_peak_speed', '0');
            }}
            className="px-4 py-2.5 rounded-xl bg-[#181a21] text-white/80 text-xs font-medium flex items-center cursor-pointer"
          >
            <RotateCcw size={13} className="mr-2" /> Reset Trip & Peak Speed
          </button>
        </div>
      )}
    </div>
  );
};