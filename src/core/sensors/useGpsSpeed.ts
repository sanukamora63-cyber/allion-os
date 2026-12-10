import { useEffect } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { useCarStore } from '../store/useCarStore';

export function useGpsSpeed() {
  const simulatorEnabled = useCarStore((s) => s.simulatorEnabled);
  const setGpsData = useCarStore((s) => s.setGpsData);

  useEffect(() => {
    if (simulatorEnabled) return;

    let watchId: string | null = null;

    const startGps = async () => {
      try {
        await Geolocation.requestPermissions();
        watchId = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 5000, maximumAge: 500 },
          (pos) => {
            if (!pos) return;
            // Convert m/s to km/h
            const kmh = pos.coords.speed && pos.coords.speed > 0 ? pos.coords.speed * 3.6 : 0;
            const alt = pos.coords.altitude ? Math.round(pos.coords.altitude) : 0;
            const head = pos.coords.heading ? Math.round(pos.coords.heading) : 0;
            setGpsData(kmh, alt, head);
          }
        );
      } catch {
        // Fallback silently on desktop browsers without GPS
      }
    };

    startGps();

    return () => {
      if (watchId) {
        Geolocation.clearWatch({ id: watchId });
      }
    };
  }, [simulatorEnabled, setGpsData]);
}