import React, { useEffect, useState } from 'react';
import { Minus, Navigation, Plus } from 'lucide-react';
import { OfficialAppLogo } from '../../core/ui/OfficialAppLogos';

interface LatLng { lat: number; lng: number; }
interface TownNode { name: string; lat: number; lng: number; major?: boolean; }

const SL_TOWNS: TownNode[] = [
  { name: 'Rikillagaskada', lat: 7.1369, lng: 80.7858, major: true },
  { name: 'Hanguranketha', lat: 7.1670, lng: 80.7830 },
  { name: 'Marassana', lat: 7.2165, lng: 80.7355 },
  { name: 'Talatuoya', lat: 7.2535, lng: 80.6920 },
  { name: 'Tennekumbura', lat: 7.2830, lng: 80.6650 },
  { name: 'Kandy', lat: 7.2906, lng: 80.6337, major: true },
  { name: 'Peradeniya', lat: 7.2697, lng: 80.5938, major: true },
  { name: 'Katugastota', lat: 7.3315, lng: 80.6258 },
  { name: 'Kundasale', lat: 7.2810, lng: 80.6960 },
  { name: 'Digana', lat: 7.2980, lng: 80.7365, major: true },
  { name: 'Teldeniya', lat: 7.3025, lng: 80.7685 },
  { name: 'Pilimathalawa', lat: 7.2665, lng: 80.5520 },
  { name: 'Kadugannawa', lat: 7.2547, lng: 80.5245 },
  { name: 'Mawanella', lat: 7.2528, lng: 80.4458 },
  { name: 'Kegalle', lat: 7.2513, lng: 80.3464, major: true },
  { name: 'Gampola', lat: 7.1643, lng: 80.5696, major: true },
  { name: 'Pussellawa', lat: 7.1055, lng: 80.6375 },
  { name: 'Nuwara Eliya', lat: 6.9497, lng: 80.7891, major: true },
  { name: 'Matale', lat: 7.4675, lng: 80.6234, major: true },
  { name: 'Dambulla', lat: 7.8731, lng: 80.6517, major: true },
  { name: 'Kurunegala', lat: 7.4863, lng: 80.3647, major: true },
  { name: 'Colombo', lat: 6.9271, lng: 79.8612, major: true },
];

const SL_ROADS: { name: string; primary?: boolean; pts: [number, number][] }[] = [
  {
    name: 'Rikillagaskada-Kandy', primary: true,
    pts: [
      [7.2906, 80.6337], [7.2870, 80.6480], [7.2830, 80.6650], [7.2690, 80.6780],
      [7.2535, 80.6920], [7.2350, 80.7150], [7.2165, 80.7355], [7.1920, 80.7610],
      [7.1670, 80.7830], [7.1369, 80.7858], [7.0990, 80.8580], [6.9497, 80.7891],
    ],
  },
  {
    name: 'A1', primary: true,
    pts: [
      [6.9271, 79.8612], [7.0873, 80.0144], [7.2513, 80.3464], [7.2528, 80.4458],
      [7.2547, 80.5245], [7.2665, 80.5520], [7.2697, 80.5938], [7.2906, 80.6337],
    ],
  },
  {
    name: 'A26', primary: true,
    pts: [[7.2830, 80.6650], [7.2810, 80.6960], [7.2980, 80.7365], [7.3025, 80.7685]],
  },
  {
    name: 'A9', primary: true,
    pts: [[7.2906, 80.6337], [7.3315, 80.6258], [7.4675, 80.6234], [7.8731, 80.6517]],
  },
  {
    name: 'A5', primary: true,
    pts: [[7.2697, 80.5938], [7.1643, 80.5696], [7.1055, 80.6375], [6.9497, 80.7891]],
  },
  {
    name: 'KandyRing',
    pts: [[7.2906, 80.6337], [7.2945, 80.6410], [7.2925, 80.6495], [7.2875, 80.6465], [7.2906, 80.6337]],
  },
];

function isInsideSriLanka(lat: number, lng: number) {
  return lat >= 5.5 && lat <= 10.2 && lng >= 79.2 && lng <= 82.2;
}

