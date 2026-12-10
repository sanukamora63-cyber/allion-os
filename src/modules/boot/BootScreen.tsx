import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, SkipForward } from 'lucide-react';

interface BootScreenProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type BootPhase = 'DRIVE_IN' | 'JP_INTRO' | 'SEATBELT' | 'READY' | 'REVEAL';

interface CarCalibration {
  rearWheelX: number;
  frontWheelX: number;
  wheelY: number;
  wheelSize: number;
  headlightX: number;
  headlightY: number;
  brakeLightX: number;
  brakeLightY: number;
}

const DEFAULT_CAL: CarCalibration = {
  rearWheelX: 21.5,
  frontWheelX: 77.5,
  wheelY: 77.5,
  wheelSize: 12.5,
  headlightX: 89,
  headlightY: 60,
  brakeLightX: 9,
  brakeLightY: 58,
};

// Keep a reference on window so Chrome never drops onend mid-speech
function setActiveUtterance(utter: SpeechSynthesisUtterance | null) {
  (window as unknown as { __allionUtterance?: SpeechSynthesisUtterance | null }).__allionUtterance =
    utter;
}

function playTone(type: 'welcome' | 'seatbelt' | 'os_reveal') {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    if (type === 'welcome') {
      [293.66, 369.99, 440.0, 587.33].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.09 + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.09 + 1.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 1.3);
      });
    } else if (type === 'seatbelt') {
      [784, 784].forEach((freq, i) => {
        const t = now + i * 0.24;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.1, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    } else {
      const sweepOsc = ctx.createOscillator();
      const sweepGain = ctx.createGain();
      sweepOsc.type = 'sine';
      sweepOsc.frequency.setValueAtTime(220, now);
      sweepOsc.frequency.exponentialRampToValueAtTime(523.25, now + 0.55);
      sweepGain.gain.setValueAtTime(0.001, now);
      sweepGain.gain.exponentialRampToValueAtTime(0.09, now + 0.22);
      sweepGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
      sweepOsc.connect(sweepGain).connect(ctx.destination);
      sweepOsc.start(now);
      sweepOsc.stop(now + 1.2);

      [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((freq, i) => {
        const t = now + 0.12 + i * 0.11;
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        harmonic.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        harmonic.frequency.setValueAtTime(freq * 2, t);
        const peak = i === 4 ? 0.15 : 0.075;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 1.05);
        osc.connect(gain);
        harmonic.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        harmonic.start(t);
        osc.stop(t + 1.1);
        harmonic.stop(t + 1.1);
      });
    }
  } catch {}
}

async function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(window.speechSynthesis.getVoices()), 700);
    window.speechSynthesis.onvoiceschanged = () => {
      window.clearTimeout(timer);
      resolve(window.speechSynthesis.getVoices());
    };
  });
}

async function speakReliable(
  text: string,
  lang: 'ja-JP' | 'en-US',
  rate: number,
  maxMs: number,
  isStillActive: () => boolean
): Promise<void> {
  if (!isStillActive()) return;
  if (!('speechSynthesis' in window)) {
    await new Promise((r) => setTimeout(r, 2400));
    return;
  }

  const voices = await waitForVoices();
  if (!isStillActive()) return;

  window.speechSynthesis.cancel();
  await new Promise((r) => setTimeout(r, 150));
  if (!isStillActive()) return;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      setActiveUtterance(null);
      resolve();
    };

    const timer = window.setTimeout(finish, maxMs);

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      utter.pitch = 1.0;

      const prefix = lang.slice(0, 2).toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix) && /google|natural/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (matchedVoice) utter.voice = matchedVoice;

      setActiveUtterance(utter);
      utter.onend = finish;
      utter.onerror = finish;

      window.speechSynthesis.speak(utter);
    } catch {
      finish();
    }
  });
}

