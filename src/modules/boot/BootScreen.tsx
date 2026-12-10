import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, SkipForward } from 'lucide-react';

interface BootScreenProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type BootPhase = 'WELCOME' | 'JP_INTRO' | 'SEATBELT' | 'READY' | 'REVEAL';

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
    await new Promise((r) => setTimeout(r, 1800));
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
  const runIdRef = useRef(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    const myRunId = ++runIdRef.current;
    const isActive = () => runIdRef.current === myRunId;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const runAutoBoot = async () => {
      await sleep(250);
      if (!isActive()) return;
      playTone('welcome');

      setPhase('JP_INTRO');
      await sleep(300);
      if (!isActive()) return;

      await speakReliable(
        'トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。',
        'ja-JP',
        0.95,
        5500,
        isActive
      );
      if (!isActive()) return;

      await sleep(250);
      if (!isActive()) return;

      setPhase('SEATBELT');
      playTone('seatbelt');
      await sleep(250);
      if (!isActive()) return;

      await speakReliable(
        'Welcome Sankalpa. Please fasten your seatbelt before driving.',
        'en-US',
        0.95,
        4500,
        isActive
      );
      if (!isActive()) return;

      await sleep(200);
      if (!isActive()) return;

      setPhase('READY');
      playTone('os_reveal');

      await sleep(550);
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
      className={`fixed z-50 bg-[#05070b] text-white flex flex-col items-center justify-between py-10 px-8 select-none overflow-hidden transition-opacity duration-500 ${
        phase === 'REVEAL' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <button
        onClick={handleSkip}
        className="absolute top-5 right-6 z-30 flex items-center px-4 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-xs text-slate-300 active:scale-95"
      >
        <span className="mr-1.5">Skip</span>
        <SkipForward size={13} />
      </button>

      <div className="pt-2 text-center">
        <span className="inline-block px-4 py-1 rounded-full border border-cyan-500/40 bg-cyan-500/10 text-xs tracking-[0.35em] text-cyan-300 uppercase font-semibold">
          TOYOTA ALLION 240 • ULTIMATE OS
        </span>
      </div>

      <div
        className={`flex flex-col items-center text-center transition-opacity duration-700 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="text-xs tracking-[0.45em] text-slate-400 uppercase mb-3">
          WELCOME OWNER
        </div>
        <h1 className="text-3xl sm:text-5xl font-light tracking-[0.2em] text-white uppercase">
          SANKALPA WITHANAARACHCHI
        </h1>
        <div className="mt-6 w-72 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
      </div>

      <div className="h-16 flex flex-col items-center justify-center text-center">
        {(phase === 'WELCOME' || phase === 'JP_INTRO') && (
          <div>
            <div className="text-base font-normal text-white">
              トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。
            </div>
            <div className="text-xs tracking-[0.22em] text-slate-400 uppercase mt-1">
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
          <div className="text-xs tracking-[0.4em] text-cyan-300 font-bold uppercase">
            ALLION OS • SYSTEM READY
          </div>
        )}
      </div>
    </div>
  );
};
