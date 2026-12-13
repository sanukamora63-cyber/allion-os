import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { useCarStore } from '../store/useCarStore';
import { CarHardware, type HardwareGpsEvent } from '../native/carHardware';

export interface GpsCalibration {
  multiplier: number;
  offsetKmh: number;
}

export interface GpxPoint {
  lat: number;
  lng: number;
  speedKmh: number;
  time: string;
}

export interface GeofenceZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  inside: boolean;
}

const GPX_KEY = 'allion_gpx_track_v1';
const GEOFENCE_KEY = 'allion_geofences_v1';

export function getGpxTrack(): GpxPoint[] {
  try {
    const raw = localStorage.getItem(GPX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function clearGpxTrack() {
  localStorage.removeItem(GPX_KEY);
}

export function getGeofences(): GeofenceZone[] {
  try {
    const raw = localStorage.getItem(GEOFENCE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function saveGeofences(list: GeofenceZone[]) {
  localStorage.setItem(GEOFENCE_KEY, JSON.stringify(list));
}

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getGpsCalibration(): GpsCalibration {
  try {
    const raw = localStorage.getItem('allion_gps_cal_v1');
    if (raw) {
      const p = JSON.parse(raw);
      return {
        multiplier: typeof p.multiplier === 'number' ? p.multiplier : 1.0,
        offsetKmh: typeof p.offsetKmh === 'number' ? p.offsetKmh : 0.0,
      };
    }
  } catch {}
  return { multiplier: 1.0, offsetKmh: 0.0 };
}

export function saveGpsCalibration(cal: GpsCalibration) {
  localStorage.setItem('allion_gps_cal_v1', JSON.stringify(cal));
}

function computeDrivetrain(kmh: number, driveMode: string) {
  if (kmh < 1.2) return { gear: 0, rpm: 760, boost: -0.6 };
  const shiftMult = driveMode === 'SPORT' ? 1.18 : driveMode === 'ECO' ? 0.86 : 1.0;
  const maxGears = [28 * shiftMult, 56 * shiftMult, 90 * shiftMult, 128 * shiftMult, 168 * shiftMult];
  let gear = 1;
  let gearMin = 0;
  let gearMax = maxGears[0];

  for (let i = 0; i < maxGears.length; i++) {
    if (kmh <= maxGears[i]) {
      gear = i + 1;
      gearMin = i === 0 ? 0 : maxGears[i - 1] * 0.62;
      gearMax = maxGears[i];
      break;
    }
    if (i === maxGears.length - 1) {
      gear = 6;
      gearMin = maxGears[i] * 0.68;
      gearMax = 220;
    }
  }

  const ratio = Math.max(0, Math.min(1, (kmh - gearMin) / Math.max(10, gearMax - gearMin)));
  const minRpm = gear === 1 ? 1150 : 1950;
  const maxRpm = driveMode === 'SPORT' ? 6600 : driveMode === 'ECO' ? 3600 : 5100;
  const rpm = Math.round(minRpm + ratio * (maxRpm - minRpm));
  const boost = Number((-0.4 + ratio * (driveMode === 'SPORT' ? 1.6 : 1.0)).toFixed(2));
  return { gear, rpm, boost };
}

export function useGpsSpeed() {
  const lastSpeedRef = useRef<number>(0);
  const lastRecordMsRef = useRef<number>(0);
  const nativeEventSeenRef = useRef<boolean>(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      useCarStore.setState({ simulatorEnabled: false });
      CarHardware.requestAllPermissions();
    }

    let listenerHandle: { remove: () => Promise<void> } | null = null;
    let retryTimer: number | null = null;
    let webWatchId: number | null = null;

    const applyExactGps = (data: HardwareGpsEvent) => {
      const store = useCarStore.getState();
      const cal = getGpsCalibration();

      const rawKmh = Math.max(0, data.speedKmh || 0);
      const calibrated = rawKmh < 0.8 ? 0.0 : Math.max(0, rawKmh * cal.multiplier + cal.offsetKmh);
      const exactDecimalKmh = Number(calibrated.toFixed(1));

      const g = ((window as any).__allionGps = (window as any).__allionGps || {
        speedKmh: 0.0,
        rawSpeedKmh: 0.0,
        heading: 0,
        altitude: 0,
        accuracy: 999,
        satellitesUsed: 0,
        satellitesInView: 0,
        constellations: 1,
        lat: null,
        lng: null,
        hasFix: false,
        tripKm: 0,
        lastUpdated: 0,
        geofenceAlert: '',
      });

      g.speedKmh = exactDecimalKmh;
      g.rawSpeedKmh = Number(rawKmh.toFixed(1));
      g.heading = Math.round(data.bearing || 0);
      g.altitude = Math.round(data.altitude || 0);
      g.accuracy = Math.round(data.accuracy || 0);
      g.satellitesUsed = data.satellitesUsed || g.satellitesUsed || 0;
      g.satellitesInView = data.satellitesInView || g.satellitesInView || 0;
      g.constellations = data.constellations || 1;
      g.lat = data.lat;
      g.lng = data.lng;
      g.hasFix = true;
      g.tripKm = (g.tripKm || 0) + (data.distDeltaKm || 0);
      g.lastUpdated = Date.now();

      const nowMs = Date.now();
      if (exactDecimalKmh > 1.5 && nowMs - lastRecordMsRef.current > 3000) {
        lastRecordMsRef.current = nowMs;
        const pts = getGpxTrack();
        pts.push({
          lat: data.lat,
          lng: data.lng,
          speedKmh: exactDecimalKmh,
          time: new Date(nowMs).toISOString(),
        });
        if (pts.length > 600) pts.shift();
        localStorage.setItem(GPX_KEY, JSON.stringify(pts));
      }

      const fences = getGeofences();
      if (fences.length > 0) {
        let changed = false;
        const nextFences = fences.map((fz) => {
          const d = distanceMeters(data.lat, data.lng, fz.lat, fz.lng);
          const nowInside = d <= fz.radiusMeters;
          if (nowInside !== fz.inside) {
            changed = true;
            g.geofenceAlert = nowInside ? `Entered ${fz.name}` : `Exited ${fz.name}`;
          }
          return { ...fz, inside: nowInside };
        });
        if (changed) saveGeofences(nextFences);
      }

      if (!store.simulatorEnabled) {
        const delta = exactDecimalKmh - lastSpeedRef.current;
        const isAccelerating = delta > 0.6;
        const isBraking = delta < -0.9;
        lastSpeedRef.current = exactDecimalKmh;

        const { gear, rpm, boost } = computeDrivetrain(exactDecimalKmh, store.driveMode);
        const throttle = isAccelerating
          ? Math.min(100, Math.max(35, Math.round(delta * 18 + exactDecimalKmh * 0.4)))
          : exactDecimalKmh > 2
          ? Math.min(45, Math.round(exactDecimalKmh * 0.35))
          : 0;

        useCarStore.setState({
          speed: exactDecimalKmh,
          targetSpeed: exactDecimalKmh,
          rpm,
          gear,
          throttle,
          turboBoost: boost,
          isAccelerating,
          isBraking,
          tripDistance: Number(((store.tripDistance || 0) + (data.distDeltaKm || 0)).toFixed(3)),
        });
      }
    };

    const bootHardwareGps = async () => {
      if (Capacitor.isNativePlatform()) {
        listenerHandle = await CarHardware.onGpsUpdate((ev) => {
          nativeEventSeenRef.current = true;
          applyExactGps(ev);
        });
        const res = await CarHardware.startHardwareGps();
        if (!res.started) {
          retryTimer = window.setInterval(async () => {
            const retry = await CarHardware.startHardwareGps();
            if (retry.started && retryTimer) {
              window.clearInterval(retryTimer);
              retryTimer = null;
            }
          }, 1500);
        }
      }

      // Automatic Web Geolocation backup (works offline on Android GPS chipset even if native event delays)
      if ('geolocation' in navigator) {
        webWatchId = navigator.geolocation.watchPosition(
          (pos) => {
            if (nativeEventSeenRef.current) return;
            const spdMs = typeof pos.coords.speed === 'number' && pos.coords.speed >= 0 ? pos.coords.speed : 0;
            applyExactGps({
              speedKmh: spdMs * 3.6,
              rawSpeedKmh: spdMs * 3.6,
              hasSpeed: typeof pos.coords.speed === 'number',
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              bearing: typeof pos.coords.heading === 'number' && !isNaN(pos.coords.heading) ? pos.coords.heading : 0,
              altitude: typeof pos.coords.altitude === 'number' && !isNaN(pos.coords.altitude) ? pos.coords.altitude : 0,
              accuracy: pos.coords.accuracy || 15,
              distDeltaKm: 0,
              satellitesUsed: 8,
              satellitesInView: 12,
              constellations: 2,
              provider: 'gps',
              timestamp: pos.timestamp,
            });
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 500, timeout: 10000 }
        );
      }
    };

    bootHardwareGps();

    const onVisChange = () => {
      if (document.visibilityState === 'visible' && Capacitor.isNativePlatform()) {
        CarHardware.startHardwareGps();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      if (listenerHandle) listenerHandle.remove().catch(() => {});
      if (retryTimer) window.clearInterval(retryTimer);
      if (webWatchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(webWatchId);
      }
    };
  }, []);
}