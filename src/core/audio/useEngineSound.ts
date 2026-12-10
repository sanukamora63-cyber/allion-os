import { useEffect, useRef } from 'react';
import { useCarStore, type EngineSoundProfile } from '../store/useCarStore';

interface SoundSpec {
  isElectric: boolean;
  baseHzAt1000Rpm: number;
  maxHzAt7000Rpm: number;
  harmonics: [number, number, number]; // Frequency ratios for rich chord/engine order
  lopeHz: number; // Idle cylinder throb speed
  lopeDepth: number;
  lowpassIdle: number;
  lowpassMax: number;
  exhaustNoiseGain: number;
  turboWhistle: boolean;
  popsEnabled: boolean;
  cabinBassBoostDb: number;
}

const SPECS: Record<EngineSoundProfile, SoundSpec> = {
  I8: {
    isElectric: true,
    baseHzAt1000Rpm: 65,
    maxHzAt7000Rpm: 250,
    harmonics: [1.0, 1.5, 2.0], // Hans Zimmer warm perfect-fifth harmonic
    lopeHz: 14,
    lopeDepth: 0.06,
    lowpassIdle: 240,
    lowpassMax: 780,
    exhaustNoiseGain: 0.08,
    turboWhistle: false,
    popsEnabled: false,
    cabinBassBoostDb: 7,
  },
  TAYCAN: {
    isElectric: true,
    baseHzAt1000Rpm: 72,
    maxHzAt7000Rpm: 340,
    harmonics: [1.0, 1.498, 2.5], // Futuristic EV dual-motor chord
    lopeHz: 8,
    lopeDepth: 0.04,
    lowpassIdle: 260,
    lowpassMax: 1100,
    exhaustNoiseGain: 0.05,
    turboWhistle: false,
    popsEnabled: false,
    cabinBassBoostDb: 6,
  },
  AMG_V8: {
    isElectric: false,
    baseHzAt1000Rpm: 36,
    maxHzAt7000Rpm: 165,
    harmonics: [1.0, 1.51, 2.02], // Cross-plane V8 slight detune rumble
    lopeHz: 11,
    lopeDepth: 0.24,
    lowpassIdle: 155,
    lowpassMax: 520,
    exhaustNoiseGain: 0.34,
    turboWhistle: false,
    popsEnabled: true,
    cabinBassBoostDb: 11,
  },
  LAMBO_V10: {
    isElectric: false,
    baseHzAt1000Rpm: 58,
    maxHzAt7000Rpm: 310,
    harmonics: [1.0, 1.25, 2.0], // Exotic V10 harmonic howl
    lopeHz: 19,
    lopeDepth: 0.14,
    lowpassIdle: 210,
    lowpassMax: 920,
    exhaustNoiseGain: 0.26,
    turboWhistle: false,
    popsEnabled: true,
    cabinBassBoostDb: 7,
  },
  GTR_V6: {
    isElectric: false,
    baseHzAt1000Rpm: 46,
    maxHzAt7000Rpm: 225,
    harmonics: [1.0, 1.5, 2.0], // VR38 Twin-Turbo V6
    lopeHz: 15,
    lopeDepth: 0.18,
    lowpassIdle: 175,
    lowpassMax: 680,
    exhaustNoiseGain: 0.3,
    turboWhistle: true,
    popsEnabled: true,
    cabinBassBoostDb: 9,
  },
  SUPRA_2JZ: {
    isElectric: false,
    baseHzAt1000Rpm: 48,
    maxHzAt7000Rpm: 245,
    harmonics: [1.0, 1.5, 3.0], // Silky Inline-6 order
    lopeHz: 16,
    lopeDepth: 0.12,
    lowpassIdle: 185,
    lowpassMax: 740,
    exhaustNoiseGain: 0.28,
    turboWhistle: true,
    popsEnabled: true,
    cabinBassBoostDb: 8,
  },
  LFA_V12: {
    isElectric: false,
    baseHzAt1000Rpm: 68,
    maxHzAt7000Rpm: 380,
    harmonics: [1.0, 1.5, 2.0], // Yamaha-tuned high-revving scream
    lopeHz: 24,
    lopeDepth: 0.08,
    lowpassIdle: 240,
    lowpassMax: 1250,
    exhaustNoiseGain: 0.2,
    turboWhistle: false,
    popsEnabled: true,
    cabinBassBoostDb: 5,
  },
  LEXUS_V6: {
    isElectric: false,
    baseHzAt1000Rpm: 42,
    maxHzAt7000Rpm: 175,
    harmonics: [1.0, 1.5, 2.0], // Quiet refined V6 cabin hum
    lopeHz: 13,
    lopeDepth: 0.09,
    lowpassIdle: 140,
    lowpassMax: 420,
    exhaustNoiseGain: 0.14,
    turboWhistle: false,
    popsEnabled: false,
    cabinBassBoostDb: 8,
  },
};

