import React, { useEffect, useRef, useState } from 'react';
import { CloudRain, Delete, Lock, Moon, Sparkles, Volume2, VolumeX, Waves, X } from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';

type RelaxScene = 'RAIN' | 'OCEAN' | 'NIGHT_WIND';

export const CabinOverlay: React.FC = () => {
  const { cabinMode, setCabinMode, valetPin, speed, gear } = useCarStore();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [relaxScene, setRelaxScene] = useState<RelaxScene>('RAIN');
  const [relaxAudioOn, setRelaxAudioOn] = useState(true);
  const [timeStr, setTimeStr] = useState('');
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Clock updater for Night Standby & Relax Mode
  useEffect(() => {
    if (cabinMode === 'NONE') return;
    const update = () =>
      setTimeStr(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [cabinMode]);

  // Zero-RAM Web Audio Ambient Sound Generator for Relax Mode
  useEffect(() => {
    if (cabinMode !== 'RELAX' || !relaxAudioOn) {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const bufSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.03 * w) / 1.03;
        last = data[i];
        data[i] *= 2.5;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = relaxScene === 'RAIN' ? 'bandpass' : 'lowpass';
      filter.frequency.value = relaxScene === 'RAIN' ? 900 : relaxScene === 'OCEAN' ? 320 : 210;

      const gain = ctx.createGain();
      gain.gain.value = 0.22;

      // Gentle ocean/wind wave swell using slow LFO
      let lfo: OscillatorNode | null = null;
      if (relaxScene === 'OCEAN' || relaxScene === 'NIGHT_WIND') {
        lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = relaxScene === 'OCEAN' ? 0.14 : 0.08;
        lfoGain.gain.value = 0.11;
        lfo.connect(lfoGain).connect(gain.gain);
        lfo.start();
      }

      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();

      return () => {
        try {
          src.stop();
          lfo?.stop();
          ctx.close();
        } catch {}
        audioCtxRef.current = null;
      };
    } catch {}
  }, [cabinMode, relaxScene, relaxAudioOn]);

  if (cabinMode === 'NONE') return null;

  // 1. NIGHT MINIMALIST STANDBY (OLED Pitch Black, tap anywhere to wake)
  if (cabinMode === 'NIGHT_STANDBY') {
    return (
      <div
        onClick={() => setCabinMode('NONE')}
        className="fixed inset-0 z-50 bg-black text-white/85 flex flex-col items-center justify-center select-none cursor-pointer"
      >
        <div className="text-[11px] tracking-[0.4em] text-slate-600 uppercase mb-6">
          NIGHT STANDBY • TAP ANYWHERE TO WAKE
        </div>
        <div className="text-8xl md:text-9xl font-extralight font-mono tracking-tight text-slate-200">
          {timeStr}
        </div>
        <div className="mt-8 flex items-baseline gap-4 text-slate-400">
          <span className="text-5xl font-bold font-mono text-sky-400/80">{Math.round(speed)}</span>
          <span className="text-sm tracking-widest uppercase">KM/H</span>
          <span className="px-2.5 py-0.5 rounded bg-white/10 font-mono text-sm">
            {gear === 0 ? 'P' : `D${gear}`}
          </span>
        </div>
      </div>
    );
  }

  // 2. RELAX MODE (Ambient Parked Lounge)
  if (cabinMode === 'RELAX') {
    const bgGradient =
      relaxScene === 'RAIN'
        ? 'radial-gradient(ellipse at 50% 35%, #172a3a 0%, #06090f 78%)'
        : relaxScene === 'OCEAN'
        ? 'radial-gradient(ellipse at 50% 35%, #0e3a4a 0%, #040a10 78%)'
        : 'radial-gradient(ellipse at 50% 35%, #1d1b38 0%, #05050a 78%)';

    return (
      <div
        className="fixed inset-0 z-50 text-white flex flex-col items-center justify-between py-10 px-8 select-none"
        style={{ background: bgGradient }}
      >
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs tracking-[0.3em] text-sky-300 uppercase">
            <Sparkles size={15} />
            <span>ALLION RELAX LOUNGE</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRelaxAudioOn((a) => !a)}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              {relaxAudioOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              onClick={() => setCabinMode('NONE')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <X size={14} /> Exit Relax
            </button>
          </div>
        </div>

        <div className="text-center space-y-4">
          <div className="text-7xl md:text-8xl font-extralight font-mono tracking-tight">{timeStr}</div>
          <p className="text-xs tracking-[0.3em] text-slate-300 uppercase">
            Sankalpa Withanaarachchi • Allion 240 Cabin
          </p>
        </div>

        <div className="flex items-center gap-3 bg-black/40 p-2 rounded-2xl border border-white/10 backdrop-blur-xl">
          {(
            [
              ['RAIN', 'Midnight Rain', CloudRain],
              ['OCEAN', 'Ocean Waves', Waves],
              ['NIGHT_WIND', 'Kandy Mist', Moon],
            ] as [RelaxScene, string, React.ElementType][]
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setRelaxScene(id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                relaxScene === id
                  ? 'bg-sky-500/30 border border-sky-400/50 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 3. VALET MODE (4-Digit PIN Lock Screen)
  const handleDigit = (d: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + d;
    setPinInput(next);
    setPinError(false);
    if (next.length === 4) {
      if (next === valetPin) {
        setPinInput('');
        setCabinMode('NONE');
      } else {
        setPinError(true);
        setTimeout(() => setPinInput(''), 500);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#05070c]/95 backdrop-blur-2xl text-white flex flex-col items-center justify-center p-6 select-none">
      <div className="w-full max-w-xs text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center">
          <Lock size={26} className="text-sky-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold tracking-widest uppercase">VALET MODE LOCKED</h2>
          <p className="text-xs text-slate-400 mt-1">Enter 4-digit PIN to unlock Allion OS (Default: 2400)</p>
        </div>

        {/* PIN Dots */}
        <div className="flex justify-center gap-4 py-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full transition-all ${
                pinError
                  ? 'bg-red-500 scale-110'
                  : pinInput.length > i
                  ? 'bg-sky-400 scale-110'
                  : 'bg-white/20'
              }`}
            />
          ))}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'DEL'].map((key, idx) => {
            if (key === '') return <div key={idx} />;
            if (key === 'DEL') {
              return (
                <button
                  key={key}
                  onClick={() => setPinInput((p) => p.slice(0, -1))}
                  className="h-14 rounded-2xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <Delete size={18} />
                </button>
              );
            }
            return (
              <button
                key={key}
                onClick={() => handleDigit(key)}
                className="h-14 rounded-2xl bg-white/10 hover:bg-sky-500/30 border border-white/10 text-xl font-mono font-semibold cursor-pointer active:scale-95 transition-transform"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};