import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, SkipForward } from 'lucide-react';

interface BootScreenProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type BootPhase = 'WELCOME' | 'JP_INTRO' | 'SEATBELT' | 'READY' | 'REVEAL';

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
  const [phase, setPhase] = useState<BootPhase>('WELCOME');
  const [visible, setVisible] = useState(false);
  const [hasHeroPhoto, setHasHeroPhoto] = useState(true);
  const runIdRef = useRef(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    const myRunId = ++runIdRef.current;
    const isActive = () => runIdRef.current === myRunId;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const runAutoBoot = async () => {
      await sleep(220);
      if (!isActive()) return;
      playTone('welcome');

      setPhase('JP_INTRO');
      await sleep(280);
      if (!isActive()) return;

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

      await sleep(180);
      if (!isActive()) return;

      setPhase('READY');
      playTone('os_reveal');

      await sleep(500);
      if (!isActive()) return;

      setPhase('REVEAL');
      onRevealStart();

      await sleep(450);
      if (isActive()) onComplete();
    };

    runAutoBoot();

    return () => {
      cancelAnimationFrame(raf);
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
      className={`fixed z-50 bg-[#04060b] text-white flex flex-col items-center justify-between py-9 px-8 select-none overflow-hidden transition-opacity duration-500 ${
        phase === 'REVEAL' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient Radial Studio Spotlight (Zero GPU blur overhead) */}
      <div
        style={{
          position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
          background:
            phase === 'SEATBELT'
              ? 'radial-gradient(ellipse 70% 50% at 50% 45%, rgba(220,38,38,0.18) 0%, #04060b 75%)'
              : 'radial-gradient(ellipse 75% 55% at 50% 45%, rgba(14,165,233,0.18) 0%, #04060b 75%)',
        }}
        className="pointer-events-none"
      />

      <button
        onClick={handleSkip}
        className="absolute top-5 right-6 z-30 flex items-center px-4 py-1.5 rounded-full bg-slate-900/90 border border-white/15 text-xs text-slate-300 active:scale-95 cursor-pointer"
      >
        <span className="mr-1.5">Skip</span>
        <SkipForward size={13} />
      </button>

      {/* Top Emblem */}
      <div className="relative z-20 pt-1 text-center">
        <span className="inline-block px-5 py-1 rounded-full border border-cyan-400/35 bg-cyan-500/10 text-[11px] tracking-[0.38em] text-cyan-300 uppercase font-semibold">
          TOYOTA ALLION 240 • NZT240
        </span>
      </div>

      {/* Center Luxury Hero + Owner Signature */}
      <div
        className={`relative z-20 flex flex-col items-center text-center transition-all duration-700 ${
          visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
        }`}
      >
        {hasHeroPhoto && (
          <img
            src="./car/allion-front.png"
            alt="Toyota Allion 240"
            onError={() => setHasHeroPhoto(false)}
            className="w-[340px] max-w-[55vw] h-auto mb-4 pointer-events-none"
          />
        )}

        <div className="text-[11px] tracking-[0.48em] text-slate-400 uppercase mb-2">
          WELCOME OWNER
        </div>
        <h1 className="text-3xl sm:text-5xl font-extralight tracking-[0.24em] text-white uppercase">
          SANKALPA WITHANAARACHCHI
        </h1>

        {/* Illuminated Horizon Sweep Bar */}
        <div
          className="mt-5 h-[2px] transition-all duration-1000"
          style={{
            width: visible ? '360px' : '40px',
            background:
              phase === 'SEATBELT'
                ? 'linear-gradient(90deg, transparent 0%, #ef4444 50%, transparent 100%)'
                : 'linear-gradient(90deg, transparent 0%, #38bdf8 50%, transparent 100%)',
          }}
        />
      </div>

      {/* Bottom Voice Status */}
      <div className="relative z-20 h-16 flex flex-col items-center justify-center text-center">
        {(phase === 'WELCOME' || phase === 'JP_INTRO') && (
          <div>
            <div className="text-sm font-light tracking-wide text-white/95">
              トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。
            </div>
            <div className="text-[11px] tracking-[0.25em] text-slate-400 uppercase mt-1">
              Welcome to Toyota Allion 240
            </div>
          </div>
        )}

        {phase === 'SEATBELT' && (
          <div className="flex items-center px-5 py-2.5 rounded-full bg-red-500/20 border border-red-400/60 text-red-200">
            <ShieldAlert size={18} className="text-red-400 mr-2.5" />
            <span className="text-xs font-bold tracking-[0.2em] uppercase">
              Welcome Sankalpa • Please Fasten Your Seatbelt
            </span>
          </div>
        )}

        {(phase === 'READY' || phase === 'REVEAL') && (
          <div className="text-xs tracking-[0.42em] text-cyan-300 font-bold uppercase">
            ALLION OS • SYSTEM READY
          </div>
        )}
      </div>
    </div>
  );
};