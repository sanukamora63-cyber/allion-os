import React, { useEffect, useState } from 'react';
import { Minus, Navigation, Plus } from 'lucide-react';
import { OfficialAppLogo } from '../../core/ui/OfficialAppLogos';

interface LatLng {
  lat: number;
  lng: number;
}

interface TownNode {
  name: string;
  lat: number;
  lng: number;
  major?: boolean;
}

// Embedded 100% Offline Sri Lanka & Central Province Town Coordinates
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
  { name: 'Walapane', lat: 7.0990, lng: 80.8580 },
  { name: 'Ragala', lat: 7.0245, lng: 80.8535 },
  { name: 'Nawalapitiya', lat: 7.0540, lng: 80.5340 },
  { name: 'Colombo', lat: 6.9271, lng: 79.8612, major: true },
  { name: 'Kaduwela', lat: 6.9357, lng: 79.9843 },
  { name: 'Gampaha', lat: 7.0873, lng: 80.0144 },
  { name: 'Negombo', lat: 7.2008, lng: 79.8737 },
  { name: 'Galle', lat: 6.0535, lng: 80.2210, major: true },
  { name: 'Ella', lat: 6.8667, lng: 81.0466 },
];

// Embedded 100% Offline Major Road Polylines (Real Lat/Lng)
const SL_ROADS: { name: string; primary?: boolean; pts: [number, number][] }[] = [
  // B364 / B413: Kandy -> Tennekumbura -> Talatuoya -> Marassana -> Hanguranketha -> Rikillagaskada -> Ragala -> Nuwara Eliya
  {
    name: 'Rikillagaskada-Kandy',
    primary: true,
    pts: [
      [7.2906, 80.6337], [7.2870, 80.6480], [7.2830, 80.6650], [7.2690, 80.6780],
      [7.2535, 80.6920], [7.2350, 80.7150], [7.2165, 80.7355], [7.1920, 80.7610],
      [7.1670, 80.7830], [7.1510, 80.7850], [7.1369, 80.7858], [7.1150, 80.8180],
      [7.0990, 80.8580], [7.0620, 80.8560], [7.0245, 80.8535], [6.9850, 80.8220],
      [6.9497, 80.7891],
    ],
  },
  // A1 Highway: Colombo -> Kegalle -> Mawanella -> Kadugannawa -> Pilimathalawa -> Peradeniya -> Kandy
  {
    name: 'A1',
    primary: true,
    pts: [
      [6.9271, 79.8612], [6.9850, 79.9600], [7.0873, 80.0144], [7.1720, 80.1550],
      [7.2513, 80.3464], [7.2528, 80.4458], [7.2547, 80.5245], [7.2665, 80.5520],
      [7.2697, 80.5938], [7.2810, 80.6140], [7.2906, 80.6337],
    ],
  },
  // A26: Kandy -> Kundasale -> Digana -> Teldeniya
  {
    name: 'A26',
    primary: true,
    pts: [
      [7.2830, 80.6650], [7.2810, 80.6960], [7.2910, 80.7180], [7.2980, 80.7365],
      [7.3025, 80.7685], [7.3180, 80.8250],
    ],
  },
  // A9: Kandy -> Katugastota -> Matale -> Dambulla
  {
    name: 'A9',
    primary: true,
    pts: [
      [7.2906, 80.6337], [7.3120, 80.6290], [7.3315, 80.6258], [7.3950, 80.6240],
      [7.4675, 80.6234], [7.6500, 80.6380], [7.8731, 80.6517],
    ],
  },
  // A5: Peradeniya -> Gampola -> Pussellawa -> Nuwara Eliya
  {
    name: 'A5',
    primary: true,
    pts: [
      [7.2697, 80.5938], [7.2180, 80.5810], [7.1643, 80.5696], [7.1320, 80.6050],
      [7.1055, 80.6375], [7.0350, 80.7120], [6.9497, 80.7891],
    ],
  },
  // A10: Katugastota -> Kurunegala
  {
    name: 'A10',
    pts: [
      [7.3315, 80.6258], [7.3750, 80.5400], [7.4300, 80.4550], [7.4863, 80.3647],
    ],
  },
  // Kandy Lake & City Ring
  {
    name: 'KandyRing',
    pts: [
      [7.2906, 80.6337], [7.2945, 80.6410], [7.2925, 80.6495], [7.2875, 80.6465], [7.2906, 80.6337],
    ],
  },
];

