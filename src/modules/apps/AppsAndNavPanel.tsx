import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Compass,
  Fuel,
  MapPin,
  Music,
  Navigation,
  Play,
  Radio,
  Settings,
  Sliders,
} from 'lucide-react';
import { CarHardware, type CarFunctionType, type InstalledApp } from '../../core/native/carHardware';
import { useCarStore } from '../../core/store/useCarStore';

export const AppDrawerPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    CarHardware.getInstalledApps().then(setApps);
  }, []);

  const triggerFn = async (type: CarFunctionType, label: string) => {
    const ok = await CarHardware.launchCarFunction(type);
    if (!ok) {
      setStatusMsg(`${label} not auto-detected — bind it inside System Studio → Link Apps.`);
      setTimeout(() => setStatusMsg(null), 3500);
    }
  };

  const filtered = query.trim()
    ? apps.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
    : apps;

  return (
    <div className="w-full h-full flex flex-col text-white">
      <div className="flex items-center justify-between pb-5 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">Car Apps & Hardware</h2>
          <p className="text-xs text-white/45 mt-0.5">Direct Android Head Unit integration</p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/80 hover:text-white cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Controls
        </button>
      </div>

      {statusMsg && (
        <div className="mt-3 px-4 py-2 rounded-xl bg-[#1d1f26] border border-white/10 text-xs text-white/80">
          {statusMsg}
        </div>
      )}

      {/* Clean Matte Hardware Tiles */}
      <div className="grid grid-cols-6 gap-3 py-5 border-b border-white/[0.08]">
        {([
          ['RADIO', 'FM Radio', Radio],
          ['BLUETOOTH', 'Bluetooth', Bluetooth],
          ['EQUALIZER', 'DSP EQ', Sliders],
          ['YOUTUBE', 'YouTube', Play],
          ['SPOTIFY', 'Music', Music],
          ['SETTINGS', 'Android', Settings],
        ] as [CarFunctionType, string, React.ElementType][]).map(([type, label, Icon]) => (
          <button
            key={type}
            onClick={() => triggerFn(type, label)}
            className="flex flex-col items-center justify-center py-4 rounded-2xl bg-[#14161c] hover:bg-[#1e2129] border border-white/[0.06] active:scale-95 cursor-pointer"
          >
            <Icon size={20} className="text-white/85 mb-2" />
            <span className="text-xs font-medium text-white/85">{label}</span>
          </button>
        ))}
      </div>

      {/* Installed Android Apps with Real Icons */}
      <div className="flex items-center justify-between py-4">
        <span className="text-xs font-medium text-white/50 uppercase tracking-widest">
          Installed Apps ({apps.length})
        </span>
        <input
          type="text"
          placeholder="Search apps..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-60 px-3.5 py-1.5 rounded-xl bg-[#14161c] border border-white/[0.08] text-xs text-white placeholder-white/35 outline-none"
        />
      </div>

      <div className="flex-1 overflow-y-auto grid grid-cols-5 gap-3 pb-4">
        {filtered.map((app) => (
          <button
            key={app.packageName}
            onClick={() => CarHardware.launchApp(app.packageName)}
            className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-[#13151b] hover:bg-[#1d2029] border border-white/[0.05] active:scale-95 cursor-pointer"
          >
            {app.icon ? (
              <img src={app.icon} alt="" className="w-10 h-10 rounded-xl mb-2 object-contain" />
            ) : (
              <div className="w-10 h-10 rounded-xl mb-2 bg-[#222530] text-white/80 flex items-center justify-center font-medium text-sm">
                {app.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="text-xs text-white/85 truncate w-full text-center">{app.name}</div>
          </button>
        ))}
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
          <p className="text-xs text-white/45 mt-0.5">Launch Google Maps & instant Sri Lanka routes</p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Controls
        </button>
      </div>

      <button
        onClick={() => CarHardware.launchCarFunction('MAPS')}
        className="w-full py-4 rounded-2xl bg-white text-black font-semibold text-sm flex items-center justify-center active:scale-95 cursor-pointer"
      >
        <Compass size={17} className="mr-2" /> Open Google Maps
      </button>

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
            <Icon size={18} className="text-white/70 mr-3 shrink-0" />
            <span className="text-sm font-medium text-white/90">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};