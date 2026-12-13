import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, SkipForward } from 'lucide-react';

interface BootScreenProps {
  onRevealStart: () => void;
  onComplete: () => void;
}

type BootPhase = 'WRYVIX' | 'JP_INTRO' | 'SEATBELT' | 'READY' | 'REVEAL';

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
        const peak = i === 4 ? 0.13 : 0.07;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.9);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.95);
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
    await new Promise((r) => setTimeout(r, 1500));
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

const WryvixLogoMark: React.FC<{ size?: number }> = ({ size = 48 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <rect x="2" y="2" width="60" height="60" rx="14" stroke="rgba(230,169,76,0.45)" strokeWidth="1.5" fill="rgba(230,169,76,0.06)" />
    <path
      d="M14 20L23.5 45L32 25L40.5 45L50 20"
      stroke="#E6A94C"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M27 20L32 32L37 20"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.85"
    />
  </svg>
);

export const BootScreen: React.FC<BootScreenProps> = ({ onRevealStart, onComplete }) => {
  const [phase, setPhase] = useState<BootPhase>('WRYVIX');
  const [logoIn, setLogoIn] = useState(false);
  const [imgAvailable, setImgAvailable] = useState(true);
  const runIdRef = useRef(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setLogoIn(true));
    const myRunId = ++runIdRef.current;
    const isActive = () => runIdRef.current === myRunId;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const runBoot = async () => {
      await sleep(220);
      if (!isActive()) return;
      playTone('welcome');

      // Show Wryvix + Allion OS brand splash cleanly
      await sleep(1650);
      if (!isActive()) return;

      setPhase('JP_INTRO');
      await speakReliable(
        'トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。',
        'ja-JP',
        0.96,
        5000,
        isActive
      );
      if (!isActive()) return;

      await sleep(180);
      if (!isActive()) return;

      setPhase('SEATBELT');
      playTone('seatbelt');
      await sleep(180);
      if (!isActive()) return;

      await speakReliable(
        'Welcome Sankalpa. Please fasten your seatbelt before driving.',
        'en-US',
        0.96,
        4000,
        isActive
      );
      if (!isActive()) return;

      await sleep(180);
      if (!isActive()) return;

      setPhase('READY');
      playTone('os_reveal');

      await sleep(450);
      if (!isActive()) return;

      setPhase('REVEAL');
      onRevealStart();

      await sleep(500);
      if (isActive()) onComplete();
    };

    runBoot();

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

  const isWryvixSplash = phase === 'WRYVIX';

  return (
    <div
      style={{ top: 0, right: 0, bottom: 0, left: 0 }}
      className={`fixed z-50 bg-[#040508] text-white overflow-hidden select-none transition-opacity duration-700 ${
        phase === 'REVEAL' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* PHASE 1: WRYVIX × ALLION OS LUXURY BRAND SPLASH */}
      <div
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        className={`z-30 flex flex-col items-center justify-center bg-[#040508] transition-opacity duration-700 ${
          isWryvixSplash ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`flex flex-col items-center transition-all duration-700 ${
            logoIn ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          }`}
        >
          <WryvixLogoMark size={68} />
          <div className="mt-5 text-3xl sm:text-4xl font-light tracking-[0.42em] text-white uppercase">
            ALLION OS
          </div>
          <div
            className="mt-4 h-[1.5px] transition-all duration-1000"
            style={{
              width: logoIn ? '220px' : '24px',
              background: 'linear-gradient(90deg, transparent 0%, #E6A94C 50%, transparent 100%)',
            }}
          />
          <div className="mt-4 flex items-center text-[11px] tracking-[0.36em] uppercase text-white/55">
            <span>POWERED BY</span>
            <span className="ml-2 font-semibold text-[#E6A94C]">WRYVIX</span>
          </div>
        </div>
      </div>

      {/* PHASE 2+: FULL-SCREEN ALLION 240 CINEMA REVEAL */}
      {!isWryvixSplash && imgAvailable && (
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
          <div
            className="allion-headlight-flash pointer-events-none"
            style={{
              position: 'absolute', left: '20.5%', top: '53%', width: '200px', height: '200px', borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(230,169,76,0.3) 35%, transparent 70%)',
            }}
          />
          <div
            className="allion-headlight-flash pointer-events-none"
            style={{
              position: 'absolute', left: '48.2%', top: '53.5%', width: '220px', height: '220px', borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(230,169,76,0.3) 35%, transparent 70%)',
            }}
          />
        </div>
      )}

      {/* Cinema Vignette */}
      <div
        style={{
          position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
          background: 'linear-gradient(180deg, rgba(4,5,8,0.86) 0%, rgba(4,5,8,0.08) 28%, rgba(4,5,8,0.08) 70%, rgba(4,5,8,0.92) 100%)',
        }}
        className="pointer-events-none"
      />

      {/* Skip Button */}
      <button
        onClick={handleSkip}
        className="absolute top-6 right-7 z-40 flex items-center px-3.5 py-1.5 rounded-full bg-white/10 text-xs text-white/80 active:scale-95 cursor-pointer"
      >
        <span className="mr-1.5">Skip</span>
        <SkipForward size={12} />
      </button>

      {/* Subtle Wryvix Watermark Badge Top-Left during Phase 2 */}
      {!isWryvixSplash && (
        <div className="absolute top-6 left-7 z-20 flex items-center">
          <WryvixLogoMark size={26} />
          <div className="ml-2.5">
            <div className="text-[10px] tracking-[0.28em] text-[#E6A94C] font-semibold">WRYVIX</div>
            <div className="text-[9px] tracking-[0.22em] text-white/45">ALLION OS</div>
          </div>
        </div>
      )}

      {/* Top Owner Title */}
      {!isWryvixSplash && (
        <div className="relative z-20 pt-8 px-8 text-center">
          <div className="text-[10px] tracking-[0.44em] text-[#E6A94C] uppercase font-medium">
            TOYOTA ALLION 240 • NZT240
          </div>
          <h1 className="mt-2 text-3xl sm:text-5xl font-extralight tracking-[0.26em] text-white uppercase">
            SANKALPA WITHANAARACHCHI
          </h1>
        </div>
      )}

      {/* Bottom Subtitle */}
      {!isWryvixSplash && (
        <div className="absolute bottom-8 left-0 right-0 z-20 px-8 flex flex-col items-center justify-center text-center">
          {phase === 'JP_INTRO' && (
            <div>
              <div className="text-sm font-light tracking-wider text-white/90">
                トヨタ・アリオン240へようこそ。安全で快適なドライブをお楽しみください。
              </div>
              <div className="text-[11px] tracking-[0.3em] text-white/45 uppercase mt-1.5">
                Welcome Owner • Allion OS
              </div>
            </div>
          )}

          {phase === 'SEATBELT' && (
            <div className="flex items-center px-5 py-2 rounded-full bg-red-600/30 border border-red-500/50 text-red-100">
              <ShieldAlert size={16} className="text-red-400 mr-2.5" />
              <span className="text-xs font-medium tracking-[0.2em] uppercase">
                Welcome Sankalpa • Please Fasten Your Seatbelt
              </span>
            </div>
          )}

          {(phase === 'READY' || phase === 'REVEAL') && (
            <div className="text-[11px] tracking-[0.42em] text-[#E6A94C] font-medium uppercase">
              SYSTEM READY
            </div>
          )}
        </div>
      )}
    </div>
  );
};