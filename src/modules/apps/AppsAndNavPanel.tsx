import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Compass,
  Fuel,
  Grid,
  MapPin,
  Music,
  Navigation,
  Radio,
  Settings,
  Sliders,
  X,
  PlaySquare,
} from 'lucide-react';
import { CarHardware, type InstalledApp } from '../../core/native/carHardware';
import { useCarStore } from '../../core/store/useCarStore';

export const AppDrawerPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    CarHardware.getInstalledApps().then(setApps);
  }, []);

  const triggerFn = async (
    type: 'RADIO' | 'BLUETOOTH' | 'EQUALIZER' | 'SETTINGS' | 'MAPS' | 'PlaySquare' | 'SPOTIFY',
    label: string
  ) => {
    const ok = await CarHardware.launchCarFunction(type);
    if (!ok) {
      setStatusMsg(`${label} app not detected — pick it from the list below.`);
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  const openPkg = async (app: InstalledApp) => {
    const ok = await CarHardware.launchApp(app.packageName);
    if (!ok) {
      setStatusMsg(`Could not launch ${app.name}`);
      setTimeout(() => setStatusMsg(null), 2500);
    }
  };

  return (
    <div className="w-[430px] max-h-[540px] rounded-2xl bg-[#0b101b]/95 border border-white/15 text-white flex flex-col overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Grid size={16} className="text-cyan-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">Head Unit Apps & Hardware</span>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      {statusMsg && (
        <div className="px-4 py-1.5 bg-amber-500/20 border-b border-amber-400/30 text-[11px] text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* Real Android Head Unit Hardware Shortcuts */}
      <div className="p-3.5 border-b border-white/10">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
          Native Car Hardware
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => triggerFn('RADIO', 'FM Radio')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 active:scale-95 cursor-pointer"
          >
            <Radio size={18} className="mb-1" />
            <span className="text-[11px] font-bold">FM Radio</span>
          </button>

          <button
            onClick={() => triggerFn('BLUETOOTH', 'Bluetooth')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 active:scale-95 cursor-pointer"
          >
            <Bluetooth size={18} className="mb-1" />
            <span className="text-[11px] font-bold">BT Phone</span>
          </button>

          <button
            onClick={() => triggerFn('EQUALIZER', 'Equalizer')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 active:scale-95 cursor-pointer"
          >
            <Sliders size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Equalizer</span>
          </button>

          <button
            onClick={() => triggerFn('PlaySquare', 'PlaySquare')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 active:scale-95 cursor-pointer"
          >
            <PlaySquare size={18} className="mb-1" />
            <span className="text-[11px] font-bold">PlaySquare</span>
          </button>

          <button
            onClick={() => triggerFn('SPOTIFY', 'Music')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 active:scale-95 cursor-pointer"
          >
            <Music size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Music</span>
          </button>

          <button
            onClick={() => triggerFn('SETTINGS', 'Settings')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-slate-700/60 border border-white/15 text-slate-200 active:scale-95 cursor-pointer"
          >
            <Settings size={18} className="mb-1" />
            <span className="text-[11px] font-bold">Android Set.</span>
          </button>
        </div>
      </div>

      {/* All Installed Android Apps on Head Unit */}
      <div className="flex-1 overflow-y-auto p-3.5">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
          All Installed Apps ({apps.length})
        </div>
        <div className="grid grid-cols-2 gap-2">
          {apps.map((app) => (
            <button
              key={app.packageName}
              onClick={() => openPkg(app)}
              className="text-left px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 active:scale-95 cursor-pointer"
            >
              <div className="text-xs font-semibold text-white truncate">{app.name}</div>
              <div className="text-[9px] text-slate-400 truncate mt-0.5">{app.packageName}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const NavHubPanel: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);

  const openQuery = (q: string) => {
    CarHardware.openGeoIntent(`geo:0,0?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="w-[360px] rounded-2xl bg-[#0b101b]/95 border border-white/15 text-white overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Navigation size={16} className="text-emerald-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">GPS Navigation Hub</span>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <div className="p-4 space-y-2.5">
        <button
          onClick={() => CarHardware.launchCarFunction('MAPS')}
          className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm flex items-center justify-center active:scale-95 cursor-pointer"
        >
          <Compass size={16} className="mr-2" />
          <span>Open Google Maps</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => openQuery('Fuel station near me')}
            className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <Fuel size={14} className="mr-1.5 text-amber-400" />
            <span>Nearest Fuel</span>
          </button>

          <button
            onClick={() => openQuery('Kandy, Sri Lanka')}
            className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <MapPin size={14} className="mr-1.5 text-sky-400" />
            <span>Kandy City</span>
          </button>

          <button
            onClick={() => openQuery('Rikillagaskada, Sri Lanka')}
            className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <MapPin size={14} className="mr-1.5 text-emerald-400" />
            <span>Home Area</span>
          </button>

          <button
            onClick={() => openQuery('Colombo, Sri Lanka')}
            className="py-2.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <MapPin size={14} className="mr-1.5 text-rose-400" />
            <span>Colombo</span>
          </button>
        </div>
      </div>
    </div>
  );
};

