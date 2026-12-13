import { Capacitor, registerPlugin } from '@capacitor/core';

export interface InstalledApp {
  name: string;
  packageName: string;
  icon?: string;
}

export interface HardwareGpsEvent {
  speedKmh: number;
  rawSpeedKmh: number;
  hasSpeed: boolean;
  lat: number;
  lng: number;
  bearing: number;
  altitude: number;
  accuracy: number;
  distDeltaKm: number;
  satellitesUsed: number;
  satellitesInView: number;
  constellations: number;
  provider: string;
  timestamp: number;
}

export interface SystemStats {
  totalRamMb: number;
  availRamMb: number;
  lowMemory: boolean;
  totalStorageGb: number;
  availStorageGb: number;
  cpuCores: number;
  model: string;
  androidVersion: string;
  satellitesUsed: number;
  satellitesInView: number;
  constellations: number;
  volumePct: number;
  wifiEnabled: boolean;
  btEnabled: boolean;
  speechAvailable: boolean;
}

export type CarFunctionType =
  | 'CARPLAY'
  | 'RADIO'
  | 'BLUETOOTH'
  | 'EQUALIZER'
  | 'SETTINGS'
  | 'MAPS'
  | 'YOUTUBE'
  | 'YTMUSIC'
  | 'SPOTIFY'
  | 'WAZE'
  | 'CHROME'
  | 'WHATSAPP';

const BIND_STORAGE_KEY = 'allion_custom_app_binds_v1';

