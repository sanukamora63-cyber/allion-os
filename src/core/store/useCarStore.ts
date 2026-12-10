import { create } from 'zustand';
import { Capacitor } from '@capacitor/core';

export type DriveMode = 'ECO' | 'NORMAL' | 'SPORT';
export type ActiveModule =
  | 'HOME'
  | 'TELEMETRY'
  | 'MAPS'
  | 'MEDIA'
  | 'APPS'
  | 'VAULT'
  | 'SETTINGS';
export type CabinMode = 'NONE' | 'RELAX' | 'NIGHT_STANDBY' | 'VALET';
export type EngineSoundProfile =
  | 'I8'
  | 'TAYCAN'
  | 'AMG_V8'
  | 'LAMBO_V10'
  | 'GTR_V6'
  | 'SUPRA_2JZ'
  | 'LFA_V12'
  | 'LEXUS_V6';

export const SOUND_PROFILES: { id: EngineSoundProfile; name: string; tag: string }[] = [
  { id: 'I8', name: 'BMW i8', tag: 'Iconic Hybrid' },
  { id: 'TAYCAN', name: 'Porsche Taycan', tag: 'EV Sport' },
  { id: 'AMG_V8', name: 'AMG V8 Biturbo', tag: 'Deep Muscle' },
  { id: 'LAMBO_V10', name: 'Lambo V10', tag: 'Exotic Howl' },
  { id: 'GTR_V6', name: 'GT-R R35', tag: 'Twin Turbo' },
  { id: 'SUPRA_2JZ', name: 'Supra 2JZ', tag: 'Inline-6 Turbo' },
  { id: 'LFA_V12', name: 'Lexus LFA', tag: 'V10/V12 High' },
  { id: 'LEXUS_V6', name: 'Luxury V6', tag: 'Smooth Cabin' },
];

interface CarState {
  // Core Driving & Drivetrain
  speed: number;
  targetSpeed: number;
  rpm: number;
  gear: number;
  throttle: number;
  turboBoost: number;
  revvingInPark: boolean;
  isBraking: boolean;
  isAccelerating: boolean;
  altitude: number;
  heading: number;
  gpsActive: boolean;
  simulatorEnabled: boolean;

  // Visuals, Weather & Cabin Comfort
  isNight: boolean;
  isRaining: boolean;
  headlightsOn: boolean;
  antiGlareDimmer: boolean;
  brightness: number; // 0.35 to 1.0
  driveMode: DriveMode;
  activeModule: ActiveModule;
  cabinMode: CabinMode;
  valetPin: string;

  // Active Sound Design (ASD)
  engineSoundEnabled: boolean;
  engineSoundProfile: EngineSoundProfile;
  engineSoundVolume: number;
  voiceDucking: boolean;

  // Telemetry & Safety
  speedLimit: number;
  tripDistance: number;
  maxSpeed: number;
  zeroToSixty: number | null;
  zeroToHundred: number | null;
  runStartTime: number | null;
  ecoScore: number;

  // Actions
  setSpeed: (speed: number) => void;
  setRevvingInPark: (rev: boolean) => void;
  setGpsData: (speed: number, altitude: number, heading: number) => void;
  toggleSimulator: () => void;
  toggleNight: () => void;
  toggleRain: () => void;
  toggleHeadlights: () => void;
  toggleAntiGlare: () => void;
  setBrightness: (val: number) => void;
  setDriveMode: (mode: DriveMode) => void;
  setActiveModule: (mod: ActiveModule) => void;
  setCabinMode: (mode: CabinMode) => void;
  setValetPin: (pin: string) => void;
  setSpeedLimit: (limit: number) => void;
  toggleEngineSound: () => void;
  setEngineSoundEnabled: (val: boolean) => void;
  setEngineSoundProfile: (profile: EngineSoundProfile) => void;
  cycleEngineSoundProfile: () => void;
  setEngineSoundVolume: (vol: number) => void;
  setVoiceDucking: (duck: boolean) => void;
  resetTrip: () => void;
  resetTimers: () => void;
  tickPhysics: (dt: number) => void;
}