// Warm brown noise buffer for organic exhaust & air intake texture (eliminates artificial synth buzz)
function createBrownNoiseBuffer(ctx: AudioContext) {
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = buffer.getChannelData(0);
  let lastOut = 0.0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    output[i] = (lastOut + 0.04 * white) / 1.04;
    lastOut = output[i];
    output[i] *= 2.8;
  }
  return buffer;
}

export function useEngineSound() {
  const enabled = useCarStore((s) => s.engineSoundEnabled);
  const profile = useCarStore((s) => s.engineSoundProfile);

  const ctxRef = useRef<AudioContext | null>(null);
  const lastGearRef = useRef(0);
  const lastPopTimeRef = useRef(0);
  const shiftCutUntilRef = useRef(0);
  const wasHighBoostRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
      return;
    }

    const spec = SPECS[profile];
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    // 1. MASTER ACOUSTIC CHAIN (Cabin Bass Shelf -> Anti-Buzz Lowpass -> Compressor -> Master Gain)
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.001;

    const cabinBass = ctx.createBiquadFilter();
    cabinBass.type = 'lowshelf';
    cabinBass.frequency.value = 115;
    cabinBass.gain.value = spec.cabinBassBoostDb;

    const cabinMuffler = ctx.createBiquadFilter();
    cabinMuffler.type = 'lowpass';
    cabinMuffler.frequency.value = spec.lowpassIdle;
    cabinMuffler.Q.value = 1.6;

    // Cylinder firing AM pulse node (creates authentic engine idle throb!)
    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 1.0;

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = spec.lopeHz;
    lfoDepth.gain.value = spec.lopeDepth;
    lfo.connect(lfoDepth).connect(pulseGain.gain);

    pulseGain
      .connect(cabinMuffler)
      .connect(cabinBass)
      .connect(compressor)
      .connect(masterGain)
      .connect(ctx.destination);

    // 2. WARM HARMONIC ENGINE CORES (Sine + Triangle only -> ZERO harsh mosquito buzz!)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();

    osc1.type = 'sine'; // Deep sub fundamental
    osc2.type = spec.isElectric ? 'sine' : 'triangle'; // Warm midrange body
    osc3.type = 'triangle'; // Upper harmonic glow

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.62;
    g2.gain.value = 0.34;
    g3.gain.value = spec.isElectric ? 0.22 : 0.14;

    osc1.connect(g1).connect(pulseGain);
    osc2.connect(g2).connect(pulseGain);
    osc3.connect(g3).connect(pulseGain);

    // 3. ORGANIC EXHAUST & INTAKE AIR FLOW (Filtered Brown Noise)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = createBrownNoiseBuffer(ctx);
    noiseSrc.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 140;
    noiseFilter.Q.value = 1.1;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = spec.exhaustNoiseGain;
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(pulseGain);

    // 4. OPTIONAL TURBO SPOOL WHISTLE (GT-R / Supra 2JZ)
    const turboOsc = ctx.createOscillator();
    const turboGain = ctx.createGain();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 1400;
    turboGain.gain.value = 0.0001;
    turboOsc.connect(turboGain).connect(masterGain);

    lfo.start();
    osc1.start();
    osc2.start();
    osc3.start();
    noiseSrc.start();
    turboOsc.start();

    // Soft bassy exhaust pop (not harsh static!)
    const playExhaustPop = (intensity = 1) => {
      try {
        const now = ctx.currentTime;
        const popOsc = ctx.createOscillator();
        const popGain = ctx.createGain();
        popOsc.type = 'sine';
        popOsc.frequency.setValueAtTime(110, now);
        popOsc.frequency.exponentialRampToValueAtTime(38, now + 0.08);

        const vol = useCarStore.getState().engineSoundVolume;
        const duck = useCarStore.getState().voiceDucking ? 0.2 : 1.0;
        popGain.gain.setValueAtTime(0.32 * vol * intensity * duck, now);
        popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

        popOsc.connect(popGain).connect(ctx.destination);
        popOsc.start(now);
        popOsc.stop(now + 0.1);
      } catch {}
    };

    // Subtle Turbo Blow-off "Pshhh" on lift-off
    const playBlowOff = () => {
      try {
        const len = Math.floor(ctx.sampleRate * 0.18);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3600, ctx.currentTime);
        bp.frequency.exponentialRampToValueAtTime(1400, ctx.currentTime + 0.17);
        const g = ctx.createGain();
        const vol = useCarStore.getState().engineSoundVolume;
        const duck = useCarStore.getState().voiceDucking ? 0.2 : 1.0;
        g.gain.setValueAtTime(0.14 * vol * duck, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start();
      } catch {}
    };

    // Realistic Ignition Startup Bark (first 650ms)
    const startupEnd = performance.now() + 650;
    const t0 = ctx.currentTime;
    osc1.frequency.setValueAtTime(spec.baseHzAt1000Rpm * 0.7, t0);
    osc1.frequency.exponentialRampToValueAtTime(spec.baseHzAt1000Rpm * 2.1, t0 + 0.2);
    osc1.frequency.exponentialRampToValueAtTime(spec.baseHzAt1000Rpm, t0 + 0.62);

    let animId: number;
    const tickAudio = () => {
      const state = useCarStore.getState();
      if (!state.engineSoundEnabled) return;

      // CRITICAL FIX: Auto-resume AudioContext if Chrome/Mic suspended it!
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const perfNow = performance.now();
      const now = ctx.currentTime;

      const rpmNorm = Math.max(0, Math.min(1, (state.rpm - 780) / 6200));
      const throttleFactor = 0.68 + (state.throttle / 100) * 0.65;

      // Gear shift torque cut + optional exhaust pop
      if (state.gear !== lastGearRef.current && state.gear > 0 && lastGearRef.current > 0) {
        shiftCutUntilRef.current = perfNow + 75;
        if (spec.popsEnabled && (state.driveMode === 'SPORT' || profile === 'AMG_V8')) {
          playExhaustPop(0.85);
        }
      }
      lastGearRef.current = state.gear;

      // Sport decel crackles
      if (
        spec.popsEnabled &&
        state.isBraking &&
        state.speed > 35 &&
        state.driveMode === 'SPORT' &&
        perfNow - lastPopTimeRef.current > 240
      ) {
        lastPopTimeRef.current = perfNow;
        if (Math.random() > 0.4) playExhaustPop(0.5);
      }

      // Turbo Blow-off on sudden throttle lift from high boost
      if (state.turboBoost > 0.75) wasHighBoostRef.current = true;
      if (wasHighBoostRef.current && state.throttle < 15) {
        wasHighBoostRef.current = false;
        if (spec.turboWhistle) playBlowOff();
      }

      // Smooth frequency mapping
      if (perfNow >= startupEnd) {
        const baseFreq =
          spec.baseHzAt1000Rpm + rpmNorm * (spec.maxHzAt7000Rpm - spec.baseHzAt1000Rpm);
        osc1.frequency.setTargetAtTime(baseFreq * spec.harmonics[0], now, 0.035);
        osc2.frequency.setTargetAtTime(baseFreq * spec.harmonics[1], now, 0.035);
        osc3.frequency.setTargetAtTime(baseFreq * spec.harmonics[2], now, 0.035);
      }

      // Cylinder pulse speeds up with RPM
      lfo.frequency.setTargetAtTime(spec.lopeHz + rpmNorm * 38, now, 0.04);
      lfoDepth.gain.setTargetAtTime(spec.lopeDepth * (1 - rpmNorm * 0.55), now, 0.05);

      // Muffler opens up smoothly under throttle
      const filterHz =
        spec.lowpassIdle + rpmNorm * (spec.lowpassMax - spec.lowpassIdle) * throttleFactor;
      cabinMuffler.frequency.setTargetAtTime(filterHz, now, 0.045);

      // Exhaust air roar swells with throttle & RPM
      noiseFilter.frequency.setTargetAtTime(110 + rpmNorm * 380, now, 0.05);
      noiseGain.gain.setTargetAtTime(spec.exhaustNoiseGain * (0.45 + (state.throttle / 100) * 1.1), now, 0.05);

      // Turbo spool whistle
      if (spec.turboWhistle) {
        const boostPos = Math.max(0, state.turboBoost);
        turboOsc.frequency.setTargetAtTime(1250 + boostPos * 1900, now, 0.05);
        turboGain.gain.setTargetAtTime(boostPos * 0.035, now, 0.06);
      }

      // Smart Voice Ducking: lower smoothly to 18% ONLY while actively speaking/listening
      const voiceDuck = state.voiceDucking ? 0.18 : 1.0;
      const isShiftCut = perfNow < shiftCutUntilRef.current;
      const idleScale = state.speed < 2 && !state.revvingInPark ? 0.42 : 0.62 + rpmNorm * 0.38;
      const targetVol = isShiftCut
        ? 0.03
        : state.engineSoundVolume * 0.48 * idleScale * throttleFactor * voiceDuck;

      masterGain.gain.setTargetAtTime(targetVol, now, isShiftCut ? 0.015 : 0.06);

      animId = requestAnimationFrame(tickAudio);
    };

    animId = requestAnimationFrame(tickAudio);

    return () => {
      cancelAnimationFrame(animId);
      try {
        lfo.stop();
        osc1.stop();
        osc2.stop();
        osc3.stop();
        noiseSrc.stop();
        turboOsc.stop();
        ctx.close();
      } catch {}
      ctxRef.current = null;
    };
  }, [enabled, profile]);
}