import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { useCarStore } from '../store/useCarStore';
import { CarHardware, type HardwareGpsEvent } from '../native/carHardware';

export interface GpsCalibration {
  multiplier: number; // e.g., 1.03 to match Toyota Allion 240 cluster exactly
  offsetKmh: number;  // e.g., +0.0 to +4.0 km/h fine offset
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

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      useCarStore.setState({ simulatorEnabled: false });
      CarHardware.requestAllPermissions();
    }

    let listenerHandle: { remove: () => Promise<void> } | null = null;
    let retryTimer: number | null = null;

    const applyExactGps = (data: HardwareGpsEvent) => {
      const store = useCarStore.getState();
      const cal = getGpsCalibration();

      const rawKmh = Math.max(0, data.speedKmh || 0);
      const calibrated = rawKmh < 1.0 ? 0.0 : Math.max(0, rawKmh * cal.multiplier + cal.offsetKmh);
      const exactDecimalKmh = Number(calibrated.toFixed(1));

      const g = ((window as any).__allionGps = (window as any).__allionGps || {
        speedKmh: 0.0,
        rawSpeedKmh: 0.0,
        heading: 0,
        altitude: 0,
        accuracy: 999,
        satellitesUsed: 0,
        satellitesInView: 0,
        lat: null,
        lng: null,
        hasFix: false,
        tripKm: 0,
        lastUpdated: 0,
      });

      g.speedKmh = exactDecimalKmh;
      g.rawSpeedKmh = Number(rawKmh.toFixed(1));
      g.heading = Math.round(data.bearing || 0);
      g.altitude = Math.round(data.altitude || 0);
      g.accuracy = Math.round(data.accuracy || 0);
      g.satellitesUsed = data.satellitesUsed || 0;
      g.satellitesInView = data.satellitesInView || 0;
      g.lat = data.lat;
      g.lng = data.lng;
      g.hasFix = true;
      g.tripKm = (g.tripKm || 0) + (data.distDeltaKm || 0);
      g.lastUpdated = Date.now();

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
        listenerHandle = await CarHardware.onGpsUpdate(applyExactGps);
        const res = await CarHardware.startHardwareGps();
        if (!res.started) {
          retryTimer = window.setInterval(async () => {
            const retry = await CarHardware.startHardwareGps();
            if (retry.started && retryTimer) {
              window.clearInterval(retryTimer);
              retryTimer = null;
            }
          }, 2500);
        }
      }
    };

    bootHardwareGps();

    return () => {
      if (listenerHandle) listenerHandle.remove().catch(() => {});
      if (retryTimer) window.clearInterval(retryTimer);
    };
  }, []);
}