export const BootScreen: React.FC<BootScreenProps> = ({ onRevealStart, onComplete }) => {
  const [phase, setPhase] = useState<BootPhase>('DRIVE_IN');
  const [carArrived, setCarArrived] = useState(false);
  const [brakingToStop, setBrakingToStop] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);
  const [wheelMissing, setWheelMissing] = useState(false);

  const wheelFrontRef = useRef<HTMLImageElement | null>(null);
  const wheelRearRef = useRef<HTMLImageElement | null>(null);
  const runIdRef = useRef(0);

  const [cal] = useState<CarCalibration>(() => {
    try {
      const saved = localStorage.getItem('allion_car_cal_v1');
      return saved ? { ...DEFAULT_CAL, ...JSON.parse(saved) } : DEFAULT_CAL;
    } catch {
      return DEFAULT_CAL;
    }
  });

  // 1. Realistic Wheel Spin synced with 1.8s car glide-in
  useEffect(() => {
    let animId: number;
    const startTime = performance.now();
    const duration = 1800;
    let angle = 0;
    let last = startTime;

    const rafSlide = requestAnimationFrame(() => setCarArrived(true));

    const spinWheels = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = Math.min(1, (now - startTime) / duration);
      const speedFactor = Math.pow(1 - t, 2.2);
      angle = (angle + speedFactor * 920 * dt) % 360;

      const transform = `translate(-50%, -50%) rotate(${angle}deg)`;
      if (wheelFrontRef.current) wheelFrontRef.current.style.transform = transform;
      if (wheelRearRef.current) wheelRearRef.current.style.transform = transform;

      if (t < 1) animId = requestAnimationFrame(spinWheels);
    };

    animId = requestAnimationFrame(spinWheels);
    return () => {
      cancelAnimationFrame(rafSlide);
      cancelAnimationFrame(animId);
    };
  }, []);

  // 2. Single-Execution Ordered Auto Boot Sequence
  useEffect(() => {
    const myRunId = ++runIdRef.current;
    const isActive = () => runIdRef.current === myRunId;

    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const runAutoBoot = async () => {
      await sleep(1150);
      if (!isActive()) return;
      setBrakingToStop(true);

      await sleep(650);
      if (!isActive()) return;
      setBrakingToStop(false);
      setLightsOn(true);
      playTone('welcome');

      setPhase('JP_INTRO');
      await sleep(650);
      if (!isActive()) return;

      await speakReliable(
        'トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。',
        'ja-JP',
        0.9,
        8500,
        isActive
      );
      if (!isActive()) return;

      await sleep(550);
      if (!isActive()) return;

      setPhase('SEATBELT');
      playTone('seatbelt');
      await sleep(500);
      if (!isActive()) return;

      await speakReliable(
        'Please fasten your seatbelt before driving.',
        'en-US',
        0.92,
        5500,
        isActive
      );
      if (!isActive()) return;

      await sleep(400);
      if (!isActive()) return;

      setPhase('READY');
      playTone('os_reveal');

      await sleep(800);
      if (!isActive()) return;

      setPhase('REVEAL');
      onRevealStart();

      await sleep(950);
      if (isActive()) onComplete();
    };

    runAutoBoot();

    return () => {
      runIdRef.current++;
      window.speechSynthesis?.cancel();
      setActiveUtterance(null);
    };
  }, [onRevealStart, onComplete]);

  const handleSkip = () => {
    runIdRef.current++;
    window.speechSynthesis?.cancel();
    setActiveUtterance(null);
    onRevealStart();
    onComplete();
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#05070b] text-white flex flex-col items-center justify-between py-9 px-8 select-none overflow-hidden transition-all duration-900 ease-out ${
        phase === 'REVEAL'
          ? 'opacity-0 scale-110 blur-md pointer-events-none'
          : 'opacity-100 scale-100 blur-0'
      }`}
    >
      {/* Natural Studio Overhead Spotlight */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-1000"
        style={{
          background:
            phase === 'SEATBELT'
              ? 'radial-gradient(ellipse 75% 55% at 50% 42%, rgba(220,38,38,0.16) 0%, #05070b 75%)'
              : phase === 'READY' || phase === 'REVEAL'
              ? 'radial-gradient(ellipse 80% 60% at 50% 45%, rgba(56,189,248,0.22) 0%, #05070b 75%)'
              : 'radial-gradient(ellipse 75% 55% at 50% 42%, rgba(148,163,184,0.16) 0%, #05070b 75%)',
        }}
      />

      {/* Luminous Horizon Sweep Line on System Ready */}
      <div
        className={`absolute left-0 right-0 top-[66%] h-[2px] pointer-events-none transition-all duration-700 ${
          phase === 'READY' || phase === 'REVEAL' ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
        }`}
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(56,189,248,0.85) 50%, transparent 100%)',
          boxShadow: '0 0 24px rgba(56,189,248,0.8)',
        }}
      />

      {/* Subtle Horizon Floor Plane */}
      <div
        className="absolute left-0 right-0 bottom-0 h-[34%] pointer-events-none"
        style={{
          background: 'linear-gradient(to bottom, rgba(30,41,59,0.28) 0%, #030407 100%)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      />

      {/* Subtle Skip Button */}
      <button
        onClick={handleSkip}
        className="absolute top-5 right-6 z-30 flex items-center gap-1 px-3 py-1 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] text-slate-400 hover:text-white cursor-pointer"
      >
        <span>Skip</span>
        <SkipForward size={11} />
      </button>

      {/* Top Prominent Creator Signature */}
      <div
        className={`relative z-20 text-center pt-2 transition-all duration-1000 ${
          carArrived ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        <div className="text-[11px] tracking-[0.42em] text-slate-400 uppercase font-medium">
          TOYOTA ALLION 240
        </div>
        <h1 className="mt-1.5 text-3xl md:text-5xl font-extralight tracking-[0.22em] text-white uppercase drop-shadow-[0_4px_24px_rgba(255,255,255,0.18)]">
          SANKALPA WITHANAARACHCHI
        </h1>
      </div>

      {/* Center Animated Allion 240 */}
      <div className="relative z-20 w-full flex items-center justify-center my-auto">
        <div
          className="relative w-[62%] max-w-[650px]"
          style={{
            transform: carArrived
              ? `translateX(0) rotate(${brakingToStop ? '1.1deg' : '0deg'})`
              : 'translateX(-65vw) rotate(-0.8deg)',
            transition: 'transform 1.8s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Contact Shadow */}
          <div
            className="absolute left-[4%] right-[4%] bottom-[3%] h-[28px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 80%)',
              filter: 'blur(7px)',
            }}
          />

          {/* Auto Headlight Beam */}
          <div
            className="absolute pointer-events-none transition-opacity duration-700 mix-blend-screen"
            style={{
              left: `${cal.headlightX}%`,
              top: `${cal.headlightY}%`,
              width: '380px',
              height: '145px',
              transformOrigin: '0% 50%',
              transform: 'translateY(-45%) rotate(7deg)',
              opacity: lightsOn ? 1 : 0,
              background:
                'radial-gradient(ellipse at 0% 50%, rgba(224,242,254,0.72) 0%, rgba(186,230,253,0.22) 40%, rgba(186,230,253,0) 76%)',
              clipPath: 'polygon(0 44%, 100% 10%, 100% 95%, 0 56%)',
              filter: 'blur(10px)',
            }}
          />
          <div
            className="absolute w-10 h-6 rounded-full pointer-events-none transition-opacity duration-500 mix-blend-screen"
            style={{
              left: `${cal.headlightX}%`,
              top: `${cal.headlightY}%`,
              transform: 'translate(-50%, -50%)',
              opacity: lightsOn ? 1 : 0,
              background:
                'radial-gradient(circle, #ffffff 0%, rgba(186,230,253,0.75) 35%, transparent 75%)',
              filter: 'blur(3px)',
            }}
          />

          {/* Brake Light Glow */}
          <div
            className="absolute rounded-full pointer-events-none transition-opacity duration-200"
            style={{
              left: `${cal.brakeLightX}%`,
              top: `${cal.brakeLightY}%`,
              width: brakingToStop ? '92px' : '42px',
              height: brakingToStop ? '62px' : '28px',
              transform: 'translate(-50%, -50%)',
              opacity: brakingToStop ? 1 : lightsOn ? 0.6 : 0,
              background: brakingToStop
                ? 'radial-gradient(circle, rgba(255,30,30,0.95) 0%, rgba(239,68,68,0.45) 45%, transparent 75%)'
                : 'radial-gradient(circle, rgba(220,38,38,0.65) 0%, transparent 70%)',
              filter: brakingToStop ? 'blur(5px)' : 'blur(3px)',
            }}
          />

          <img
            src="./car/allion-body.png"
            alt="Toyota Allion 240"
            className="w-full h-auto block relative z-10 pointer-events-none"
            style={{
              filter: 'brightness(0.92) contrast(1.06) drop-shadow(0 18px 22px rgba(0,0,0,0.92))',
            }}
          />

          {!wheelMissing && (
            <>
              <img
                ref={wheelRearRef}
                src="./car/alloy-wheel.png"
                alt=""
                onError={() => setWheelMissing(true)}
                className="absolute z-20 rounded-full pointer-events-none"
                style={{
                  left: `${cal.rearWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  transform: 'translate(-50%, -50%)',
                }}
              />
              <img
                ref={wheelFrontRef}
                src="./car/alloy-wheel.png"
                alt=""
                className="absolute z-20 rounded-full pointer-events-none"
                style={{
                  left: `${cal.frontWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Bottom Minimal Status Line */}
      <div className="relative z-20 h-14 flex flex-col items-center justify-center text-center">
        {phase === 'JP_INTRO' && (
          <div className="space-y-1 transition-opacity duration-500">
            <div className="text-sm font-light tracking-wide text-white/95">
              トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。
            </div>
            <div className="text-[11px] tracking-[0.2em] text-slate-400 uppercase">
              Welcome to Toyota Allion 240
            </div>
          </div>
        )}

        {phase === 'SEATBELT' && (
          <div className="flex items-center gap-2.5 px-5 py-2 rounded-full bg-red-500/20 border border-red-400/45 text-red-200 animate-pulse">
            <ShieldAlert size={18} className="text-red-400" />
            <span className="text-xs font-semibold tracking-[0.2em] uppercase">
              Please Fasten Your Seatbelt
            </span>
          </div>
        )}

        {(phase === 'READY' || phase === 'REVEAL') && (
          <div className="text-xs tracking-[0.38em] text-sky-300 font-semibold uppercase">
            SYSTEM READY
          </div>
        )}
      </div>
    </div>
  );
};