import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { useCarStore } from '../store/useCarStore';
import { CarHardware, type HardwareGpsEvent } from '../native/carHardware';

// Realistic 6-speed gearbox RPM calculation for exact GPS speed
function computeDrivetrain(kmh: number, driveMode: string) {
  if (kmh < 1.5) {
    return { gear: 0, rpm: 760, boost: -0.6 };
  }
  const shiftMult = driveMode === 'SPORT' ? 1.18 : driveMode === 'ECO' ? 0.85 : 1.0;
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
    // On real car Android head unit, switch straight to LIVE GPS mode automatically
    if (Capacitor.isNativePlatform()) {
      useCarStore.setState({ simulatorEnabled: false });
    }

    let listenerHandle: { remove: () => Promise<void> } | null = null;
    let retryTimer: number | null = null;

    const applyExactGps = (data: HardwareGpsEvent) => {
      const store = useCarStore.getState();

      // Update global telemetry object for Pro Suite HUD
      const g = ((window as any).__allionGps = (window as any).__allionGps || {
        speedKmh: 0,
        heading: 0,
        altitude: 0,
        accuracy: 999,
        lat: null,
        lng: null,
        hasFix: false,
        tripKm: 0,
        lastUpdated: 0,
      });

      const exactKmh = Math.max(0, Math.round(data.speedKmh));
      g.speedKmh = exactKmh;
      g.heading = Math.round(data.bearing || 0);
      g.altitude = Math.round(data.altitude || 0);
      g.accuracy = Math.round(data.accuracy || 0);
      g.lat = data.lat;
      g.lng = data.lng;
      g.hasFix = true;
      g.tripKm = (g.tripKm || 0) + (data.distDeltaKm || 0);
      g.lastUpdated = Date.now();

      // Only push directly into car cluster when NOT in manual simulator mode
      if (!store.simulatorEnabled) {
        const delta = exactKmh - lastSpeedRef.current;
        const isAccelerating = delta > 0.8;
        const isBraking = delta < -1.2;
        lastSpeedRef.current = exactKmh;

        const { gear, rpm, boost } = computeDrivetrain(exactKmh, store.driveMode);
        const throttle = isAccelerating
          ? Math.min(100, Math.max(35, Math.round(delta * 18 + exactKmh * 0.4)))
          : exactKmh > 2
          ? Math.min(45, Math.round(exactKmh * 0.35))
          : 0;

        useCarStore.setState({
          speed: exactKmh,
          targetSpeed: exactKmh,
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
        // If user hasn't tapped Allow on location permission yet, retry every 3s until granted
        if (!res.started) {
          retryTimer = window.setInterval(async () => {
            const retry = await CarHardware.startHardwareGps();
            if (retry.started && retryTimer) {
              window.clearInterval(retryTimer);
              retryTimer = null;
            }
          }, 3000);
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
