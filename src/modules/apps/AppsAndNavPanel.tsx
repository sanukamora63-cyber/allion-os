import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Fuel,
  MapPin,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import { CarHardware, type CarFunctionType, type InstalledApp } from '../../core/native/carHardware';
import { useCarStore } from '../../core/store/useCarStore';
import { OfficialAppLogo } from '../../core/ui/OfficialAppLogos';

export const AppDrawerPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadApps = () => {
    CarHardware.getInstalledApps().then(setApps);
  };

  useEffect(() => {
    loadApps();
  }, []);

  const triggerFn = async (type: CarFunctionType, label: string) => {
    const ok = await CarHardware.launchCarFunction(type);
    if (!ok) {
      setStatusMsg(`${label} not detected on this device — install it or bind it in Setup → Hardware Links.`);
      setTimeout(() => setStatusMsg(null), 3200);
    }
  };

  const filtered = query.trim()
    ? apps.filter(
        (a) =>
          a.name.toLowerCase().includes(query.toLowerCase()) ||
          a.packageName.toLowerCase().includes(query.toLowerCase())
      )
    : apps;

  const featuredApps: { type: CarFunctionType; label: string; logoKey: string }[] = [
    { type: 'YOUTUBE', label: 'YouTube', logoKey: 'youtube' },
    { type: 'MAPS', label: 'Google Maps', logoKey: 'maps' },
    { type: 'SPOTIFY', label: 'Spotify', logoKey: 'spotify' },
    { type: 'YTMUSIC', label: 'YT Music', logoKey: 'ytmusic' },
    { type: 'RADIO', label: 'FM Radio', logoKey: 'radio' },
    { type: 'BLUETOOTH', label: 'Bluetooth', logoKey: 'bluetooth' },
    { type: 'EQUALIZER', label: 'DSP EQ', logoKey: 'equalizer' },
    { type: 'SETTINGS', label: 'Settings', logoKey: 'settings' },
  ];

  return (
    <div className="w-full h-full flex flex-col text-white">
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">Car Apps & Android OS</h2>
          <p className="text-xs text-white/45 mt-0.5">
            Direct Android head unit app launcher with official icons
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={loadApps}
            className="flex items-center px-3 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/75 hover:text-white cursor-pointer"
          >
            <RefreshCw size={13} className="mr-1.5" /> Scan Apps
          </button>
          <button
            onClick={() => setActiveModule('HOME')}
            className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/85 hover:text-white cursor-pointer"
          >
            <ArrowLeft size={14} className="mr-1.5" /> Vehicle
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mt-3 px-4 py-2 rounded-xl bg-[#1d1f26] border border-[#E6A94C]/35 text-xs text-white/90">
          {statusMsg}
        </div>
      )}

      {/* Featured Quick Launch Strip with Official Brand Logos */}
      <div className="grid grid-cols-8 gap-2.5 py-4 border-b border-white/[0.08]">
        {featuredApps.map(({ type, label, logoKey }) => (
          <button
            key={type}
            onClick={() => triggerFn(type, label)}
            className="flex flex-col items-center justify-center py-3 px-2 rounded-2xl bg-[#14161c] hover:bg-[#1e212a] border border-white/[0.07] active:scale-95 transition-all cursor-pointer"
          >
            <div className="mb-2">
              <OfficialAppLogo id={logoKey} size={36} />
            </div>
            <span className="text-[11px] font-medium text-white/90 truncate w-full text-center">
              {label}
            </span>
          </button>
        ))}
      </div>

      {/* All Installed Android Apps Grid */}
      <div className="flex items-center justify-between py-3.5">
        <span className="text-xs font-medium text-white/50 uppercase tracking-widest">
          All Android Apps ({apps.length})
        </span>
        <input
          type="text"
          placeholder="Search installed apps..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-64 px-3.5 py-1.5 rounded-xl bg-[#14161c] border border-white/[0.08] text-xs text-white placeholder-white/35 outline-none"
        />
      </div>

      <div className="flex-1 overflow-y-auto grid grid-cols-6 gap-3 pb-4">
        {filtered.map((app) => {
          const officialFallback = OfficialAppLogo({ id: `${app.packageName} ${app.name}`, size: 44 });
          return (
            <button
              key={app.packageName}
              onClick={() => CarHardware.launchApp(app.packageName)}
              className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-[#12141a] hover:bg-[#1c1f29] border border-white/[0.06] active:scale-95 transition-all cursor-pointer"
            >
              {app.icon ? (
                <img src={app.icon} alt={app.name} className="w-11 h-11 rounded-xl mb-2 object-contain" />
              ) : officialFallback ? (
                <div className="mb-2">{officialFallback}</div>
              ) : (
                <div className="w-11 h-11 rounded-xl mb-2 bg-[#232733] text-white/85 flex items-center justify-center font-semibold text-base">
                  {app.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="text-xs font-medium text-white/90 truncate w-full text-center">
                {app.name}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const NavHubPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const openQuery = (q: string) => CarHardware.openGeoIntent(`geo:0,0?q=${encodeURIComponent(q)}`);

  return (
    <div className="w-full max-w-2xl mx-auto text-white space-y-6">
      <div className="flex items-center justify-between pb-5 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">Location & Navigation</h2>
          <p className="text-xs text-white/45 mt-0.5">Launch Google Maps, Waze & instant Sri Lanka routes</p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Vehicle
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => CarHardware.launchCarFunction('MAPS')}
          className="py-4 px-5 rounded-2xl bg-[#14161c] hover:bg-[#1e212a] border border-white/10 font-semibold text-sm flex items-center justify-center active:scale-95 cursor-pointer"
        >
          <span className="mr-3"><OfficialAppLogo id="maps" size={26} /></span>
          <span>Open Google Maps</span>
        </button>
        <button
          onClick={() => CarHardware.launchCarFunction('WAZE')}
          className="py-4 px-5 rounded-2xl bg-[#14161c] hover:bg-[#1e212a] border border-white/10 font-semibold text-sm flex items-center justify-center active:scale-95 cursor-pointer"
        >
          <span className="mr-3"><OfficialAppLogo id="waze" size={26} /></span>
          <span>Open Waze</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          ['Fuel station near me', 'Nearest Fuel Station', Fuel],
          ['Kandy, Sri Lanka', 'Kandy City', MapPin],
          ['Rikillagaskada, Sri Lanka', 'Rikillagaskada (Home)', MapPin],
          ['Colombo, Sri Lanka', 'Colombo', Navigation],
        ].map(([q, label, Icon]: any) => (
          <button
            key={label}
            onClick={() => openQuery(q)}
            className="p-4 rounded-2xl bg-[#14161c] hover:bg-[#1e212a] border border-white/[0.06] flex items-center text-left active:scale-95 cursor-pointer"
          >
            <Icon size={18} className="text-[#E6A94C] mr-3 shrink-0" />
            <span className="text-sm font-medium text-white/90">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};