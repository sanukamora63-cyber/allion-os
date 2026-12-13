import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Gauge,
  Globe,
  HardDrive,
  Lock,
  Palette,
  RefreshCw,
  Shield,
  Sliders,
  Smartphone,
  Sun,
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
import {
  clearGpxTrack,
  getGpsCalibration,
  saveGpsCalibration,
  type GpsCalibration,
} from '../../core/sensors/useGpsSpeed';
import {
  getApplePrefs,
  saveApplePrefs,
  type AppleAccent,
  type ApplePrefs,
  type StudioBgTone,
} from '../../core/ui/applePrefs';

type SettingsSection = 'GENERAL' | 'DISPLAY' | 'GPS' | 'CARPLAY' | 'SECURITY' | 'SYSTEM';

const AppleSwitch: React.FC<{ checked: boolean; onChange: (val: boolean) => void }> = ({
  checked,
  onChange,
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="relative w-[50px] h-[30px] rounded-full transition-colors duration-200 cursor-pointer shrink-0"
    style={{ backgroundColor: checked ? '#34C759' : '#39393D' }}
  >
    <span
      className="absolute top-[2px] w-[26px] h-[26px] rounded-full bg-white shadow transition-transform duration-200"
      style={{ left: '2px', transform: checked ? 'translateX(20px)' : 'translateX(0px)' }}
    />
  </button>
);

export const SystemStudioPanel: React.FC = () => {
  const { brightness, antiGlareDimmer, simulatorEnabled, speedLimit, setActiveModule } = useCarStore();

  const [section, setSection] = useState<SettingsSection>('DISPLAY');
  const [prefs, setPrefs] = useState<ApplePrefs>(() => getApplePrefs());
  const [cal, setCal] = useState<GpsCalibration>(() => getGpsCalibration());
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [vol, setVol] = useState<number>(72);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [binds, setBinds] = useState<Partial<Record<CarFunctionType, string>>>(() => getCustomAppBindings());
  const [gpsDiag, setGpsDiag] = useState({ fix: false, sats: 0, bands: 1, acc: 0, raw: 0, smooth: 0 });
  const [pinCode, setPinCode] = useState<string>(() => localStorage.getItem('allion_valet_pin') || '');
  const [pinLocked, setPinLocked] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    CarHardware.getSystemStats().then((s) => {
      setStats(s);
      setVol(s.volumePct);
    });
    CarHardware.getInstalledApps().then(setApps);

    const t = window.setInterval(() => {
      const g = (window as any).__allionGps;
      if (g) {
        setGpsDiag({
          fix: Boolean(g.hasFix),
          sats: g.satellitesUsed || 0,
          bands: g.constellations || 1,
          acc: g.accuracy || 0,
          raw: g.rawSpeedKmh || 0,
          smooth: g.speedKmh || 0,
        });
      }
    }, 500);
    return () => window.clearInterval(t);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2400);
  };

  const updatePrefs = (patch: Partial<ApplePrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveApplePrefs(next);
  };

  const updateCal = (next: GpsCalibration) => {
    setCal(next);
    saveGpsCalibration(next);
  };

  const handleBind = (type: CarFunctionType, pkg: string) => {
    setCustomAppBinding(type, pkg);
    setBinds(getCustomAppBindings());
    flashNotice('App link saved');
  };

  const handleForceGps = async () => {
    await CarHardware.requestAllPermissions();
    const res = await CarHardware.startHardwareGps();
    flashNotice(res.started ? 'Multi-GNSS GPS re-locked' : 'GPS check triggered (enable Location on Android)');
  };

  const handleBoostRam = async () => {
    const free = await CarHardware.boostMemory();
    CarHardware.getSystemStats().then(setStats);
    flashNotice(free !== null ? `Memory optimized • ${free} MB free` : 'Memory cache cleared');
  };

  if (pinLocked && pinCode) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="ios-group p-7 w-full max-w-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FF3B30] mx-auto flex items-center justify-center">
            <Lock size={22} className="text-white" />
          </div>
          <div className="text-lg font-semibold text-white">Valet PIN Required</div>
          <input
            type="password"
            maxLength={6}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter Passcode"
            className="w-full px-4 py-3 rounded-xl bg-[#2C2C2E] text-center font-mono text-lg text-white outline-none"
          />
          <button
            onClick={() => {
              if (pinInput === pinCode) {
                setPinLocked(false);
                setPinInput('');
              }
            }}
            className="w-full py-3 rounded-xl bg-[#0A84FF] text-white text-sm font-semibold cursor-pointer"
          >
            Unlock Settings
          </button>
        </div>
      </div>
    );
  }

  const sidebarItems: {
    id: SettingsSection;
    label: string;
    icon: React.ElementType;
    bg: string;
  }[] = [
    { id: 'DISPLAY', label: 'Display & Studio', icon: Sun, bg: '#0A84FF' },
    { id: 'GPS', label: 'GPS & Speedometer', icon: Gauge, bg: '#30D158' },
    { id: 'CARPLAY', label: 'CarPlay & Links', icon: Smartphone, bg: '#5E5CE6' },
    { id: 'GENERAL', label: 'Sound & Driving', icon: Volume2, bg: '#FF9F0A' },
    { id: 'SECURITY', label: 'Privacy & Valet', icon: Shield, bg: '#FF453A' },
    { id: 'SYSTEM', label: 'About & Storage', icon: Cpu, bg: '#636366' },
  ];

  return (
    <div className="w-full h-full flex bg-[#000000] text-[#F5F5F7] rounded-[22px] overflow-hidden border border-white/10">
      {/* ==================== APPLE iPadOS LEFT SETTINGS SIDEBAR ==================== */}
      <aside className="w-[260px] shrink-0 bg-[#141416] border-r border-white/[0.08] flex flex-col p-4">
        <div className="flex items-center justify-between mb-4 px-1">
          <h2 className="text-[22px] font-bold tracking-tight text-white">
            {prefs.lang === 'SI' ? 'සැකසුම්' : 'Settings'}
          </h2>
          <button
            onClick={() => setActiveModule('HOME')}
            className="flex items-center text-[#0A84FF] text-sm font-medium cursor-pointer"
          >
            <ChevronLeft size={16} className="mr-0.5" /> Done
          </button>
        </div>

        {/* Owner Profile Apple ID Card */}
        <div className="flex items-center p-3 rounded-2xl bg-[#1C1C1E] mb-4 border border-white/[0.06]">
          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0A84FF] to-[#5E5CE6] flex items-center justify-center font-semibold text-base text-white shrink-0 mr-3">
            SW
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">Sankalpa</div>
            <div className="text-[11px] text-white/50 truncate">Allion 240 • Wryvix OS</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {sidebarItems.map(({ id, label, icon: Icon, bg }) => {
            const active = section === id;
            return (
              <button
                key={id}
                onClick={() => setSection(id)}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                  active ? 'bg-[#0A84FF] text-white' : 'text-white/85 hover:bg-white/[0.06]'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-[7px] flex items-center justify-center mr-3 shrink-0"
                  style={{ backgroundColor: active ? 'rgba(255,255,255,0.22)' : bg }}
                >
                  <Icon size={15} className="text-white" />
                </span>
                <span className="text-[13px] font-medium flex-1 truncate">{label}</span>
                {!active && <ChevronRight size={14} className="text-white/30" />}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ==================== APPLE iOS RIGHT DETAIL PANE ==================== */}
      <section className="flex-1 h-full overflow-y-auto bg-[#000000] p-6">
        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#1C1C1E] border border-[#0A84FF]/50 text-xs font-medium text-white">
            {notice}
          </div>
        )}

        {/* 1. DISPLAY & STUDIO BACKGROUND */}
        {section === 'DISPLAY' && (
          <div className="max-w-2xl space-y-5">
            <h3 className="text-xl font-semibold">Display & Studio</h3>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45 px-3 mb-2">
                Car Showroom Background (Tire Contrast)
              </div>
              <div className="ios-group p-3 grid grid-cols-4 gap-2">
                {([
                  ['SPACE_GRAY', 'Space Gray', '#272c38'],
                  ['MIDNIGHT', 'Midnight', '#1b263b'],
                  ['TITANIUM', 'Titanium', '#32353e'],
                  ['OBSIDIAN', 'Obsidian', '#1a1c24'],
                ] as [StudioBgTone, string, string][]).map(([tone, label, swatch]) => (
                  <button
                    key={tone}
                    onClick={() => updatePrefs({ studioTone: tone })}
                    className={`p-3 rounded-xl flex flex-col items-center cursor-pointer border transition-all ${
                      prefs.studioTone === tone
                        ? 'border-[#0A84FF] bg-[#0A84FF]/15'
                        : 'border-white/10 bg-[#262629]'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full border border-white/25 mb-2"
                      style={{ backgroundColor: swatch }}
                    />
                    <span className="text-xs font-medium text-white">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45 px-3 mb-2">
                System Accent Color
              </div>
              <div className="ios-group p-3 grid grid-cols-4 gap-2">
                {([
                  ['BLUE', 'Apple Blue', '#0A84FF'],
                  ['GOLD', 'Champagne', '#E6A94C'],
                  ['GREEN', 'Emerald', '#30D158'],
                  ['WHITE', 'Titanium', '#F5F5F7'],
                ] as [AppleAccent, string, string][]).map(([acc, label, hex]) => (
                  <button
                    key={acc}
                    onClick={() => updatePrefs({ accent: acc })}
                    className={`py-2.5 px-3 rounded-xl flex items-center justify-center cursor-pointer border ${
                      prefs.accent === acc ? 'border-white bg-white/10' : 'border-white/10 bg-[#262629]'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full mr-2" style={{ backgroundColor: hex }} />
                    <span className="text-xs font-medium">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ios-group">
              <div className="ios-row p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Brightness</span>
                  <span className="text-white/55 tabular-nums">{Math.round(brightness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={1.15}
                  step={0.05}
                  value={brightness}
                  onChange={(e) => useCarStore.setState({ brightness: Number(e.target.value) })}
                  className="apple-slider w-full"
                />
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Night Anti-Glare Dimmer</div>
                  <div className="text-xs text-white/45">Reduces cabin glare for night driving</div>
                </div>
                <AppleSwitch
                  checked={antiGlareDimmer}
                  onChange={(v) => useCarStore.setState({ antiGlareDimmer: v })}
                />
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center">
                  <Globe size={16} className="text-[#0A84FF] mr-2.5" />
                  <span className="text-sm font-medium">Language / භාෂාව</span>
                </div>
                <div className="flex p-0.5 rounded-lg bg-[#2C2C2E]">
                  {(['EN', 'SI'] as const).map((l) => (
                    <button
                      key={l}
                      onClick={() => updatePrefs({ lang: l })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        prefs.lang === l ? 'bg-[#636366] text-white' : 'text-white/55'
                      }`}
                    >
                      {l === 'EN' ? 'English' : 'සිංහල'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. LIVE GPS & SPEEDOMETER DIAGNOSTICS */}
        {section === 'GPS' && (
          <div className="max-w-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">GPS & Speedometer</h3>
              <button
                onClick={handleForceGps}
                className="px-3.5 py-1.5 rounded-full bg-[#0A84FF] text-white text-xs font-semibold flex items-center cursor-pointer"
              >
                <RefreshCw size={13} className="mr-1.5" /> Force Re-Lock GPS
              </button>
            </div>

            <div className="ios-group">
              <div className="ios-row px-4 py-3 flex justify-between text-sm">
                <span className="text-white/70">Satellite Status</span>
                <span className={gpsDiag.fix ? 'text-[#30D158] font-semibold' : 'text-[#FF9F0A] font-medium'}>
                  {gpsDiag.fix ? `Locked • ${gpsDiag.sats} Satellites (${gpsDiag.bands} GNSS)` : 'Searching Open Sky...'}
                </span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm tabular-nums">
                <span className="text-white/70">Kalman / Raw Speed</span>
                <span>{gpsDiag.smooth.toFixed(1)} / {gpsDiag.raw.toFixed(1)} km/h</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm tabular-nums">
                <span className="text-white/70">Horizontal Accuracy</span>
                <span>{gpsDiag.fix ? `±${gpsDiag.acc} meters` : '--'}</span>
              </div>
              <div className="ios-row px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-sm">Live Hardware GPS Mode</div>
                  <div className="text-xs text-white/45">Turn off only for desktop demo slider</div>
                </div>
                <AppleSwitch
                  checked={!simulatorEnabled}
                  onChange={(live) => useCarStore.setState({ simulatorEnabled: !live })}
                />
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45 px-3 mb-2">
                Allion 240 Cluster 1:1 Calibration
              </div>
              <div className="ios-group">
                <div className="ios-row p-4 space-y-2">
                  <div className="flex justify-between text-sm tabular-nums">
                    <span>Speed Scale Factor</span>
                    <span className="text-[#0A84FF] font-semibold">{(cal.multiplier * 100).toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.90}
                    max={1.15}
                    step={0.01}
                    value={cal.multiplier}
                    onChange={(e) => updateCal({ ...cal, multiplier: Number(e.target.value) })}
                    className="apple-slider w-full"
                  />
                </div>
                <div className="ios-row p-4 space-y-2">
                  <div className="flex justify-between text-sm tabular-nums">
                    <span>Fine Offset</span>
                    <span className="text-[#0A84FF] font-semibold">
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
                    className="apple-slider w-full"
                  />
                </div>
                <div className="ios-row px-4 py-3 flex items-center justify-between">
                  <span className="text-sm">Speed Unit</span>
                  <div className="flex p-0.5 rounded-lg bg-[#2C2C2E]">
                    {(['KMH', 'MPH'] as const).map((u) => (
                      <button
                        key={u}
                        onClick={() => updatePrefs({ speedUnit: u })}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          prefs.speedUnit === u ? 'bg-[#636366] text-white' : 'text-white/55'
                        }`}
                      >
                        {u === 'KMH' ? 'km/h' : 'mph'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. APPLE CARPLAY & ANDROID HARDWARE LINKS */}
        {section === 'CARPLAY' && (
          <div className="max-w-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">CarPlay & Hardware Links</h3>
              <button
                onClick={() => CarHardware.launchCarFunction('CARPLAY')}
                className="px-4 py-1.5 rounded-full bg-[#0A84FF] text-white text-xs font-semibold cursor-pointer"
              >
                Launch CarPlay
              </button>
            </div>

            <div className="ios-group">
              {([
                ['CARPLAY', 'Apple CarPlay (ZLink / TLink / AutoKit)'],
                ['RADIO', 'FM Radio Tuner'],
                ['BLUETOOTH', 'Bluetooth Phone & Audio'],
                ['EQUALIZER', 'DSP Equalizer'],
                ['YOUTUBE', 'YouTube'],
                ['SPOTIFY', 'Music / Spotify'],
                ['MAPS', 'Navigation App'],
              ] as [CarFunctionType, string][]).map(([type, label]) => (
                <div key={type} className="ios-row px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-white/90 pr-3">{label}</span>
                  <select
                    value={binds[type] || ''}
                    onChange={(e) => handleBind(type, e.target.value)}
                    className="w-64 px-3 py-1.5 rounded-lg bg-[#2C2C2E] text-xs text-white outline-none"
                  >
                    <option value="">Auto-Detect System App</option>
                    {apps.map((a) => (
                      <option key={a.packageName} value={a.packageName}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. SOUND & DRIVING */}
        {section === 'GENERAL' && (
          <div className="max-w-2xl space-y-5">
            <h3 className="text-xl font-semibold">Sound & Driving</h3>

            <div className="ios-group">
              <div className="ios-row p-4 space-y-2">
                <div className="flex justify-between text-sm tabular-nums">
                  <span>Head Unit Master Volume</span>
                  <span className="text-white/55">{vol}%</span>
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
                  className="apple-slider w-full"
                />
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Over-Speed Alert Limit</div>
                  <div className="text-xs text-white/45">Current threshold: {speedLimit} km/h</div>
                </div>
                <div className="flex space-x-1">
                  {[50, 70, 80, 100, 120].map((lim) => (
                    <button
                      key={lim}
                      onClick={() => useCarStore.setState({ speedLimit: lim })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                        speedLimit === lim ? 'bg-[#0A84FF] text-white' : 'bg-[#2C2C2E] text-white/65'
                      }`}
                    >
                      {lim}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Voice Speed Alerts</div>
                  <div className="text-xs text-white/45">Announce warnings when exceeding speed limit</div>
                </div>
                <AppleSwitch
                  checked={prefs.overspeedVoice}
                  onChange={(v) => updatePrefs({ overspeedVoice: v })}
                />
              </div>
            </div>
          </div>
        )}

        {/* 5. PRIVACY & VALET SECURITY */}
        {section === 'SECURITY' && (
          <div className="max-w-2xl space-y-5">
            <h3 className="text-xl font-semibold">Privacy & Valet Security</h3>

            <div className="ios-group">
              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Valet Passcode</div>
                  <div className="text-xs text-white/45">Lock settings when handing car to service/valet</div>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="password"
                    maxLength={6}
                    placeholder="4–6 digits"
                    value={pinCode}
                    onChange={(e) => {
                      setPinCode(e.target.value);
                      localStorage.setItem('allion_valet_pin', e.target.value);
                    }}
                    className="w-28 px-3 py-1.5 rounded-lg bg-[#2C2C2E] text-xs font-mono text-white outline-none"
                  />
                  <button
                    onClick={() => { if (pinCode) setPinLocked(true); }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#FF453A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Lock
                  </button>
                </div>
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <span className="text-sm">Location & Microphone Permissions</span>
                <button
                  onClick={() => {
                    CarHardware.requestAllPermissions();
                    flashNotice('Android permission dialog requested');
                  }}
                  className="text-xs font-semibold text-[#0A84FF] cursor-pointer"
                >
                  Request Access
                </button>
              </div>

              <div className="ios-row px-4 py-3.5 flex items-center justify-between">
                <span className="text-sm">Recorded GPX Trip History</span>
                <button
                  onClick={() => {
                    clearGpxTrack();
                    useCarStore.setState({ tripDistance: 0 });
                    flashNotice('GPX track & trip distance cleared');
                  }}
                  className="text-xs font-semibold text-[#FF453A] cursor-pointer"
                >
                  Clear Data
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 6. ABOUT, RAM & STORAGE */}
        {section === 'SYSTEM' && stats && (
          <div className="max-w-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">About & Storage</h3>
              <button
                onClick={handleBoostRam}
                className="px-4 py-1.5 rounded-full bg-[#34C759] text-black text-xs font-semibold flex items-center cursor-pointer"
              >
                <Zap size={13} className="mr-1.5" /> Clean RAM
              </button>
            </div>

            <div className="ios-group">
              <div className="ios-row px-4 py-3 flex justify-between text-sm">
                <span className="text-white/65">Operating System</span>
                <span className="font-medium">Allion OS • Wryvix Edition</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm">
                <span className="text-white/65">Head Unit Hardware</span>
                <span>{stats.model}</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm tabular-nums">
                <span className="text-white/65">Android / CPU</span>
                <span>Android {stats.androidVersion} • {stats.cpuCores} Cores</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm tabular-nums">
                <span className="text-white/65">Memory (RAM)</span>
                <span>{stats.availRamMb} MB free of {stats.totalRamMb} MB</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm tabular-nums">
                <span className="text-white/65 flex items-center"><HardDrive size={14} className="mr-1.5" /> Storage</span>
                <span>{stats.availStorageGb} GB free of {stats.totalStorageGb} GB</span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm">
                <span className="text-white/65 flex items-center"><Wifi size={14} className="mr-1.5" /> Wi-Fi</span>
                <span className={stats.wifiEnabled ? 'text-[#30D158]' : 'text-white/45'}>
                  {stats.wifiEnabled ? 'Connected' : 'Off'}
                </span>
              </div>
              <div className="ios-row px-4 py-3 flex justify-between text-sm">
                <span className="text-white/65 flex items-center"><Bluetooth size={14} className="mr-1.5" /> Bluetooth</span>
                <span className={stats.btEnabled ? 'text-[#0A84FF]' : 'text-white/45'}>
                  {stats.btEnabled ? 'Active' : 'Off'}
                </span>
              </div>
            </div>

            <button
              onClick={() => CarHardware.launchCarFunction('SETTINGS')}
              className="w-full py-3.5 rounded-2xl bg-[#1C1C1E] hover:bg-[#2C2C2E] text-sm font-medium text-[#0A84FF] flex items-center justify-center cursor-pointer border border-white/[0.06]"
            >
              <Sliders size={15} className="mr-2" /> Open Android System Settings
            </button>
          </div>
        )}
      </section>
    </div>
  );
};