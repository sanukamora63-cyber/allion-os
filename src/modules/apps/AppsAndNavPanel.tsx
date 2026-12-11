import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Compass,
  Fuel,
  Grid,
  MapPin,
  Music,
  Navigation,
  Play,
  Radio,
  Settings,
  Sliders,
  X,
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
      setStatusMsg(`${label} not auto-matched — bind it in Studio → Link Apps or tap it below.`);
      setTimeout(() => setStatusMsg(null), 3500);
    }
  };

  const filtered = query.trim()
    ? apps.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
    : apps;

  return (
    <div className="w-[450px] max-h-[545px] rounded-2xl bg-[#090e18]/95 border border-cyan-400/25 text-white flex flex-col overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Grid size={16} className="text-cyan-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">Car Hardware & Android Apps</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer">
          <X size={15} />
        </button>
      </div>

      {statusMsg && (
        <div className="px-4 py-1.5 bg-amber-500/20 border-b border-amber-400/30 text-[11px] text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* Native Head Unit Hardware Links */}
      <div className="p-3.5 border-b border-white/10">
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => triggerFn('RADIO', 'FM Radio')} className="flex flex-col items-center py-2.5 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-200 active:scale-95 cursor-pointer">
            <Radio size={18} className="mb-1" />
            <span className="text-[11px] font-bold">FM Radio</span>
          </button>
          <button onClick={() => triggerFn('BLUETOOTH', 'BT Phone')} className="flex flex-col items-center py-2.5 rounded-xl bg-indigo-500/20 border border-indigo-400/35 text-indigo-200 active:scale-95 cursor-pointer">
            <Bluetooth size={18} className="mb-1" />
            <span className="text-[11px] font-bold">BT Phone</span>
          </button>
          <button onClick={() => triggerFn('EQUALIZER', 'Equalizer')} className="flex flex-col items-center py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-200 active:scale-95 cursor-pointer">
            <Sliders size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Equalizer</span>
          </button>
          <button onClick={() => triggerFn('YOUTUBE', 'YouTube')} className="flex flex-col items-center py-2.5 rounded-xl bg-red-500/20 border border-red-400/35 text-red-200 active:scale-95 cursor-pointer">
            <Play size={18} className="mb-1" />
            <span className="text-[11px] font-bold">YouTube</span>
          </button>
          <button onClick={() => triggerFn('SPOTIFY', 'Music')} className="flex flex-col items-center py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 active:scale-95 cursor-pointer">
            <Music size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Music</span>
          </button>
          <button onClick={() => triggerFn('SETTINGS', 'Android Settings')} className="flex flex-col items-center py-2.5 rounded-xl bg-slate-700/60 border border-white/15 text-slate-200 active:scale-95 cursor-pointer">
            <Settings size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Android Set.</span>
          </button>
        </div>
      </div>

      {/* All Installed Android Apps with Real Icons */}
      <div className="px-3.5 pt-2.5 pb-1.5">
        <input
          type="text"
          placeholder={`Search ${apps.length} installed head unit apps...`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full px-3 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-slate-500"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 pt-1.5">
        <div className="grid grid-cols-3 gap-2">
          {filtered.map((app) => (
            <button
              key={app.packageName}
              onClick={() => CarHardware.launchApp(app.packageName)}
              className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 active:scale-95 cursor-pointer"
            >
              {app.icon ? (
                <img src={app.icon} alt="" className="w-9 h-9 rounded-lg mb-1.5 object-contain" />
              ) : (
                <div className="w-9 h-9 rounded-lg mb-1.5 bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold text-sm">
                  {app.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="text-[11px] font-semibold text-white truncate w-full text-center">{app.name}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const NavHubPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const openQuery = (q: string) => CarHardware.openGeoIntent(`geo:0,0?q=${encodeURIComponent(q)}`);

  return (
    <div className="w-[370px] rounded-2xl bg-[#090e18]/95 border border-cyan-400/25 text-white overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Navigation size={16} className="text-emerald-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">GPS Navigation Hub</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer">
          <X size={15} />
        </button>
      </div>

      <div className="p-4 space-y-2.5">
        <button
          onClick={() => CarHardware.launchCarFunction('MAPS')}
          className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm flex items-center justify-center active:scale-95 cursor-pointer"
        >
          <Compass size={16} className="mr-2" /> Open Google Maps
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => openQuery('Fuel station near me')} className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer">
            <Fuel size={14} className="mr-1.5 text-amber-400" /> Nearest Fuel
          </button>
          <button onClick={() => openQuery('Kandy, Sri Lanka')} className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer">
            <MapPin size={14} className="mr-1.5 text-sky-400" /> Kandy City
          </button>
          <button onClick={() => openQuery('Rikillagaskada, Sri Lanka')} className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer">
            <MapPin size={14} className="mr-1.5 text-emerald-400" /> Home Area
          </button>
          <button onClick={() => openQuery('Colombo, Sri Lanka')} className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer">
            <MapPin size={14} className="mr-1.5 text-rose-400" /> Colombo
          </button>
        </div>
      </div>
    </div>
  );
};