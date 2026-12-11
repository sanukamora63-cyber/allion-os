import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Clock,
  Cpu,
  Gauge,
  HardDrive,
  Languages,
  Lock,
  Radio,
  RotateCcw,
  Sliders,
  Volume2,
  Wifi,
  Zap,
} from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';
import {
  CarHardware,
  getCustomAppBindings,
  setCustomAppBinding,
  type CarFunctionType,
  type InstalledApp,
  type SystemStats,
} from '../../core/native/carHardware';
import { getGpsCalibration, saveGpsCalibration, type GpsCalibration } from '../../core/sensors/useGpsSpeed';

type StudioTab = 'GPS_CAL' | 'DISPLAY' | 'LINKS' | 'SYSTEM';

export const SystemStudioPanel: React.FC = () => {
  const {
    brightness,
    antiGlareDimmer,
    simulatorEnabled,
    setActiveModule,
  } = useCarStore();

  const [tab, setTab] = useState<StudioTab>('GPS_CAL');
  const [cal, setCal] = useState<GpsCalibration>(() => getGpsCalibration());
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [vol, setVol] = useState<number>(70);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [binds, setBinds] = useState<Partial<Record<CarFunctionType, string>>>(() => getCustomAppBindings());

  // Personalization, Security & Clock
  const [lang, setLang] = useState<'EN' | 'SI'>(() => (localStorage.getItem('allion_lang') === 'SI' ? 'SI' : 'EN'));
  const [pinCode, setPinCode] = useState<string>(() => localStorage.getItem('allion_valet_pin') || '');
  const [pinLocked, setPinLocked] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [alwaysOnClock, setAlwaysOnClock] = useState<boolean>(false);
  const [boostMsg, setBoostMsg] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState(new Date());

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => {
      setStats(s);
      setVol(s.volumePct);
    });
    CarHardware.getInstalledApps().then(setApps);
  }, []);

  useEffect(() => {
    if (!alwaysOnClock) return;
    const t = window.setInterval(() => setClockNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [alwaysOnClock]);

  const updateCal = (next: GpsCalibration) => {
    setCal(next);
    saveGpsCalibration(next);
  };

  const handleBind = (type: CarFunctionType, pkg: string) => {
    setCustomAppBinding(type, pkg);
    setBinds(getCustomAppBindings());
  };

  const handleBoostRam = async () => {
    const avail = await CarHardware.boostMemory();
    setBoostMsg(avail !== null ? `Memory cleaned • ${avail} MB free` : 'Cache & memory cleaned');
    CarHardware.getSystemStats().then(setStats);
    setTimeout(() => setBoostMsg(null), 2500);
  };

  if (alwaysOnClock) {
    return (
      <div
        onClick={() => setAlwaysOnClock(false)}
        style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9500 }}
        className="bg-black text-white flex flex-col items-center justify-center cursor-pointer select-none"
      >
        <div className="text-xs tracking-[0.45em] text-white/35 uppercase mb-3">
          ALLION 240 • STANDBY
        </div>
        <div className="text-7xl font-extralight font-mono text-white">
          {clockNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
        </div>
        <div className="text-xs text-white/35 mt-8">Tap anywhere to resume</div>
      </div>
    );
  }

  if (pinLocked && pinCode) {
    return (
      <div className="p-6 rounded-2xl bg-[#101218] border border-white/10 max-w-sm mx-auto text-center space-y-4">
        <Lock size={24} className="mx-auto text-white/75" />
        <div className="text-sm font-medium">Valet PIN Lock Active</div>
        <input
          type="password"
          maxLength={6}
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder="Enter PIN"
          className="w-full px-3 py-2 rounded-xl bg-[#07080b] border border-white/15 text-center font-mono text-white outline-none"
        />
        <button
          onClick={() => {
            if (pinInput === pinCode) {
              setPinLocked(false);
              setPinInput('');
            }
          }}
          className="w-full py-2.5 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer"
        >
          Unlock
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto text-white space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl font-medium tracking-tight">
            {lang === 'SI' ? 'පද්ධති සැකසුම් • System Setup' : 'System Setup'}
          </h2>
          <p className="text-xs text-white/45 mt-0.5">
            GPS calibration, memory booster, PIN lock, language & hardware links
          </p>
        </div>
        <button
          onClick={() => setActiveModule('HOME')}
          className="flex items-center px-3.5 py-2 rounded-xl bg-[#161820] text-xs font-medium text-white/80 cursor-pointer"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Vehicle
        </button>
      </div>

      {boostMsg && (
        <div className="px-4 py-2 rounded-xl bg-[#181c26] border border-white/15 text-xs text-white">
          {boostMsg}
        </div>
      )}

      <div className="flex p-1 rounded-xl bg-[#111319] border border-white/[0.06]">
        {([
          ['GPS_CAL', 'GPS Match', Gauge],
          ['DISPLAY', 'Display & Lock', Volume2],
          ['LINKS', 'Hardware Links', Radio],
          ['SYSTEM', 'System & RAM', Cpu],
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

      {tab === 'GPS_CAL' && (
        <div className="space-y-3.5">
          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Speedometer Calibration</div>
                <div className="text-xs text-white/45">Match Kalman GPS speed with Allion 240 speedometer</div>
              </div>
              <button
                onClick={() => updateCal({ multiplier: 1.0, offsetKmh: 0.0 })}
                className="text-xs text-white/55 hover:text-white flex items-center cursor-pointer"
              >
                <RotateCcw size={12} className="mr-1" /> Reset
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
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
                className="hmi-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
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
                className="hmi-slider w-full"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-xs font-medium">Speed Input Mode</div>
              <div className="text-[11px] text-white/45">
                {simulatorEnabled ? 'Manual Demo Slider' : 'Live Multi-GNSS Hardware'}
              </div>
            </div>
            <button
              onClick={() => useCarStore.setState({ simulatorEnabled: !simulatorEnabled })}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                simulatorEnabled ? 'bg-[#232732] text-white' : 'bg-white text-black'
              }`}
            >
              {simulatorEnabled ? 'Use Live GPS' : 'Live GPS Active'}
            </button>
          </div>
        </div>
      )}

      {tab === 'DISPLAY' && (
        <div className="space-y-3.5">
          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-white/70">Media Volume</span>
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
              className="hmi-slider w-full"
            />

            <div className="flex justify-between text-xs pt-2">
              <span className="text-white/70">Screen Brightness</span>
              <span className="font-mono text-white">{Math.round(brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.35}
              max={1.15}
              step={0.05}
              value={brightness}
              onChange={(e) => useCarStore.setState({ brightness: Number(e.target.value) })}
              className="hmi-slider w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                const next = lang === 'EN' ? 'SI' : 'EN';
                setLang(next);
                localStorage.setItem('allion_lang', next);
              }}
              className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between text-xs cursor-pointer"
            >
              <span className="flex items-center"><Languages size={14} className="mr-2 text-white/60" /> Language</span>
              <span className="font-mono font-bold">{lang === 'SI' ? 'සිංහල' : 'ENGLISH'}</span>
            </button>

            <button
              onClick={() => setAlwaysOnClock(true)}
              className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between text-xs cursor-pointer"
            >
              <span className="flex items-center"><Clock size={14} className="mr-2 text-white/60" /> Standby Clock</span>
              <span className="text-white/60">Open</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Lock size={14} className="text-white/60" />
              <input
                type="password"
                maxLength={6}
                placeholder="Set 4–6 digit Valet PIN"
                value={pinCode}
                onChange={(e) => {
                  setPinCode(e.target.value);
                  localStorage.setItem('allion_valet_pin', e.target.value);
                }}
                className="w-40 px-2.5 py-1.5 rounded-lg bg-[#090a0e] border border-white/10 text-xs font-mono text-white outline-none"
              />
            </div>
            <button
              onClick={() => { if (pinCode) setPinLocked(true); }}
              className="px-3.5 py-1.5 rounded-xl bg-[#1e222d] text-xs font-medium text-white cursor-pointer"
            >
              Lock Now
            </button>
          </div>
        </div>
      )}

      {tab === 'LINKS' && (
        <div className="space-y-2.5">
          {([
            ['RADIO', 'FM Radio App'],
            ['BLUETOOTH', 'Bluetooth Phone / Audio'],
            ['EQUALIZER', 'DSP Equalizer'],
            ['SPOTIFY', 'Music Player'],
            ['MAPS', 'Navigation App'],
          ] as [CarFunctionType, string][]).map(([type, label]) => (
            <div key={type} className="p-3 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-medium text-white/85">{label}</span>
              <select
                value={binds[type] || ''}
                onChange={(e) => handleBind(type, e.target.value)}
                className="w-72 px-3 py-1.5 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white/85 outline-none"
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
          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">{stats.model}</div>
              <div className="text-xs text-white/45 mt-0.5">
                Android {stats.androidVersion} • {stats.cpuCores} Cores • {stats.constellations} GNSS Bands
              </div>
            </div>
            <button
              onClick={handleBoostRam}
              className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold flex items-center cursor-pointer"
            >
              <Zap size={13} className="mr-1.5" /> Clean RAM
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-xs text-white/45">Free / Total RAM</div>
              <div className="text-lg font-mono font-light mt-1">{stats.availRamMb} / {stats.totalRamMb} MB</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#111319] border border-white/[0.06]">
              <div className="text-xs text-white/45 flex items-center"><HardDrive size={12} className="mr-1.5" /> Storage</div>
              <div className="text-lg font-mono font-light mt-1">{stats.availStorageGb} / {stats.totalStorageGb} GB</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl bg-[#111319] border border-white/[0.06] flex justify-between text-xs">
              <span className="flex items-center text-white/70"><Wifi size={14} className="mr-2" /> Wi-Fi</span>
              <span>{stats.wifiEnabled ? 'ON' : 'OFF'}</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#111319] border border-white/[0.06] flex justify-between text-xs">
              <span className="flex items-center text-white/70"><Bluetooth size={14} className="mr-2" /> Bluetooth</span>
              <span>{stats.btEnabled ? 'ON' : 'OFF'}</span>
            </div>
          </div>

          <button
            onClick={() => CarHardware.launchCarFunction('SETTINGS')}
            className="w-full py-3 rounded-2xl bg-[#181b24] text-xs font-medium text-white flex items-center justify-center cursor-pointer"
          >
            <Sliders size={14} className="mr-2" /> Open Android System Settings
          </button>
        </div>
      )}
    </div>
  );
};