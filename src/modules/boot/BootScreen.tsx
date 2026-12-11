import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, SkipForward } from 'lucide-react';

interface BootScreenProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type BootPhase = 'IGNITION' | 'JP_INTRO' | 'SEATBELT' | 'READY' | 'REVEAL';

function setActiveUtterance(utter: SpeechSynthesisUtterance | null) {
  (window as unknown as { __allionUtterance?: SpeechSynthesisUtterance | null }).__allionUtterance = utter;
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
        gain.gain.exponentialRampToValueAtTime(0.085, now + i * 0.09 + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.09 + 1.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 1.35);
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
      [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((freq, i) => {
        const t = now + 0.08 + i * 0.1;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const peak = i === 4 ? 0.14 : 0.075;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.95);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    }
  } catch {}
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
    await new Promise((r) => setTimeout(r, 1700));
    return;
  }

  window.speechSynthesis.cancel();
  await new Promise((r) => setTimeout(r, 100));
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
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      utter.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices() || [];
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
  const [phase, setPhase] = useState<BootPhase>('IGNITION');
  const [textVisible, setTextVisible] = useState(false);
  const [imgAvailable, setImgAvailable] = useState(true);
  const runIdRef = useRef(0);

  useEffect(() => {
    const myRunId = ++runIdRef.current;
    const isActive = () => runIdRef.current === myRunId;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const runCinemaBoot = async () => {
      await sleep(300);
      if (!isActive()) return;
      playTone('welcome');

      await sleep(550);
      if (!isActive()) return;
      setTextVisible(true);
      setPhase('JP_INTRO');

      await speakReliable(
        'トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。',
        'ja-JP',
        0.95,
        5200,
        isActive
      );
      if (!isActive()) return;

      await sleep(220);
      if (!isActive()) return;

      setPhase('SEATBELT');
      playTone('seatbelt');
      await sleep(220);
      if (!isActive()) return;

      await speakReliable(
        'Welcome Sankalpa. Please fasten your seatbelt before driving.',
        'en-US',
        0.96,
        4200,
        isActive
      );
      if (!isActive()) return;

      await sleep(220);
      if (!isActive()) return;

      setPhase('READY');
      playTone('os_reveal');

      await sleep(550);
      if (!isActive()) return;

      setPhase('REVEAL');
      onRevealStart();

      await sleep(600);
      if (isActive()) onComplete();
    };

    runCinemaBoot();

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
      style={{ top: 0, right: 0, bottom: 0, left: 0 }}
      className={`fixed z-50 bg-black text-white overflow-hidden select-none transition-all duration-700 ${
        phase === 'REVEAL' ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* FULL-SCREEN CINEMATIC KEN-BURNS VIDEO LAYER */}
      {imgAvailable && (
        <div
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          className="allion-cinema-motion pointer-events-none"
        >
          <img
            src="./car/allion-front.png"
            alt="Toyota Allion 240"
            decoding="sync"
            loading="eager"
            onError={() => setImgAvailable(false)}
            className="w-full h-full object-cover block"
          />

          {/* Synchronized Xenon Headlight Ignition Flares */}
          <div
            className="allion-headlight-flash pointer-events-none"
            style={{
              position: 'absolute',
              left: '20.5%',
              top: '53%',
              width: '210px',
              height: '210px',
              borderRadius: '9999px',
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.55) 28%, rgba(56,189,248,0) 70%)',
            }}
          />
          <div
            className="allion-headlight-flash pointer-events-none"
            style={{
              position: 'absolute',
              left: '48.2%',
              top: '53.5%',
              width: '240px',
              height: '240px',
              borderRadius: '9999px',
              background:
                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.55) 28%, rgba(56,189,248,0) 70%)',
            }}
          />
        </div>
      )}

      {/* Cinema Metallic Light Sweep Across Frame */}
      <div
        className="allion-light-sweep pointer-events-none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: '32%',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(186,230,253,0.16) 50%, transparent 100%)',
        }}
      />

      {/* Top & Bottom Cinema Letterbox Vignette for Razor-Sharp Text */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.12) 26%, rgba(0,0,0,0.08) 68%, rgba(0,0,0,0.92) 100%)',
        }}
        className="pointer-events-none"
      />

      {/* Skip Button */}
      <button
        onClick={handleSkip}
        className="absolute top-5 right-6 z-30 flex items-center px-4 py-1.5 rounded-full bg-black/70 border border-white/20 text-xs text-slate-200 active:scale-95 cursor-pointer"
      >
        <span className="mr-1.5">Skip</span>
        <SkipForward size={13} />
      </button>

      {/* Top Luxury Title & Owner Name */}
      <div
        className={`relative z-20 pt-6 px-8 text-center transition-all duration-1000 ${
          textVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        <div className="inline-block px-4 py-1 rounded-full border border-cyan-400/40 bg-black/55 text-[11px] tracking-[0.42em] text-cyan-300 uppercase font-semibold">
          TOYOTA ALLION 240 • NZT240
        </div>
        <h1 className="mt-2.5 text-3xl sm:text-5xl font-extralight tracking-[0.26em] text-white uppercase">
          SANKALPA WITHANAARACHCHI
        </h1>
        <div
          className="mx-auto mt-3 h-[2px] transition-all duration-1000"
          style={{
            width: textVisible ? '380px' : '40px',
            background:
              phase === 'SEATBELT'
                ? 'linear-gradient(90deg, transparent 0%, #ef4444 50%, transparent 100%)'
                : 'linear-gradient(90deg, transparent 0%, #38bdf8 50%, transparent 100%)',
          }}
        />
      </div>

      {/* Bottom Cinematic Welcome Subtitle */}
      <div className="absolute bottom-7 left-0 right-0 z-20 px-8 flex flex-col items-center justify-center text-center">
        {(phase === 'IGNITION' || phase === 'JP_INTRO') && (
          <div className={`transition-opacity duration-700 ${textVisible ? 'opacity-100' : 'opacity-0'}`}>
            <div className="text-base font-light tracking-wider text-white">
              トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。
            </div>
            <div className="text-xs tracking-[0.3em] text-cyan-300/90 uppercase mt-1">
              Welcome Owner • Allion OS Initializing
            </div>
          </div>
        )}

        {phase === 'SEATBELT' && (
          <div className="flex items-center px-6 py-2.5 rounded-full bg-red-600/35 border border-red-400/75 text-red-100 shadow-2xl">
            <ShieldAlert size={18} className="text-red-300 mr-2.5" />
            <span className="text-xs font-bold tracking-[0.22em] uppercase">
              Welcome Sankalpa • Please Fasten Your Seatbelt
            </span>
          </div>
        )}

        {(phase === 'READY' || phase === 'REVEAL') && (
          <div className="px-6 py-2 rounded-full bg-cyan-500/20 border border-cyan-400/60 text-xs tracking-[0.42em] text-cyan-200 font-bold uppercase">
            ALLION OS • SYSTEM READY
          </div>
        )}
      </div>
    </div>
  );
};