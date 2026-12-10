import React from 'react';
import { useCarStore } from '../../core/store/useCarStore';

export const SpeedGauge: React.FC = () => {
  const speed = useCarStore((s) => s.speed);
  const speedLimit = useCarStore((s) => s.speedLimit);
  const driveMode = useCarStore((s) => s.driveMode);
  const tripDistance = useCarStore((s) => s.tripDistance);
  const ecoScore = useCarStore((s) => s.ecoScore);

  const isOverLimit = speed > speedLimit;
  const maxGauge = 180;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  // 240-degree arc
  const arcLength = circumference * (240 / 360);
  const progress = Math.min(1, speed / maxGauge);
  const dashOffset = arcLength * (1 - progress);

  const strokeColor = isOverLimit
    ? '#ef4444'
    : driveMode === 'SPORT'
    ? '#f43f5e'
    : driveMode === 'ECO'
    ? '#10b981'
    : '#38bdf8';

  return (
    <div className="relative flex flex-col items-center justify-center w-[235px] p-4 rounded-[2rem] bg-black/45 border border-white/10 backdrop-blur-xl shadow-2xl">
      <div className="relative w-[200px] h-[185px] flex items-center justify-center">
        <svg viewBox="0 0 220 220" className="w-full h-full -rotate-[210deg]">
          {/* Background Track Arc */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="12"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Active Glowing Speed Arc */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            style={{
              filter: `drop-shadow(0 0 10px ${strokeColor})`,
              transition: 'stroke-dashoffset 80ms linear, stroke 300ms ease',
            }}
          />
        </svg>

        {/* Center Digital Speed Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
          <span
            className={`text-6xl font-black font-mono tracking-tighter leading-none ${
              isOverLimit ? 'text-red-400 animate-pulse' : 'text-white'
            }`}
          >
            {Math.round(speed)}
          </span>
          <span className="text-[11px] font-semibold tracking-[0.25em] text-slate-400 uppercase mt-1">
            KM/H
          </span>
          {isOverLimit && (
            <span className="mt-1.5 px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/50 text-[10px] font-bold text-red-400">
              LIMIT {speedLimit}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Mini Telemetry Strip */}
      <div className="w-full grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-center">
        <div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Trip A</div>
          <div className="text-sm font-mono font-bold text-white">
            {tripDistance.toFixed(1)} <span className="text-[10px] text-slate-400">km</span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Eco Score</div>
          <div className="text-sm font-mono font-bold text-emerald-400">{Math.round(ecoScore)}%</div>
        </div>
      </div>
    </div>
  );
};