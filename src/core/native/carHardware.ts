import { Capacitor, registerPlugin } from '@capacitor/core';

export interface InstalledApp {
  name: string;
  packageName: string;
}

export interface HardwareGpsEvent {
  speedKmh: number;
  rawSpeedMs: number;
  hasSpeed: boolean;
  lat: number;
  lng: number;
  bearing: number;
  altitude: number;
  accuracy: number;
  distDeltaKm: number;
  provider: string;
  timestamp: number;
}

interface CarHardwareNative {
  startHardwareGps(): Promise<{ started: boolean; reason?: string }>;
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  launchApp(opts: { packageName: string }): Promise<{ launched: boolean }>;
  launchCarFunction(opts: {
    type: 'RADIO' | 'BLUETOOTH' | 'EQUALIZER' | 'SETTINGS' | 'MAPS' | 'YOUTUBE' | 'SPOTIFY';
  }): Promise<{ launched: boolean }>;
  mediaControl(opts: { action: 'play_pause' | 'next' | 'prev' }): Promise<void>;
  openGeoIntent(opts: { uri: string }): Promise<{ launched: boolean }>;
  addListener(
    eventName: 'gpsUpdate',
    listenerFunc: (data: HardwareGpsEvent) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const NativeCarHardware = registerPlugin<CarHardwareNative>('CarHardware');

export const CarHardware = {
  isNative: () => Capacitor.isNativePlatform(),

  async startHardwareGps() {
    if (!Capacitor.isNativePlatform()) return { started: false };
    try {
      return await NativeCarHardware.startHardwareGps();
    } catch {
      return { started: false };
    }
  },

  async onGpsUpdate(cb: (data: HardwareGpsEvent) => void) {
    if (!Capacitor.isNativePlatform()) return { remove: async () => {} };
    try {
      return await NativeCarHardware.addListener('gpsUpdate', cb);
    } catch {
      return { remove: async () => {} };
    }
  },

  async getInstalledApps(): Promise<InstalledApp[]> {
    if (!Capacitor.isNativePlatform()) {
      return [
        { name: 'FM Radio (Car Hardware)', packageName: 'demo.radio' },
        { name: 'Bluetooth Phone & Audio', packageName: 'demo.bt' },
        { name: 'DSP Equalizer', packageName: 'demo.eq' },
        { name: 'Google Maps', packageName: 'com.google.android.apps.maps' },
        { name: 'YouTube', packageName: 'com.google.android.youtube' },
        { name: 'Spotify', packageName: 'com.spotify.music' },
      ];
    }
    try {
      const res = await NativeCarHardware.getInstalledApps();
      return res.apps || [];
    } catch {
      return [];
    }
  },

  async launchApp(packageName: string): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const res = await NativeCarHardware.launchApp({ packageName });
      return Boolean(res.launched);
    } catch {
      return false;
    }
  },

  async launchCarFunction(
    type: 'RADIO' | 'BLUETOOTH' | 'EQUALIZER' | 'SETTINGS' | 'MAPS' | 'YOUTUBE' | 'SPOTIFY'
  ): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const res = await NativeCarHardware.launchCarFunction({ type });
      return Boolean(res.launched);
    } catch {
      return false;
    }
  },

  async mediaControl(action: 'play_pause' | 'next' | 'prev') {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await NativeCarHardware.mediaControl({ action });
    } catch {}
  },

  async openGeoIntent(uri: string): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      window.open(uri.replace(/^geo:0,0\?q=/, 'https://www.google.com/maps/search/?api=1&query='), '_blank');
      return true;
    }
    try {
      const res = await NativeCarHardware.openGeoIntent({ uri });
      return Boolean(res.launched);
    } catch {
      return false;
    }
  },
};
