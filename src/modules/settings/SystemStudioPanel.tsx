import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Cpu,
  Gauge,
  HardDrive,
  Radio,
  RotateCcw,
  Settings,
  Sliders,
  Volume2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { SOUND_PROFILES, useCarStore } from '../../core/store/useCarStore';
import {
  CarHardware,
  getCustomAppBindings,
  setCustomAppBinding,
  type CarFunctionType,
  type InstalledApp,
  type SystemStats,
} from '../../core/native/carHardware';
import { getGpsCalibration, saveGpsCalibration, type GpsCalibration } from '../../core/sensors/useGpsSpeed';

type StudioTab = 'GPS_CAL' | 'AUDIO' | 'SYSTEM' | 'LINKS';

export const SystemStudioPanel: React.FC = () => {
  const {
    engineSoundEnabled,
    engineSoundProfile,
    brightness,
    antiGlareDimmer,
    simulatorEnabled,
    toggleEngineSound,
    setActiveModule,
  } = useCarStore();

  const [tab, setTab] = useState<StudioTab>('GPS_CAL');
  const [cal, setCal] = useState<GpsCalibration>(() => getGpsCalibration());
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [vol, setVol] = useState<number>(70);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [binds, setBinds] = useState<Partial<Record<CarFunctionType, string>>>(() => getCustomAppBindings());

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => {
      setStats(s);
      setVol(s.volumePct);
    });
    CarHardware.getInstalledApps().then(setApps);
  }, []);

  const updateCal = (next: GpsCalibration) => {
    setCal(next);
    saveGpsCalibration(next);
  };

  const handleBind = (type: CarFunctionType, pkg: string) => {
    setCustomAppBinding(type, pkg);
    setBinds(getCustomAppBindings());
  };

  return (
    <div className="w-[440px] max-h-[545px] rounded-2xl bg-[#090e18]/95 border border-cyan-400/25 text-white flex flex-col overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center">
          <Settings size={16} className="text-cyan-400 mr-2" />
          <span className="text-sm font-bold tracking-wide">System & Sound Studio</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1.5 rounded-lg bg-white/10 text-slate-300 cursor-pointer">
          <X size={15} />
        </button>
      </div>

      <div className="flex px-3.5 py-2 border-b border-white/10 bg-black/30">
        {([
          ['GPS_CAL', 'GPS Match', Gauge],
          ['AUDIO', 'Sound', Volume2],
          ['LINKS', 'Link Apps', Radio],
          ['SYSTEM', 'Hardware', Cpu],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center py-1.5 rounded-xl text-[11px] font-bold mr-1.5 last:mr-0 cursor-pointer ${
              tab === id ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            <Icon size={12} className="mr-1" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {tab === 'GPS_CAL' && (
          <>
            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-300">Exact Cluster Speed Calibration</span>
                <button
                  onClick={() => updateCal({ multiplier: 1.0, offsetKmh: 0.0 })}
                  className="text-slate-400 hover:text-white flex items-center cursor-pointer"
                >
                  <RotateCcw size={12} className="mr-1" /> Reset
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Match Allion OS speed to your Toyota Allion 240 speedometer to the exact decimal.
              </p>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Scale Factor</span>
                  <span className="font-mono text-cyan-300 font-bold">{(cal.multiplier * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0.90}
                  max={1.15}
                  step={0.01}
                  value={cal.multiplier}
                  onChange={(e) => updateCal({ ...cal, multiplier: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Fine Offset</span>
                  <span className="font-mono text-cyan-300 font-bold">
                    {cal.offsetKmh >= 0 ? `+${cal.offsetKmh.toFixed(1)}` : cal.offsetKmh.toFixed(1)} km/h
                  </span>
                </div>
                <input
                  type="range"
                  min={-5}
                  max={10}
                  step={0.5}
                  value={cal.offsetKmh}
                  onChange={(e) => updateCal({ ...cal, offsetKmh: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between">
              <div>
                <div className="font-bold">Speed Source Mode</div>
                <div className="text-[11px] text-slate-400">
                  {simulatorEnabled ? 'Demo Simulator Active (Manual Slider)' : 'Real Hardware GPS Antenna Active'}
                </div>
              </div>
              <button
                onClick={() => useCarStore.setState({ simulatorEnabled: !simulatorEnabled })}
                className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
                  simulatorEnabled ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {simulatorEnabled ? 'SIM MODE' : 'LIVE GPS'}
              </button>
            </div>
          </>
        )}

        {tab === 'AUDIO' && (
          <>
            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold">Active Engine & Gear-Shift Sound</span>
                <button
                  onClick={toggleEngineSound}
                  className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                    engineSoundEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {engineSoundEnabled ? 'ACTIVE' : 'MUTED'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SOUND_PROFILES.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => useCarStore.setState({ engineSoundProfile: p.id, engineSoundEnabled: true })}
                    className={`py-2 px-2.5 rounded-xl text-left font-semibold cursor-pointer border ${
                      engineSoundProfile === p.id
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-white/5 border-transparent text-slate-300'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 space-y-2">
              <div className="flex justify-between">
                <span className="font-semibold">Head Unit Master Volume</span>
                <span className="font-mono text-cyan-300 font-bold">{vol}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={vol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVol(v);
                  CarHardware.setMediaVolume(v);
                }}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10 space-y-2">
              <div className="flex justify-between">
                <span className="font-semibold">Display Brightness</span>
                <span className="font-mono text-amber-300">{Math.round(brightness * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.15}
                step={0.05}
                value={brightness}
                onChange={(e) => useCarStore.setState({ brightness: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
              <button
                onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
                className={`w-full py-2 rounded-xl font-semibold cursor-pointer ${
                  antiGlareDimmer ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50' : 'bg-white/10 text-slate-300'
                }`}
              >
                {antiGlareDimmer ? 'Night Anti-Glare Filter: ON' : 'Night Anti-Glare Filter: OFF'}
              </button>
            </div>
          </>
        )}

        {tab === 'LINKS' && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-slate-400">
              Auto-detects your Android Head Unit apps. If any button opens the wrong app, pick your exact system app below:
            </p>
            {([
              ['RADIO', 'FM Radio App'],
              ['BLUETOOTH', 'Bluetooth Phone / BT Audio'],
              ['EQUALIZER', 'DSP Equalizer App'],
              ['SPOTIFY', 'Music Player App'],
              ['MAPS', 'Navigation App'],
            ] as [CarFunctionType, string][]).map(([type, label]) => (
              <div key={type} className="p-2.5 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[11px] font-bold text-slate-200 mb-1">{label}</div>
                <select
                  value={binds[type] || ''}
                  onChange={(e) => handleBind(type, e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-xs text-cyan-200"
                >
                  <option value="">Auto-Detect System App</option>
                  {apps.map((a) => (
                    <option key={a.packageName} value={a.packageName}>
                      {a.name} ({a.packageName})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {tab === 'SYSTEM' && stats && (
          <div className="space-y-2.5">
            <div className="p-3.5 rounded-xl bg-white/[0.05] border border-white/10">
              <div className="text-[10px] text-slate-400 uppercase">Detected Hardware</div>
              <div className="text-sm font-bold text-white mt-0.5">{stats.model}</div>
              <div className="text-[11px] text-cyan-300 mt-0.5">
                Android {stats.androidVersion} • {stats.cpuCores} CPU Cores • {stats.speechAvailable ? 'Voice Ready' : 'Voice Engine Missing'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center"><Zap size={11} className="mr-1 text-emerald-400" /> RAM MEMORY</div>
                <div className="text-base font-mono font-bold text-emerald-300 mt-1">
                  {stats.availRamMb} / {stats.totalRamMb} MB
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center"><HardDrive size={11} className="mr-1 text-sky-400" /> STORAGE</div>
                <div className="text-base font-mono font-bold text-sky-300 mt-1">
                  {stats.availStorageGb} / {stats.totalStorageGb} GB
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between">
                <span className="flex items-center"><Wifi size={13} className="mr-1.5 text-cyan-400" /> Wi-Fi</span>
                <span className={stats.wifiEnabled ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {stats.wifiEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between">
                <span className="flex items-center"><Bluetooth size={13} className="mr-1.5 text-indigo-400" /> Bluetooth</span>
                <span className={stats.btEnabled ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {stats.btEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>

            <button
              onClick={() => CarHardware.launchCarFunction('SETTINGS')}
              className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 font-bold flex items-center justify-center cursor-pointer"
            >
              <Sliders size={14} className="mr-1.5 text-cyan-400" /> Open Native Android Settings
            </button>
          </div>
        )}
      </div>
    </div>
  );
};