import { useEffect, useRef } from 'react';
import { useCarStore } from '../store/useCarStore';

function makeDistortionCurve(amount: number) {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export function useEngineSound() {
  const engineSoundEnabled = useCarStore((s) => s.engineSoundEnabled);
  const engineSoundProfile = useCarStore((s) => s.engineSoundProfile);

  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{
    master: GainNode;
    subOsc: OscillatorNode;
    mainOsc: OscillatorNode;
    harmOsc: OscillatorNode;
    i8WhineOsc: OscillatorNode;
    i8WhineGain: GainNode;
    filter: BiquadFilterNode;
    exhaustGain: GainNode;
    noiseGain: GainNode;
    noiseFilter: BiquadFilterNode;
    noiseBuffer: AudioBuffer;
  } | null>(null);

  const prevGearRef = useRef<number>(0);
  const shiftDipUntilRef = useRef<number>(0);
  const smoothRpmRef = useRef<number>(760);

  useEffect(() => {
    if (!engineSoundEnabled) {
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
        nodesRef.current = null;
      }
      return;
    }

    const initAudio = () => {
      if (ctxRef.current) {
        if (ctxRef.current.state === 'suspended') {
          ctxRef.current.resume().catch(() => {});
        }
        return;
      }

      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        ctxRef.current = ctx;

        const master = ctx.createGain();
        master.gain.value = 0.001;
        master.connect(ctx.destination);

        // Soft-clipping exhaust waveshaper (turns synth waves into warm engine combustion growl)
        const shaper = ctx.createWaveShaper();
        shaper.curve = makeDistortionCurve(32);
        shaper.oversample = '2x';

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        filter.Q.value = 2.4;

        const exhaustGain = ctx.createGain();
        exhaustGain.gain.value = 0.42;

        // 1. Sub-bass exhaust cylinder thump
        const subOsc = ctx.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.value = 38;
        const subGain = ctx.createGain();
        subGain.gain.value = 0.55;
        subOsc.connect(subGain).connect(master);

        // 2. Main combustion sawtooth + detuned harmonic
        const mainOsc = ctx.createOscillator();
        mainOsc.type = 'sawtooth';
        mainOsc.frequency.value = 58;

        const harmOsc = ctx.createOscillator();
        harmOsc.type = 'triangle';
        harmOsc.frequency.value = 87;

        mainOsc.connect(shaper);
        harmOsc.connect(shaper);
        shaper.connect(filter).connect(exhaustGain).connect(master);

        // 3. BMW i8 signature futuristic eDrive electric turbine whine
        const i8WhineOsc = ctx.createOscillator();
        i8WhineOsc.type = 'sine';
        i8WhineOsc.frequency.value = 280;
        const i8WhineGain = ctx.createGain();
        i8WhineGain.gain.value = 0.0;
        i8WhineOsc.connect(i8WhineGain).connect(master);

        // 4. Intake / Turbo air & exhaust crackle noise generator
        const noiseLen = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseLen; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuffer;
        noiseSrc.loop = true;

        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = 900;
        noiseFilter.Q.value = 1.6;

        const noiseGain = ctx.createGain();
        noiseGain.gain.value = 0.01;
        noiseSrc.connect(noiseFilter).connect(noiseGain).connect(master);

        subOsc.start();
        mainOsc.start();
        harmOsc.start();
        i8WhineOsc.start();
        noiseSrc.start();

        nodesRef.current = {
          master,
          subOsc,
          mainOsc,
          harmOsc,
          i8WhineOsc,
          i8WhineGain,
          filter,
          exhaustGain,
          noiseGain,
          noiseFilter,
          noiseBuffer,
        };
      } catch {}
    };

    const triggerShiftEffect = (isUpshift: boolean) => {
      const ctx = ctxRef.current;
      const n = nodesRef.current;
      if (!ctx || !n || ctx.state !== 'running') return;
      const now = ctx.currentTime;

      if (isUpshift) {
        // Real DCT Upshift: brief 75ms ignition torque-cut + crisp exhaust pop + turbo blow-off psshh
        shiftDipUntilRef.current = performance.now() + 90;
        n.exhaustGain.gain.cancelScheduledValues(now);
        n.exhaustGain.gain.setValueAtTime(0.06, now);
        n.exhaustGain.gain.linearRampToValueAtTime(0.46, now + 0.095);

        // Low-mid exhaust DCT pop
        const popOsc = ctx.createOscillator();
        const popGain = ctx.createGain();
        popOsc.type = 'triangle';
        popOsc.frequency.setValueAtTime(145, now);
        popOsc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
        popGain.gain.setValueAtTime(0.32, now);
        popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        popOsc.connect(popGain).connect(n.master);
        popOsc.start(now);
        popOsc.stop(now + 0.1);

        // Turbo Blow-Off Valve chirp/whoosh
        const bov = ctx.createBufferSource();
        bov.buffer = n.noiseBuffer;
        const bovFilter = ctx.createBiquadFilter();
        bovFilter.type = 'bandpass';
        bovFilter.frequency.setValueAtTime(3200, now);
        bovFilter.frequency.exponentialRampToValueAtTime(1100, now + 0.16);
        bovFilter.Q.value = 3.5;
        const bovGain = ctx.createGain();
        bovGain.gain.setValueAtTime(0.14, now);
        bovGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        bov.connect(bovFilter).connect(bovGain).connect(n.master);
        bov.start(now);
        bov.stop(now + 0.18);
      } else {
        // Sport Downshift Rev-Match Blip + 2 quick exhaust burble pops
        [0, 0.09].forEach((offset) => {
          const pop = ctx.createOscillator();
          const pg = ctx.createGain();
          pop.type = 'sawtooth';
          pop.frequency.setValueAtTime(120, now + offset);
          pop.frequency.exponentialRampToValueAtTime(42, now + offset + 0.065);
          pg.gain.setValueAtTime(0.22, now + offset);
          pg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
          pop.connect(pg).connect(n.master);
          pop.start(now + offset);
          pop.stop(now + offset + 0.08);
        });
      }
    };

    initAudio();
    const unlock = () => initAudio();
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });

    const loop = window.setInterval(() => {
      const ctx = ctxRef.current;
      const n = nodesRef.current;
      if (!ctx || !n || ctx.state !== 'running') return;

      const s = useCarStore.getState();
      const speed = s.speed || 0;
      const gear = s.gear || 0;
      const targetRpm = Math.max(740, s.rpm || 760);
      const throttle = Math.max(0, Math.min(100, s.throttle || 0)) / 100;
      const isSport = s.driveMode === 'SPORT';

      // Detect gear shift changes for realistic shift sounds
      if (prevGearRef.current > 0 && gear > 0 && gear !== prevGearRef.current) {
        triggerShiftEffect(gear > prevGearRef.current);
      }
      prevGearRef.current = gear;

      // Fast smooth RPM tracking (snaps on gear change)
      smoothRpmRef.current += (targetRpm - smoothRpmRef.current) * 0.35;
      const rpm = smoothRpmRef.current;
      const rpmNorm = Math.max(0, Math.min(1, (rpm - 740) / 5800));

      const profile = String(engineSoundProfile || '').toLowerCase();
      const isI8 = profile.includes('i8') || profile.includes('bmw') || profile.includes('hybrid') || profile.includes('electric');
      const isV8 = profile.includes('v8') || profile.includes('amg') || profile.includes('muscle');
      const isV10 = profile.includes('v10') || profile.includes('lfa') || profile.includes('f1');

      // Firing frequency multiplier by engine character
      const mult = isV10 ? 2.4 : isV8 ? 1.35 : isI8 ? 1.55 : 1.75;
      const baseHz = Math.max(28, (rpm / 60) * mult);
      const now = ctx.currentTime;

      n.subOsc.frequency.setTargetAtTime(Math.max(30, baseHz * 0.5), now, 0.04);
      n.mainOsc.frequency.setTargetAtTime(baseHz, now, 0.035);
      n.harmOsc.frequency.setTargetAtTime(baseHz * (isV8 ? 1.5 : 2.01), now, 0.035);

      // Filter opens dramatically under throttle & high RPM for deep growl -> sporty roar
      const cutoff = 210 + rpmNorm * (isSport ? 1950 : 1350) + throttle * 550;
      n.filter.frequency.setTargetAtTime(cutoff, now, 0.045);

      // BMW i8 Hybrid Turbine Whine (prominent on i8/default, subtle turbo spool on others)
      const whineFreq = 260 + rpmNorm * 1150 + (speed * 2.4);
      n.i8WhineOsc.frequency.setTargetAtTime(whineFreq, now, 0.05);
      const whineLevel = isI8
        ? (speed > 2 ? 0.045 + rpmNorm * 0.14 + throttle * 0.06 : 0.004)
        : (speed > 10 ? rpmNorm * 0.035 : 0.0);
      n.i8WhineGain.gain.setTargetAtTime(whineLevel, now, 0.06);

      // Intake air & turbo whoosh
      n.noiseFilter.frequency.setTargetAtTime(500 + rpmNorm * 2200, now, 0.05);
      n.noiseGain.gain.setTargetAtTime(speed > 3 ? 0.015 + throttle * 0.06 + rpmNorm * 0.04 : 0.003, now, 0.06);

      // Master loudness: subtle refined idle when parked, rich dynamic punch when driving
      const targetVol = speed < 1.5
        ? 0.07
        : Math.min(0.42, 0.13 + rpmNorm * 0.19 + throttle * 0.1 + (isSport ? 0.05 : 0));
      n.master.gain.setTargetAtTime(targetVol, now, 0.06);
    }, 55);

    return () => {
      window.clearInterval(loop);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('pointerdown', unlock);
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
        nodesRef.current = null;
      }
    };
  }, [engineSoundEnabled, engineSoundProfile]);
}