const savedPin = (() => {
  try {
    return localStorage.getItem('allion_valet_pin') || '2400';
  } catch {
    return '2400';
  }
})();

export const useCarStore = create<CarState>((set, get) => ({
  speed: 0,
  targetSpeed: 0,
  rpm: 820,
  gear: 0,
  throttle: 0,
  turboBoost: -0.3,
  revvingInPark: false,
  isBraking: false,
  isAccelerating: false,
  altitude: 465,
  heading: 0,
  gpsActive: false,
  // Auto Live GPS on Android Car Head Unit, Simulator on Laptop Browser
  simulatorEnabled: !Capacitor.isNativePlatform(),

  isNight: false,
  isRaining: false,
  headlightsOn: false,
  antiGlareDimmer: false,
  brightness: 1.0,
  driveMode: 'NORMAL',
  activeModule: 'HOME',
  cabinMode: 'NONE',
  valetPin: savedPin,

  engineSoundEnabled: false,
  engineSoundProfile: 'AMG_V8',
  engineSoundVolume: 0.65,
  voiceDucking: false,

  speedLimit: 70,
  tripDistance: 0,
  maxSpeed: 0,
  zeroToSixty: null,
  zeroToHundred: null,
  runStartTime: null,
  ecoScore: 96,

  setSpeed: (newSpeed) => set({ targetSpeed: Math.max(0, Math.min(180, newSpeed)) }),
  setRevvingInPark: (rev) => set({ revvingInPark: rev }),
  setGpsData: (speed, altitude, heading) =>
    set({ targetSpeed: Math.max(0, speed), altitude, heading, gpsActive: true }),

  toggleSimulator: () => set((s) => ({ simulatorEnabled: !s.simulatorEnabled, targetSpeed: 0 })),
  toggleNight: () => set((s) => ({ isNight: !s.isNight, headlightsOn: !s.isNight })),
  toggleRain: () =>
    set((s) => ({
      isRaining: !s.isRaining,
      headlightsOn: !s.isRaining ? true : s.headlightsOn,
    })),
  toggleHeadlights: () => set((s) => ({ headlightsOn: !s.headlightsOn })),
  toggleAntiGlare: () => set((s) => ({ antiGlareDimmer: !s.antiGlareDimmer })),
  setBrightness: (val) => set({ brightness: Math.max(0.35, Math.min(1, val)) }),
  setDriveMode: (mode) => set({ driveMode: mode }),
  setActiveModule: (mod) => set((s) => ({ activeModule: s.activeModule === mod ? 'HOME' : mod })),
  setCabinMode: (mode) => set({ cabinMode: mode, activeModule: 'HOME' }),
  setValetPin: (pin) => {
    try {
      localStorage.setItem('allion_valet_pin', pin);
    } catch {}
    set({ valetPin: pin });
  },
  setSpeedLimit: (limit) => set({ speedLimit: limit }),

  toggleEngineSound: () => set((s) => ({ engineSoundEnabled: !s.engineSoundEnabled })),
  setEngineSoundEnabled: (val) => set({ engineSoundEnabled: val }),
  setEngineSoundProfile: (profile) => set({ engineSoundProfile: profile }),
  cycleEngineSoundProfile: () =>
    set((s) => {
      const idx = SOUND_PROFILES.findIndex((p) => p.id === s.engineSoundProfile);
      const next = SOUND_PROFILES[(idx + 1) % SOUND_PROFILES.length].id;
      return { engineSoundProfile: next, engineSoundEnabled: true };
    }),
  setEngineSoundVolume: (vol) => set({ engineSoundVolume: Math.max(0.05, Math.min(1, vol)) }),
  setVoiceDucking: (duck) => set({ voiceDucking: duck }),

  resetTrip: () => set({ tripDistance: 0, maxSpeed: 0 }),
  resetTimers: () => set({ zeroToSixty: null, zeroToHundred: null, runStartTime: null }),

  tickPhysics: (dt) => {
    const s = get();
    const diff = s.targetSpeed - s.speed;
    const accelRate = s.driveMode === 'SPORT' ? 5.6 : s.driveMode === 'ECO' ? 3.2 : 4.4;
    const nextSpeed =
      Math.abs(diff) < 0.15 ? s.targetSpeed : s.speed + diff * Math.min(1, dt * accelRate);
    const addedKm = (nextSpeed / 3600) * dt;

    const gearTops =
      s.driveMode === 'SPORT'
        ? [46, 86, 126, 158, 210]
        : s.driveMode === 'ECO'
        ? [28, 56, 88, 125, 190]
        : [36, 70, 108, 145, 200];

    let targetGear = 0;
    let targetRpm = s.driveMode === 'SPORT' ? 920 : 780;

    if (s.revvingInPark && nextSpeed < 2) {
      targetGear = 0;
      targetRpm = 6200;
    } else if (nextSpeed >= 1) {
      for (let i = 0; i < gearTops.length; i++) {
        if (nextSpeed <= gearTops[i] || i === gearTops.length - 1) {
          targetGear = i + 1;
          const gearMin = i === 0 ? 0 : gearTops[i - 1] * 0.56;
          const gearMax = gearTops[i];
          const ratio = Math.max(0, Math.min(1, (nextSpeed - gearMin) / (gearMax - gearMin)));
          const redline = s.driveMode === 'SPORT' ? 6900 : s.driveMode === 'ECO' ? 4600 : 5800;
          targetRpm = 1450 + ratio * (redline - 1450);
          break;
        }
      }
    }

    const rpmResponsiveness = s.revvingInPark ? 14 : 9.5;
    const nextRpm = s.rpm + (targetRpm - s.rpm) * Math.min(1, dt * rpmResponsiveness);

    const targetThrottle = s.revvingInPark
      ? 92
      : diff > 1
      ? Math.min(100, 24 + diff * 2.4)
      : nextSpeed > 5 && diff >= -1
      ? 16
      : 0;
    const nextThrottle = s.throttle + (targetThrottle - s.throttle) * Math.min(1, dt * 8);

    const targetBoost =
      nextThrottle > 32
        ? -0.2 + (nextThrottle / 100) * (s.driveMode === 'SPORT' ? 1.55 : 1.1)
        : -0.35;
    const nextBoost = s.turboBoost + (targetBoost - s.turboBoost) * Math.min(1, dt * 6);

    let runStartTime = s.runStartTime;
    let zeroToSixty = s.zeroToSixty;
    let zeroToHundred = s.zeroToHundred;

    if (nextSpeed < 2) {
      runStartTime = null;
    } else if (nextSpeed >= 2 && runStartTime === null && s.speed < 2) {
      runStartTime = performance.now();
      zeroToSixty = null;
      zeroToHundred = null;
    }

    if (runStartTime !== null) {
      const elapsed = Number(((performance.now() - runStartTime) / 1000).toFixed(2));
      if (nextSpeed >= 60 && zeroToSixty === null) zeroToSixty = elapsed;
      if (nextSpeed >= 100 && zeroToHundred === null) zeroToHundred = elapsed;
    }

    let ecoScore = s.ecoScore;
    if (diff > 25 || nextSpeed > s.speedLimit + 15) {
      ecoScore = Math.max(40, ecoScore - dt * 1.8);
    } else if (nextSpeed > 20 && nextSpeed <= s.speedLimit) {
      ecoScore = Math.min(100, ecoScore + dt * 0.4);
    }

    set({
      speed: nextSpeed,
      rpm: nextRpm,
      gear: targetGear,
      throttle: nextThrottle,
      turboBoost: nextBoost,
      isAccelerating: diff > 1.5 || s.revvingInPark,
      isBraking: diff < -1.5,
      tripDistance: s.tripDistance + addedKm,
      maxSpeed: Math.max(s.maxSpeed, Math.round(nextSpeed)),
      runStartTime,
      zeroToSixty,
      zeroToHundred,
      ecoScore,
    });
  },
}));