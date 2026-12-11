import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Cpu,
  Gauge,
  HardDrive,
  Radio,
  RotateCcw,
  Sliders,
  Volume2,
  Wifi,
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

type StudioTab = 'GPS_CAL' | 'AUDIO' | 'LINKS' | 'SYSTEM';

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
    <div className="w-full max-w-3xl mx-auto text-white space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">System Studio</h2>
          <p className="text-xs text-white/45 mt-0.5">GPS speedometer calibration, acoustics, hardware links & diagnostics</p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#181a21] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Controls
        </button>
      </div>

      <div className="flex p-1 rounded-xl bg-[#13151b] border border-white/[0.06]">
        {([
          ['GPS_CAL', 'GPS Match', Gauge],
          ['AUDIO', 'Audio & Display', Volume2],
          ['LINKS', 'Hardware Links', Radio],
          ['SYSTEM', 'System Info', Cpu],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === id ? 'bg-[#252832] text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Icon size={13} className="mr-1.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'GPS_CAL' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Speedometer Calibration</div>
                <div className="text-xs text-white/45">Match Allion OS readout 1:1 with your dashboard needle</div>
              </div>
              <button
                onClick={() => updateCal({ multiplier: 1.0, offsetKmh: 0.0 })}
                className="text-xs text-white/55 hover:text-white flex items-center cursor-pointer"
              >
                <RotateCcw size={12} className="mr-1" /> Reset
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-white/65">Scale Factor</span>
                <span className="font-mono text-white">{(cal.multiplier * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0.90}
                max={1.15}
                step={0.01}
                value={cal.multiplier}
                onChange={(e) => updateCal({ ...cal, multiplier: Number(e.target.value) })}
                className="oem-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-white/65">Fine Offset</span>
                <span className="font-mono text-white">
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
                className="oem-slider w-full"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Speed Input Source</div>
              <div className="text-xs text-white/45">
                {simulatorEnabled ? 'Demo Simulator Slider Active' : 'Native Android Hardware GPS Active'}
              </div>
            </div>
            <button
              onClick={() => useCarStore.setState({ simulatorEnabled: !simulatorEnabled })}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                simulatorEnabled ? 'bg-[#252832] text-white' : 'bg-white text-black'
              }`}
            >
              {simulatorEnabled ? 'Switch to Live GPS' : 'Live GPS Active'}
            </button>
          </div>
        </div>
      )}

      {tab === 'AUDIO' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Engine & Gear-Shift Acoustics</span>
              <button
                onClick={toggleEngineSound}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  engineSoundEnabled ? 'bg-white text-black' : 'bg-[#232630] text-white/60'
                }`}
              >
                {engineSoundEnabled ? 'Active' : 'Muted'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SOUND_PROFILES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => useCarStore.setState({ engineSoundProfile: p.id, engineSoundEnabled: true })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium cursor-pointer border ${
                    engineSoundProfile === p.id
                      ? 'bg-[#252832] border-white/30 text-white'
                      : 'bg-[#0e1015] border-white/[0.05] text-white/55'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#13151b] border border-white/[0.06] space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-white/70">Head Unit Master Volume</span>
                <span className="font-mono text-white">{vol}%</span>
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
                className="oem-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-white/70">Display Brightness</span>
                <span className="font-mono text-white">{Math.round(brightness * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.15}
                step={0.05}
                value={brightness}
                onChange={(e) => useCarStore.setState({ brightness: Number(e.target.value) })}
                className="oem-slider w-full"
              />
            </div>

            <button
              onClick={() => useCarStore.setState({ antiGlareDimmer: !antiGlareDimmer })}
              className="w-full py-2.5 rounded-xl bg-[#1e212a] text-xs font-medium text-white/85 cursor-pointer"
            >
              {antiGlareDimmer ? 'Night Anti-Glare Dimmer: ON' : 'Night Anti-Glare Dimmer: OFF'}
            </button>
          </div>
        </div>
      )}

      {tab === 'LINKS' && (
        <div className="space-y-3">
          <p className="text-xs text-white/45">
            Bind your exact Android head unit Radio, Bluetooth & Equalizer packages if auto-detection misses a custom OEM package.
          </p>
          {([
            ['RADIO', 'FM Radio App'],
            ['BLUETOOTH', 'Bluetooth Phone / Audio'],
            ['EQUALIZER', 'DSP Equalizer'],
            ['SPOTIFY', 'Music Player'],
            ['MAPS', 'Navigation App'],
          ] as [CarFunctionType, string][]).map(([type, label]) => (
            <div key={type} className="p-3.5 rounded-2xl bg-[#13151b] border border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-medium text-white/85">{label}</span>
              <select
                value={binds[type] || ''}
                onChange={(e) => handleBind(type, e.target.value)}
                className="w-72 px-3 py-1.5 rounded-xl bg-[#0b0c10] border border-white/[0.08] text-xs text-white/85 outline-none"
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
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
            <div className="text-xs text-white/45">Head Unit Hardware</div>
            <div className="text-base font-medium mt-0.5">{stats.model}</div>
            <div className="text-xs text-white/55 mt-1">
              Android {stats.androidVersion} • {stats.cpuCores} Cores • {stats.speechAvailable ? 'Voice Engine Ready' : 'Install Google App for Voice'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45">Available / Total RAM</div>
              <div className="text-lg font-mono font-light mt-1">{stats.availRamMb} / {stats.totalRamMb} MB</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#13151b] border border-white/[0.06]">
              <div className="text-xs text-white/45 flex items-center"><HardDrive size={12} className="mr-1.5" /> Storage</div>
              <div className="text-lg font-mono font-light mt-1">{stats.availStorageGb} / {stats.totalStorageGb} GB</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#13151b] border border-white/[0.06] flex justify-between text-xs">
              <span className="flex items-center text-white/70"><Wifi size={14} className="mr-2" /> Wi-Fi</span>
              <span className="text-white">{stats.wifiEnabled ? 'Connected' : 'Off'}</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#13151b] border border-white/[0.06] flex justify-between text-xs">
              <span className="flex items-center text-white/70"><Bluetooth size={14} className="mr-2" /> Bluetooth</span>
              <span className="text-white">{stats.btEnabled ? 'Active' : 'Off'}</span>
            </div>
          </div>

          <button
            onClick={() => CarHardware.launchCarFunction('SETTINGS')}
            className="w-full py-3 rounded-2xl bg-[#1b1e27] text-xs font-medium text-white flex items-center justify-center cursor-pointer"
          >
            <Sliders size={14} className="mr-2" /> Open Android System Settings
          </button>
        </div>
      )}
    </div>
  );
};