function haversineKm(a: LatLng, b: LatLng) {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function compassDir(deg: number) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export const LiveOfflineMap: React.FC<{
  speedLimit: number;
  onOpenMaps: () => void;
  onOpenTelemetry: () => void;
}> = ({ speedLimit, onOpenMaps, onOpenTelemetry }) => {
  const [pos, setPos] = useState<LatLng>({ lat: 7.2830, lng: 80.6650 });
  const [heading, setHeading] = useState(315);
  const [alt, setAlt] = useState(480);
  const [sats, setSats] = useState(0);
  const [hasFix, setHasFix] = useState(false);
  const [trail, setTrail] = useState<LatLng[]>([]);
  const [pxPerKm, setPxPerKm] = useState(16);

  useEffect(() => {
    const id = window.setInterval(() => {
      const g = (window as any).__allionGps;
      if (g && typeof g.lat === 'number' && typeof g.lng === 'number' && g.hasFix) {
        if (!isInsideSriLanka(g.lat, g.lng)) return;
        const nextPos = { lat: g.lat, lng: g.lng };
        setPos(nextPos);
        setHeading(Math.round(g.heading || 0));
        setAlt(Math.round(g.altitude || 0));
        setSats(g.satellitesUsed || 0);
        setHasFix(true);
        setTrail((prev) => {
          const last = prev[prev.length - 1];
          if (!last || haversineKm(last, nextPos) > 0.015) {
            const u = [...prev, nextPos];
            return u.length > 240 ? u.slice(-240) : u;
          }
          return prev;
        });
      }
    }, 350);
    return () => window.clearInterval(id);
  }, []);

  const cx = 210, cy = 122;
  const cosLat = Math.cos((pos.lat * Math.PI) / 180);
  const rotRad = (-heading * Math.PI) / 180;
  const cosR = Math.cos(rotRad), sinR = Math.sin(rotRad);

  const project = (lat: number, lng: number) => {
    const dxKm = (lng - pos.lng) * 111.32 * cosLat;
    const dyKm = -(lat - pos.lat) * 110.574;
    return { x: cx + (dxKm * cosR - dyKm * sinR) * pxPerKm, y: cy + (dxKm * sinR + dyKm * cosR) * pxPerKm };
  };

  let nearest = SL_TOWNS[0], minKm = 9999;
  for (const t of SL_TOWNS) {
    const d = haversineKm(pos, t);
    if (d < minKm) { minKm = d; nearest = t; }
  }

  const trailStr = trail.map((p) => { const pt = project(p.lat, p.lng); return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`; }).join(' ');

  return (
    <div onClick={onOpenMaps} className="apple-card rounded-[24px] h-[34%] relative overflow-hidden cursor-pointer select-none">
      <svg viewBox="0 0 420 210" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full block">
        <defs>
          <linearGradient id="offlineMapBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18202c" />
            <stop offset="100%" stopColor="#0f141c" />
          </linearGradient>
        </defs>
        <rect width="420" height="210" fill="url(#offlineMapBg)" />
        <g stroke="rgba(255,255,255,0.04)" strokeWidth="1">
          <line x1="0" y1="52" x2="420" y2="52" /><line x1="0" y1="105" x2="420" y2="105" /><line x1="0" y1="158" x2="420" y2="158" />
          <line x1="105" y1="0" x2="105" y2="210" /><line x1="210" y1="0" x2="210" y2="210" /><line x1="315" y1="0" x2="315" y2="210" />
        </g>
        <circle cx={cx} cy={cy} r={pxPerKm * 3} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={pxPerKm * 7} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />

        {SL_ROADS.map((road) => (
          <path
            key={road.name}
            d={road.pts.map(([lat, lng], i) => { const p = project(lat, lng); return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join(' ')}
            fill="none"
            stroke={road.primary ? '#3b4a62' : '#293548'}
            strokeWidth={road.primary ? 4.4 : 2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {trail.length > 1 && (
          <polyline points={trailStr} fill="none" stroke="#0A84FF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {SL_TOWNS.map((t) => {
          const p = project(t.lat, t.lng);
          if (p.x < -10 || p.x > 430 || p.y < -10 || p.y > 220) return null;
          return (
            <g key={t.name}>
              <circle cx={p.x} cy={p.y} r={t.major ? 3.2 : 2.2} fill={t.major ? '#0A84FF' : '#94a3b8'} />
              <text x={p.x + 6} y={p.y + 3} fill={t.major ? '#f1f5f9' : '#94a3b8'} fontSize={t.major ? '10' : '8.5'} fontFamily="-apple-system, Inter, sans-serif" fontWeight={t.major ? '600' : '400'}>
                {t.name}
              </text>
            </g>
          );
        })}

        <circle cx={cx} cy={cy} r="15" fill="rgba(10,132,255,0.25)" />
        <polygon points={`${cx},${cy - 12} ${cx + 9},${cy + 8} ${cx},${cy + 3} ${cx - 9},${cy + 8}`} fill="#ffffff" stroke="#0A84FF" strokeWidth="1.6" />
      </svg>

      <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-[#11151d]/90 border border-white/15 flex items-center">
        <span className="mr-2 flex items-center">
          {hasFix ? <Navigation size={13} className="text-[#0A84FF]" /> : <OfficialAppLogo id="maps" size={16} />}
        </span>
        <span className="text-xs font-medium text-white leading-none">
          {hasFix ? `${nearest.name} • ${minKm.toFixed(1)} km` : `${nearest.name} • Kandy`}
        </span>
      </div>

      <button
        onClick={(e) => { e.stopPropagation(); onOpenTelemetry(); }}
        className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white border-[3.5px] border-[#d92d20] text-[#090a0d] font-bold tabular-nums text-sm flex items-center justify-center shadow-lg cursor-pointer"
      >
        {speedLimit}
      </button>

      <div onClick={(e) => e.stopPropagation()} className="absolute bottom-3 left-3 flex items-center space-x-1.5">
        <button onClick={() => setPxPerKm((z) => Math.min(180, Math.round(z * 1.45)))} className="w-7 h-7 rounded-lg bg-[#11151d]/90 border border-white/15 flex items-center justify-center text-white/90 cursor-pointer">
          <Plus size={13} />
        </button>
        <button onClick={() => setPxPerKm((z) => Math.max(6, Math.round(z / 1.45)))} className="w-7 h-7 rounded-lg bg-[#11151d]/90 border border-white/15 flex items-center justify-center text-white/90 cursor-pointer">
          <Minus size={13} />
        </button>
      </div>

      <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-[#11151d]/92 border border-white/15 text-[11px] font-medium tabular-nums text-white/90 leading-normal flex items-center">
        {hasFix ? `LIVE ${sats}S • ` : 'OFFLINE • '}
        {compassDir(heading)} {heading}° • {alt}m
      </div>
    </div>
  );
};