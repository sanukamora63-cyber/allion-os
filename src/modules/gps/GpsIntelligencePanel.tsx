import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Calendar,
  Compass,
  Download,
  Fuel,
  MapPin,
  Navigation,
  RotateCcw,
  Share2,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';
import { CarHardware } from '../../core/native/carHardware';
import {
  clearGpxTrack,
  getGeofences,
  getGpxTrack,
  saveGeofences,
  type GeofenceZone,
} from '../../core/sensors/useGpsSpeed';

type GpsTab = 'LIVE' | 'TRACK' | 'SL_PACK';

const SL_2026_POYA_DAYS = [
  'Jan 3 — Duruthu Poya',
  'Feb 1 — Navam Poya',
  'Mar 3 — Medin Poya',
  'Apr 1 — Bak Poya',
  'May 1 — Vesak Poya',
  'May 30 — Poson Poya',
  'Jun 29 — Esala Poya',
  'Jul 28 — Nikini Poya',
  'Aug 27 — Binara Poya',
  'Sep 25 — Vap Poya',
  'Oct 25 — Il Poya',
  'Nov 24 — Unduvap Poya',
  'Dec 23 — Duruthu Poya',
];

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
    constellations: 1,
    lat: null as number | null,
    lng: null as number | null,
    hasFix: false,
    geofenceAlert: '',
  });

  const [peakSpeed, setPeakSpeed] = useState<number>(() => Number(localStorage.getItem('allion_peak_speed') || '0'));
  const [gForce, setGForce] = useState(0);
  const prevRef = useRef({ v: 0, t: Date.now() });

  // 0-100 Timer
  const [dragState, setDragState] = useState<'IDLE' | 'ARMED' | 'RUNNING' | 'DONE'>('IDLE');
  const [time100, setTime100] = useState<number | null>(null);
  const [best100, setBest100] = useState<number | null>(() => {
    const v = localStorage.getItem('allion_best_100');
    return v ? Number(v) : null;
  });
  const dragStartRef = useRef(0);

  // Fuel & SL Rates
  const [fuelPrice, setFuelPrice] = useState<number>(() => Number(localStorage.getItem('allion_fuel_price') || '311'));
  const [kmPerL, setKmPerL] = useState<number>(() => Number(localStorage.getItem('allion_kml') || '12.5'));
  const [usdRate, setUsdRate] = useState<number>(() => Number(localStorage.getItem('allion_usd_lkr') || '292'));

  // Geofences & GPX count
  const [fences, setFences] = useState<GeofenceZone[]>(() => getGeofences());
  const [fenceName, setFenceName] = useState('');
  const [gpxCount, setGpxCount] = useState<number>(() => getGpxTrack().length);
  const [statusNote, setStatusNote] = useState<string | null>(null);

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
        constellations: g.constellations || 1,
        lat: g.lat ?? null,
        lng: g.lng ?? null,
        hasFix: Boolean(g.hasFix),
        geofenceAlert: g.geofenceAlert || '',
      });
      setGpxCount(getGpxTrack().length);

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
          setTime100(null);
          return 'RUNNING';
        }
        if (st === 'RUNNING' && curSpeed >= 100) {
          const el = Number(((now - dragStartRef.current) / 1000).toFixed(2));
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
        return st;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [peakSpeed]);

  const notify = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 2400);
  };

  const handleShareLocation = (isSos = false) => {
    const prefix = isSos ? 'EMERGENCY SOS • Allion 240' : 'Allion 240 Live Location';
    if (gpsMeta.lat !== null && gpsMeta.lng !== null) {
      CarHardware.shareText(
        `${prefix}: https://maps.google.com/?q=${gpsMeta.lat},${gpsMeta.lng} (${speed.toFixed(1)} km/h)`
      );
      notify(isSos ? 'SOS GPS message prepared' : 'Live GPS link shared');
    } else {
      notify('Waiting for GPS fix...');
    }
  };

  const handleAddGeofence = () => {
    if (gpsMeta.lat === null || gpsMeta.lng === null) {
      notify('Need active GPS lock to set zone');
      return;
    }
    const label = fenceName.trim() || `Zone ${fences.length + 1}`;
    const next: GeofenceZone[] = [
      ...fences,
      {
        id: String(Date.now()),
        name: label,
        lat: gpsMeta.lat,
        lng: gpsMeta.lng,
        radiusMeters: 300,
        inside: true,
      },
    ];
    setFences(next);
    saveGeofences(next);
    setFenceName('');
    notify(`Geofence "${label}" saved (300m)`);
  };

  const handleExportGpx = () => {
    const pts = getGpxTrack();
    if (pts.length === 0) {
      notify('No recorded track points yet');
      return;
    }
    const trkpts = pts
      .map((p) => `<trkpt lat="${p.lat}" lon="${p.lng}"><time>${p.time}</time></trkpt>`)
      .join('\n');
    const gpxXml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Allion OS">\n<trk><name>Allion 240 Track</name><trkseg>\n${trkpts}\n</trkseg></trk>\n</gpx>`;
    const blob = new Blob([gpxXml], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `allion240-track-${Date.now()}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${pts.length} GPX points`);
  };

  const costLkr = Math.round((kmPerL > 0 ? tripDistance / kmPerL : 0) * fuelPrice);

  return (
    <div className="w-full max-w-3xl mx-auto text-white space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">GNSS, Track & Sri Lanka Suite</h2>
          <p className="text-xs text-white/45 mt-0.5">
            Kalman-smoothed speed • GPX export • Geofence • Poya & SOS
          </p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#161820] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Vehicle
        </button>
      </div>

      {statusNote && (
        <div className="px-4 py-2 rounded-xl bg-[#181b24] border border-white/10 text-xs text-white/90">
          {statusNote}
        </div>
      )}

      {gpsMeta.geofenceAlert && (
        <div className="px-4 py-2 rounded-xl bg-[#1f1618] border border-red-500/30 text-xs text-red-200">
          Geofence Alert: {gpsMeta.geofenceAlert}
        </div>
      )}

      <div className="flex p-1 rounded-xl bg-[#111319] border border-white/[0.06]">
        {([
          ['LIVE', 'Multi-GNSS & Trip', Compass],
          ['TRACK', 'GPX & Geofence', Download],
          ['SL_PACK', 'SL Poya & SOS', Calendar],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === id ? 'bg-[#232732] text-white' : 'text-white/45 hover:text-white/80'
            }`}
          >
            <Icon size={13} className="mr-1.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'LIVE' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Kalman Speed</div>
              <div className="text-2xl font-mono font-light mt-1">{speed.toFixed(1)}</div>
              <div className="text-[10px] text-white/35">KM/H</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Multi-GNSS</div>
              <div className="text-2xl font-mono font-light mt-1">{gpsMeta.hasFix ? gpsMeta.satsUsed : '--'}</div>
              <div className="text-[10px] text-white/35">
                {gpsMeta.constellations} Constellations • ±{gpsMeta.accuracy}m
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Trip / Cost</div>
              <div className="text-2xl font-mono font-light mt-1">{tripDistance.toFixed(1)}k</div>
              <div className="text-[10px] text-white/35">~Rs. {costLkr}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[11px] text-white/45">Peak / G-Force</div>
              <div className="text-2xl font-mono font-light mt-1">{peakSpeed.toFixed(1)}</div>
              <div className="text-[10px] text-white/35">{gForce} G</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center">
              <ShieldAlert size={15} className="text-white/60 mr-3" />
              <div>
                <div className="text-xs font-medium">Over-Speed Alert</div>
                <div className="text-[11px] text-white/40">Visual & voice alert above {speedLimit} km/h</div>
              </div>
            </div>
            <div className="flex items-center">
              {[50, 70, 80, 100, 120].map((lim) => (
                <button
                  key={lim}
                  onClick={() => useCarStore.setState({ speedLimit: lim })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono ml-1.5 cursor-pointer ${
                    speedLimit === lim ? 'bg-white text-black font-semibold' : 'bg-[#1c1f28] text-white/65'
                  }`}
                >
                  {lim}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center">
              <Timer size={15} className="text-white/60 mr-3" />
              <div>
                <div className="text-xs font-medium">
                  0–100 Timer ({dragState}) • Last: {time100 !== null ? `${time100}s` : '--'} • Best: {best100 !== null ? `${best100}s` : '--'}
                </div>
                <div className="text-[11px] text-white/40 flex items-center mt-0.5">
                  <Activity size={12} className="mr-1" /> Stop at 0.0 km/h, Arm & accelerate
                </div>
              </div>
            </div>
            <button
              onClick={() => { setTime100(null); setDragState('ARMED'); }}
              className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer"
            >
              Arm
            </button>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={() => handleShareLocation(false)}
              className="flex-1 py-2.5 rounded-xl bg-[#161922] border border-white/10 text-xs font-medium flex items-center justify-center cursor-pointer"
            >
              <Share2 size={14} className="mr-2" /> Share Live Location
            </button>
            <button
              onClick={() => CarHardware.launchCarFunction('MAPS')}
              className="flex-1 py-2.5 rounded-xl bg-[#161922] border border-white/10 text-xs font-medium flex items-center justify-center cursor-pointer"
            >
              <Navigation size={14} className="mr-2" /> Open Maps
            </button>
          </div>
        </div>
      )}

      {tab === 'TRACK' && (
        <div className="space-y-3.5">
          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">GPX Track Recorder ({gpxCount} points)</div>
              <div className="text-xs text-white/45 mt-0.5">Auto-records coordinates while driving</div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleExportGpx}
                className="px-3.5 py-2 rounded-xl bg-white text-black text-xs font-semibold flex items-center cursor-pointer"
              >
                <Download size={13} className="mr-1.5" /> Export GPX
              </button>
              <button
                onClick={() => { clearGpxTrack(); setGpxCount(0); notify('Track cleared'); }}
                className="px-3 py-2 rounded-xl bg-[#1d202a] text-white/75 text-xs cursor-pointer"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] space-y-3">
            <div className="text-xs font-medium text-white/80 flex items-center">
              <MapPin size={14} className="mr-2 text-white/55" /> Add 300m Geofence Zone at Current GPS
            </div>
            <div className="flex space-x-2">
              <input
                type="text"
                placeholder="Zone name (e.g. Home, Kandy)"
                value={fenceName}
                onChange={(e) => setFenceName(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#090a0e] border border-white/10 text-xs text-white outline-none"
              />
              <button
                onClick={handleAddGeofence}
                className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer"
              >
                Add Zone
              </button>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {fences.map((f) => (
                <div key={f.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0d0f14] text-xs">
                  <span>{f.name} ({f.radiusMeters}m)</span>
                  <span className="text-white/50 font-mono">{f.inside ? 'INSIDE' : 'OUTSIDE'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'SL_PACK' && (
        <div className="space-y-3.5">
          <div className="p-4 rounded-2xl bg-[#1a1012] border border-red-500/30 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-red-200">Emergency GPS SOS</div>
              <div className="text-xs text-red-200/65 mt-0.5">
                {gpsMeta.lat !== null
                  ? `GPS Ready: ${gpsMeta.lat.toFixed(4)}, ${gpsMeta.lng?.toFixed(4)}`
                  : 'Acquiring GPS coordinates...'}
              </div>
            </div>
            <button
              onClick={() => handleShareLocation(true)}
              className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Send SOS
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[10px] text-white/45 flex items-center"><Fuel size={12} className="mr-1" /> Petrol (LKR/L)</div>
              <input
                type="number"
                value={fuelPrice}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  setFuelPrice(v);
                  localStorage.setItem('allion_fuel_price', String(v));
                }}
                className="w-full mt-1 px-2 py-1 rounded bg-[#090a0e] border border-white/10 font-mono text-sm text-white outline-none"
              />
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[10px] text-white/45">Economy (km/L)</div>
              <input
                type="number"
                step="0.5"
                value={kmPerL}
                onChange={(e) => {
                  const v = Number(e.target.value) || 1;
                  setKmPerL(v);
                  localStorage.setItem('allion_kml', String(v));
                }}
                className="w-full mt-1 px-2 py-1 rounded bg-[#090a0e] border border-white/10 font-mono text-sm text-white outline-none"
              />
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-[10px] text-white/45">USD → LKR Rate</div>
              <input
                type="number"
                value={usdRate}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  setUsdRate(v);
                  localStorage.setItem('allion_usd_lkr', String(v));
                }}
                className="w-full mt-1 px-2 py-1 rounded bg-[#090a0e] border border-white/10 font-mono text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06]">
            <div className="text-xs font-medium text-white/75 mb-2">2026 Sri Lanka Poya Calendar</div>
            <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto text-[11px] text-white/60">
              {SL_2026_POYA_DAYS.map((p) => (
                <div key={p} className="px-2.5 py-1.5 rounded-lg bg-[#0a0c10]">
                  {p}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};