function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function compassDir(deg: number) {
  const d = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return d[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

interface LiveOfflineMapProps {
  speedLimit: number;
  onOpenMaps: () => void;
  onOpenTelemetry: () => void;
}

export const LiveOfflineMap: React.FC<LiveOfflineMapProps> = ({
  speedLimit,
  onOpenMaps,
  onOpenTelemetry,
}) => {
  // Default center near Kandy / Rikillagaskada until live GPS locks
  const [pos, setPos] = useState<LatLng>({ lat: 7.2165, lng: 80.7355 });
  const [heading, setHeading] = useState<number>(0);
  const [alt, setAlt] = useState<number>(480);
  const [sats, setSats] = useState<number>(0);
  const [hasFix, setHasFix] = useState<boolean>(false);
  const [trail, setTrail] = useState<LatLng[]>([]);
  // Zoom scale in pixels per kilometer (higher = closer)
  const [pxPerKm, setPxPerKm] = useState<number>(22);

  useEffect(() => {
    const id = window.setInterval(() => {
      const g = (window as any).__allionGps;
      if (g && typeof g.lat === 'number' && typeof g.lng === 'number' && g.hasFix) {
        const nextPos = { lat: g.lat, lng: g.lng };
        setPos(nextPos);
        setHeading(Math.round(g.heading || 0));
        setAlt(Math.round(g.altitude || 0));
        setSats(g.satellitesUsed || 0);
        setHasFix(true);

        setTrail((prev) => {
          const last = prev[prev.length - 1];
          if (!last || haversineKm(last, nextPos) > 0.015) {
            const updated = [...prev, nextPos];
            return updated.length > 240 ? updated.slice(updated.length - 240) : updated;
          }
          return prev;
        });
      }
    }, 350);
    return () => window.clearInterval(id);
  }, []);

  // Project any real (lat, lng) into SVG space centered on the car with Heading-Up rotation!
  const cx = 210;
  const cy = 132;
  const cosLat = Math.cos((pos.lat * Math.PI) / 180);
  const rotRad = (-heading * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  const project = (lat: number, lng: number) => {
    const dxKm = (lng - pos.lng) * 111.32 * cosLat;
    const dyKm = -(lat - pos.lat) * 110.574; // North is negative Y
    const rx = (dxKm * cosR - dyKm * sinR) * pxPerKm;
    const ry = (dxKm * sinR + dyKm * cosR) * pxPerKm;
    return { x: cx + rx, y: cy + ry };
  };

  // Find nearest Sri Lanka town 100% offline
  let nearest = SL_TOWNS[0];
  let minKm = 9999;
  for (const t of SL_TOWNS) {
    const d = haversineKm(pos, t);
    if (d < minKm) {
      minKm = d;
      nearest = t;
    }
  }

  const trailPointsStr = trail
    .map((p) => {
      const pt = project(p.lat, p.lng);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      onClick={onOpenMaps}
      className="lux-card rounded-[24px] h-[34%] relative overflow-hidden cursor-pointer select-none"
    >
      {/* 100% OFFLINE LIVE MOVING & HEADING-UP VECTOR GPS MAP */}
      <svg
        viewBox="0 0 420 210"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full block"
      >
        <defs>
          <linearGradient id="offlineMapBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#161c25" />
            <stop offset="100%" stopColor="#0d1117" />
          </linearGradient>
          <filter id="liveTrailGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="420" height="210" fill="url(#offlineMapBg)" />

        {/* Subtle Distance Radar Rings around Car */}
        <circle cx={cx} cy={cy} r={pxPerKm * 2} fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={pxPerKm * 5} fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />

        {/* Offline Sri Lanka Major Highway Network */}
        {SL_ROADS.map((road) => {
          const d = road.pts
            .map(([lat, lng], i) => {
              const p = project(lat, lng);
              return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <path
              key={road.name}
              d={d}
              fill="none"
              stroke={road.primary ? '#334155' : '#242e3d'}
              strokeWidth={road.primary ? 4.2 : 2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Live Glowing Champagne-Gold Driven Breadcrumb Trail (100% Offline) */}
        {trail.length > 1 && (
          <>
            <polyline
              points={trailPointsStr}
              fill="none"
              stroke="#E6A94C"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#liveTrailGlow)"
              opacity="0.7"
            />
            <polyline
              points={trailPointsStr}
              fill="none"
              stroke="#fff4d6"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Offline Nearby Towns Labels */}
        {SL_TOWNS.map((t) => {
          const p = project(t.lat, t.lng);
          if (p.x < -20 || p.x > 440 || p.y < -15 || p.y > 225) return null;
          return (
            <g key={t.name}>
              <circle
                cx={p.x}
                cy={p.y}
                r={t.major ? 3.2 : 2.2}
                fill={t.major ? '#E6A94C' : '#94a3b8'}
                opacity="0.85"
              />
              <text
                x={p.x + 6}
                y={p.y + 3}
                fill={t.major ? '#e2e8f0' : '#94a3b8'}
                fontSize={t.major ? '10' : '8.5'}
                fontFamily="system-ui, sans-serif"
                fontWeight={t.major ? '600' : '400'}
              >
                {t.name}
              </text>
            </g>
          );
        })}

        {/* Live Car Position Arrow (Always Centered & Pointing Ahead) */}
        <circle cx={cx} cy={cy} r="15" fill="rgba(230,169,76,0.22)" />
        <polygon
          points={`${cx},${cy - 12} ${cx + 9},${cy + 8} ${cx},${cy + 3} ${cx - 9},${cy + 8}`}
          fill="#ffffff"
          stroke="#E6A94C"
          strokeWidth="1.6"
        />
      </svg>

      {/* Top-Left Live Offline Location Pill */}
      <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-[#0c0f15]/90 border border-white/15 flex items-center">
        <span className="mr-2">
          {hasFix ? (
            <Navigation size={14} className="text-[#E6A94C]" />
          ) : (
            <OfficialAppLogo id="maps" size={16} />
          )}
        </span>
        <span className="text-xs font-medium text-white">
          {hasFix
            ? `${nearest.name} • ${minKm.toFixed(1)} km`
            : `Offline GPS • ${nearest.name}`}
        </span>
      </div>

      {/* Top-Right Authentic Speed Limit Sign */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpenTelemetry();
        }}
        className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white border-[3.5px] border-[#d92d20] text-[#090a0d] font-bold font-mono text-sm flex items-center justify-center shadow-lg cursor-pointer"
        title="Speed Limit & GPS Intel"
      >
        {speedLimit}
      </button>

      {/* Bottom-Left Offline Zoom Buttons */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 flex items-center space-x-1.5"
      >
        <button
          onClick={() => setPxPerKm((z) => Math.min(180, Math.round(z * 1.45)))}
          className="w-7 h-7 rounded-lg bg-[#0d1016]/90 border border-white/15 flex items-center justify-center text-white/85 active:scale-95 cursor-pointer"
          title="Zoom In"
        >
          <Plus size={13} />
        </button>
        <button
          onClick={() => setPxPerKm((z) => Math.max(6, Math.round(z / 1.45)))}
          className="w-7 h-7 rounded-lg bg-[#0d1016]/90 border border-white/15 flex items-center justify-center text-white/85 active:scale-95 cursor-pointer"
          title="Zoom Out"
        >
          <Minus size={13} />
        </button>
      </div>

      {/* Bottom-Right Live Heading, Altitude & Offline Satellite Lock Pill */}
      <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-[#0d1016]/90 border border-white/15 text-[11px] font-mono text-white/85">
        {hasFix ? `LIVE ${sats}S • ` : 'OFFLINE • '}
        {compassDir(heading)} {heading}° • {alt}m
      </div>
    </div>
  );
};