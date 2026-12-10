import React from 'react';
import { Gauge, Mountain, RotateCcw, Trophy, X } from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';

export const TelemetryPanel: React.FC = () => {
  const {
    maxSpeed,
    tripDistance,
    altitude,
    zeroToSixty,
    zeroToHundred,
    ecoScore,
    resetTrip,
    resetTimers,
    setActiveModule,
  } = useCarStore();

  return (
    <div className="w-[340px] p-5 rounded-3xl bg-black/75 border border-white/15 backdrop-blur-2xl shadow-2xl text-slate-100 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
          <Gauge size={17} className="text-sky-400" />
          <span>PERFORMANCE TELEMETRY</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      {/* Acceleration Timers */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">0 – 60 km/h</div>
          <div className="text-2xl font-mono font-black text-sky-400 mt-1">
            {zeroToSixty !== null ? `${zeroToSixty}s` : '--.--'}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">0 – 100 km/h</div>
          <div className="text-2xl font-mono font-black text-rose-400 mt-1">
            {zeroToHundred !== null ? `${zeroToHundred}s` : '--.--'}
          </div>
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
          <Trophy size={14} className="mx-auto text-amber-400 mb-1" />
          <div className="text-sm font-mono font-bold">{maxSpeed}</div>
          <div className="text-[10px] text-slate-400">Max km/h</div>
        </div>
        <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
          <Mountain size={14} className="mx-auto text-emerald-400 mb-1" />
          <div className="text-sm font-mono font-bold">{altitude}m</div>
          <div className="text-[10px] text-slate-400">Altitude</div>
        </div>
        <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
          <div className="text-xs font-bold text-emerald-400 mb-0.5">ECO</div>
          <div className="text-sm font-mono font-bold">{Math.round(ecoScore)}%</div>
          <div className="text-[10px] text-slate-400">Driving</div>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={resetTimers}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs cursor-pointer"
        >
          <RotateCcw size={13} /> Reset Timers
        </button>
        <button
          onClick={resetTrip}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs cursor-pointer"
        >
          <RotateCcw size={13} /> Reset Trip ({tripDistance.toFixed(1)}k)
        </button>
      </div>
    </div>
  );
};