export function getCustomAppBindings(): Partial<Record<CarFunctionType, string>> {
  try {
    const raw = localStorage.getItem(BIND_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setCustomAppBinding(type: CarFunctionType, packageName: string) {
  const cur = getCustomAppBindings();
  if (!packageName) delete cur[type];
  else cur[type] = packageName;
  localStorage.setItem(BIND_STORAGE_KEY, JSON.stringify(cur));
}

interface CarHardwareNative {
  requestAllPermissions(): Promise<void>;
  startHardwareGps(): Promise<{ started: boolean; reason?: string }>;
  startVoiceListening(opts: { continuous: boolean }): Promise<{ available: boolean }>;
  stopVoiceListening(): Promise<void>;
  boostMemory(): Promise<{ availRamMb?: number }>;
  getSystemStats(): Promise<SystemStats>;
  setMediaVolume(opts: { percent: number }): Promise<void>;
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  launchApp(opts: { packageName: string }): Promise<{ launched: boolean }>;
  launchCarFunction(opts: { type: CarFunctionType; customPackage?: string }): Promise<{ launched: boolean }>;
  mediaControl(opts: { action: 'play_pause' | 'next' | 'prev' }): Promise<void>;
  openGeoIntent(opts: { uri: string }): Promise<{ launched: boolean }>;
  shareText(opts: { text: string }): Promise<void>;
  addListener(eventName: 'gpsUpdate', cb: (data: HardwareGpsEvent) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(eventName: 'voiceResult', cb: (data: { text: string; isFinal: boolean }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(eventName: 'voiceState', cb: (data: { state: string; error?: string }) => void): Promise<{ remove: () => Promise<void> }>;
}

const NativeCarHardware = registerPlugin<CarHardwareNative>('CarHardware');

export const CarHardware = {
  isNative: () => Capacitor.isNativePlatform(),

  async requestAllPermissions() {
    if (!Capacitor.isNativePlatform()) return;
    try { await NativeCarHardware.requestAllPermissions(); } catch {}
  },

  async startHardwareGps() {
    if (!Capacitor.isNativePlatform()) return { started: false };
    try { return await NativeCarHardware.startHardwareGps(); } catch { return { started: false }; }
  },

  async onGpsUpdate(cb: (data: HardwareGpsEvent) => void) {
    if (!Capacitor.isNativePlatform()) return { remove: async () => {} };
    try { return await NativeCarHardware.addListener('gpsUpdate', cb); } catch { return { remove: async () => {} }; }
  },

  async startVoiceListening(continuous: boolean) {
    if (!Capacitor.isNativePlatform()) return { available: false };
    try { return await NativeCarHardware.startVoiceListening({ continuous }); } catch { return { available: false }; }
  },

  async stopVoiceListening() {
    if (!Capacitor.isNativePlatform()) return;
    try { await NativeCarHardware.stopVoiceListening(); } catch {}
  },

  async boostMemory(): Promise<number | null> {
    if (!Capacitor.isNativePlatform()) return null;
    try {
      const r = await NativeCarHardware.boostMemory();
      return typeof r.availRamMb === 'number' ? r.availRamMb : null;
    } catch { return null; }
  },

  async onVoiceResult(cb: (data: { text: string; isFinal: boolean }) => void) {
    if (!Capacitor.isNativePlatform()) return { remove: async () => {} };
    try { return await NativeCarHardware.addListener('voiceResult', cb); } catch { return { remove: async () => {} }; }
  },

  async onVoiceState(cb: (data: { state: string; error?: string }) => void) {
    if (!Capacitor.isNativePlatform()) return { remove: async () => {} };
    try { return await NativeCarHardware.addListener('voiceState', cb); } catch { return { remove: async () => {} }; }
  },

  async getSystemStats(): Promise<SystemStats> {
    if (!Capacitor.isNativePlatform()) {
      return {
        totalRamMb: 4096, availRamMb: 2450, lowMemory: false, totalStorageGb: 64, availStorageGb: 41.2,
        cpuCores: navigator.hardwareConcurrency || 4, model: 'Allion 240 Cockpit', androidVersion: '10',
        satellitesUsed: 12, satellitesInView: 18, constellations: 3, volumePct: 72,
        wifiEnabled: true, btEnabled: true, speechAvailable: true,
      };
    }
    try {
      return await NativeCarHardware.getSystemStats();
    } catch {
      return {
        totalRamMb: 1024, availRamMb: 512, lowMemory: false, totalStorageGb: 16, availStorageGb: 8,
        cpuCores: 4, model: 'Android Head Unit', androidVersion: '10', satellitesUsed: 0,
        satellitesInView: 0, constellations: 1, volumePct: 60, wifiEnabled: true, btEnabled: true, speechAvailable: false,
      };
    }
  },

  async setMediaVolume(percent: number) {
    if (!Capacitor.isNativePlatform()) return;
    try { await NativeCarHardware.setMediaVolume({ percent }); } catch {}
  },

  async getInstalledApps(): Promise<InstalledApp[]> {
    if (!Capacitor.isNativePlatform()) {
      return [
        { name: 'YouTube', packageName: 'com.google.android.youtube' },
        { name: 'Google Maps', packageName: 'com.google.android.apps.maps' },
        { name: 'Spotify', packageName: 'com.spotify.music' },
        { name: 'YouTube Music', packageName: 'com.google.android.apps.youtube.music' },
        { name: 'Waze', packageName: 'com.waze' },
        { name: 'Chrome', packageName: 'com.android.chrome' },
        { name: 'WhatsApp', packageName: 'com.whatsapp' },
        { name: 'FM Radio', packageName: 'com.car.radio' },
        { name: 'Bluetooth Phone', packageName: 'com.car.bt' },
        { name: 'DSP Equalizer', packageName: 'com.car.eq' },
        { name: 'Android Settings', packageName: 'com.android.settings' },
      ];
    }
    try {
      const res = await NativeCarHardware.getInstalledApps();
      return res.apps || [];
    } catch { return []; }
  },

  async launchApp(packageName: string): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const res = await NativeCarHardware.launchApp({ packageName });
      return Boolean(res.launched);
    } catch { return false; }
  },

  async launchCarFunction(type: CarFunctionType): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    const binds = getCustomAppBindings();
    try {
      const res = await NativeCarHardware.launchCarFunction({ type, customPackage: binds[type] || '' });
      return Boolean(res.launched);
    } catch { return false; }
  },

  async mediaControl(action: 'play_pause' | 'next' | 'prev') {
    if (!Capacitor.isNativePlatform()) return;
    try { await NativeCarHardware.mediaControl({ action }); } catch {}
  },

  async openGeoIntent(uri: string): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      window.open(uri.replace(/^geo:0,0\?q=/, 'https://www.google.com/maps/search/?api=1&query='), '_blank');
      return true;
    }
    try {
      const res = await NativeCarHardware.openGeoIntent({ uri });
      return Boolean(res.launched);
    } catch { return false; }
  },

  async shareText(text: string) {
    if (!Capacitor.isNativePlatform()) {
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      return;
    }
    try { await NativeCarHardware.shareText({ text }); } catch {}
  },
};