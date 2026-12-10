import React, { useEffect, useRef, useState } from 'react';
import { Sliders, Check, RotateCcw } from 'lucide-react';
import { useCarStore } from '../core/store/useCarStore';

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

export const CarStage: React.FC = () => {
  const wheelFrontRef = useRef<HTMLImageElement | null>(null);
  const wheelRearRef = useRef<HTMLImageElement | null>(null);
  const roadDashRef = useRef<HTMLDivElement | null>(null);
  const railPostRef = useRef<HTMLDivElement | null>(null);

  const [imgMissing, setImgMissing] = useState(false);
  const [wheelMissing, setWheelMissing] = useState(false);
  const [showCalibrate, setShowCalibrate] = useState(false);
  const [cal, setCal] = useState<CarCalibration>(() => {
    try {
      const saved = localStorage.getItem('allion_car_cal_v1');
      return saved ? { ...DEFAULT_CAL, ...JSON.parse(saved) } : DEFAULT_CAL;
    } catch {
      return DEFAULT_CAL;
    }
  });

  const isBraking = useCarStore((s) => s.isBraking);
  const isAccelerating = useCarStore((s) => s.isAccelerating);
  const isNight = useCarStore((s) => s.isNight);
  const isRaining = useCarStore((s) => s.isRaining);
  const headlightsOn = useCarStore((s) => s.headlightsOn);
  const driveMode = useCarStore((s) => s.driveMode);
  const tickPhysics = useCarStore((s) => s.tickPhysics);

  const updateCal = (key: keyof CarCalibration, value: number) => {
    setCal((prev) => {
      const next = { ...prev, [key]: value };
      localStorage.setItem('allion_car_cal_v1', JSON.stringify(next));
      return next;
    });
  };

  // Pure GPU transform-only animation loop (0% canvas overhead, buttery 60fps on Android 10)
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let wheelAngle = 0;
    let roadX = 0;
    let postX = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = useCarStore.getState();
      // Only run simulator physics when simulatorEnabled is true — NEVER override real GPS speed!
      if (state.simulatorEnabled) {
        tickPhysics(dt);
      }

      const v = useCarStore.getState().speed || 0;

      if (v > 0.3) {
        wheelAngle = (wheelAngle + v * 54 * dt) % 360;
        roadX = (roadX + v * 22 * dt) % 200;
        postX = (postX + v * 10 * dt) % 160;

        const wTrans = `translate3d(-50%, -50%, 0) rotate(${wheelAngle}deg)`;
        if (wheelFrontRef.current) wheelFrontRef.current.style.transform = wTrans;
        if (wheelRearRef.current) wheelRearRef.current.style.transform = wTrans;
        if (roadDashRef.current) roadDashRef.current.style.transform = `translate3d(-${roadX}px, 0, 0)`;
        if (railPostRef.current) railPostRef.current.style.transform = `translate3d(-${postX}px, 0, 0)`;
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [tickPhysics]);

  const skyBg = isRaining
    ? isNight
      ? 'linear-gradient(180deg, #04070c 0%, #141d2b 100%)'
      : 'linear-gradient(180deg, #364454 0%, #7c8b99 100%)'
    : driveMode === 'SPORT'
    ? isNight
      ? 'linear-gradient(180deg, #090306 0%, #3d0f17 100%)'
      : 'linear-gradient(180deg, #3b2435 0%, #9a3e3e 55%, #f0b172 100%)'
    : driveMode === 'ECO'
    ? isNight
      ? 'linear-gradient(180deg, #030d0c 0%, #0d3a33 100%)'
      : 'linear-gradient(180deg, #4b828d 0%, #96c5bf 60%, #e4f0e4 100%)'
    : isNight
    ? 'linear-gradient(180deg, #050912 0%, #101b30 58%, #1e2d45 100%)'
    : 'linear-gradient(180deg, #5b81a4 0%, #a9c1d4 55%, #e8dcc8 100%)';

  const roadBg =
    isNight || isRaining
      ? 'linear-gradient(180deg, #171d27 0%, #0e1218 45%, #06080c 100%)'
      : 'linear-gradient(180deg, #7c7a76 0%, #4b4d52 45%, #202226 100%)';

  const pitchAngle = isAccelerating ? -0.9 : isBraking ? 1.3 : 0;

  return (
    <div
      style={{ top: 0, right: 0, bottom: 0, left: 0 }}
      className="absolute w-full h-full bg-[#05070b] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Pure CSS Sky Layer (Zero CPU redraw) */}
      <div
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '64%', background: skyBg }}
        className="pointer-events-none"
      />

      {/* Static Lightweight Mountain Silhouette */}
      <svg
        viewBox="0 0 1280 180"
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, right: 0, top: '42%', width: '100%', height: '23%' }}
        className="pointer-events-none"
      >
        <path
          d="M0,180 L0,95 Q160,30 320,85 T640,70 T960,92 T1280,55 L1280,180 Z"
          fill={isNight ? (driveMode === 'SPORT' ? '#230a10' : '#0f1826') : '#7d8a96'}
          opacity="0.75"
        />
        <path
          d="M0,180 L0,125 Q210,75 420,120 T840,105 T1280,115 L1280,180 Z"
          fill={isNight ? '#0a1019' : '#5e666e'}
        />
      </svg>

      {/* Highway Guardrail (GPU-accelerated translate3d) */}
      <div
        style={{ position: 'absolute', left: 0, right: 0, top: '62.5%', height: '14px', overflow: 'hidden' }}
        className="pointer-events-none"
      >
        <div
          style={{
            position: 'absolute',
            top: '5px',
            left: 0,
            right: 0,
            height: '3px',
            background: isNight ? 'rgba(148,163,184,0.28)' : 'rgba(226,232,240,0.65)',
          }}
        />
        <div
          ref={railPostRef}
          style={{
            width: '150%',
            height: '100%',
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(251,191,36,0.75) 0px, rgba(251,191,36,0.75) 4px, transparent 4px, transparent 160px)',
            willChange: 'transform',
          }}
        />
      </div>

      {/* Pure CSS Asphalt Road + GPU Scrolling Dashed Lane Line */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '36%',
          background: roadBg,
          borderTop: isNight ? '2px solid rgba(255,255,255,0.16)' : '2px solid rgba(255,255,255,0.5)',
          overflow: 'hidden',
        }}
        className="pointer-events-none"
      >
        <div
          ref={roadDashRef}
          style={{
            position: 'absolute',
            top: '56%',
            left: 0,
            width: '150%',
            height: '5px',
            backgroundImage:
              driveMode === 'SPORT'
                ? 'repeating-linear-gradient(90deg, rgba(248,113,113,0.7) 0px, rgba(248,113,113,0.7) 75px, transparent 75px, transparent 200px)'
                : 'repeating-linear-gradient(90deg, rgba(241,245,249,0.55) 0px, rgba(241,245,249,0.55) 75px, transparent 75px, transparent 200px)',
            willChange: 'transform',
          }}
        />
      </div>

      {/* Align Button */}
      <button
        onClick={() => setShowCalibrate((s) => !s)}
        className="absolute top-14 right-5 z-30 flex items-center px-3 py-1 rounded-full bg-black/65 border border-white/15 text-[11px] text-white/90 cursor-pointer"
      >
        {showCalibrate ? <Check size={12} className="text-emerald-400 mr-1.5" /> : <Sliders size={12} className="mr-1.5" />}
        <span>{showCalibrate ? 'Done' : 'Align'}</span>
      </button>

      {/* Center Allion 240 Body + GPU Spinning Alloy Wheels */}
      {imgMissing ? (
        <div className="relative z-20 max-w-md text-center p-6 rounded-2xl bg-black/80 border border-white/15 text-white">
          <div className="text-sm font-bold mb-1">Allion 240 Photo Missing</div>
          <code className="text-sky-300 text-xs">public/car/allion-body.png</code>
        </div>
      ) : (
        <div
          className="relative z-10 w-[56%] max-w-[660px]"
          style={{
            transform: `translate3d(0, 56px, 0) rotate(${pitchAngle}deg)`,
            transition: 'transform 220ms ease-out',
            willChange: 'transform',
          }}
        >
          <div
            className="absolute left-[6%] right-[6%] bottom-[3%] h-[18px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.4) 55%, rgba(0,0,0,0) 80%)',
            }}
          />

          {headlightsOn && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: `${cal.headlightX}%`,
                top: `${cal.headlightY}%`,
                width: '280px',
                height: '110px',
                transformOrigin: '0% 50%',
                transform: 'translateY(-45%) rotate(7deg)',
                opacity: isNight || isRaining ? 0.85 : 0.3,
                background:
                  'radial-gradient(ellipse at 0% 50%, rgba(224,242,254,0.6) 0%, rgba(186,230,253,0.18) 45%, rgba(186,230,253,0) 78%)',
                clipPath: 'polygon(0 44%, 100% 10%, 100% 95%, 0 56%)',
              }}
            />
          )}

          {(isBraking || (headlightsOn && (isNight || isRaining))) && (
            <div
              className="absolute rounded-full pointer-events-none"
              style={{
                left: `${cal.brakeLightX}%`,
                top: `${cal.brakeLightY}%`,
                width: isBraking ? '72px' : '34px',
                height: isBraking ? '48px' : '22px',
                transform: 'translate(-50%, -50%)',
                background: isBraking
                  ? 'radial-gradient(circle, rgba(255,30,30,0.92) 0%, rgba(239,68,68,0.4) 45%, transparent 75%)'
                  : 'radial-gradient(circle, rgba(220,38,38,0.55) 0%, transparent 70%)',
              }}
            />
          )}

          <img
            src="./car/allion-body.png"
            alt="Toyota Allion 240"
            decoding="sync"
            loading="eager"
            onError={() => setImgMissing(true)}
            className="w-full h-auto block relative z-10 pointer-events-none"
          />

          {!wheelMissing && (
            <>
              <img
                ref={wheelRearRef}
                src="./car/alloy-wheel.png"
                alt=""
                decoding="sync"
                loading="eager"
                onError={() => setWheelMissing(true)}
                className="absolute z-20 rounded-full pointer-events-none block"
                style={{
                  left: `${cal.rearWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  height: 'auto',
                  transform: 'translate3d(-50%, -50%, 0)',
                  willChange: 'transform',
                }}
              />
              <img
                ref={wheelFrontRef}
                src="./car/alloy-wheel.png"
                alt=""
                decoding="sync"
                loading="eager"
                className="absolute z-20 rounded-full pointer-events-none block"
                style={{
                  left: `${cal.frontWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  height: 'auto',
                  transform: 'translate3d(-50%, -50%, 0)',
                  willChange: 'transform',
                }}
              />
            </>
          )}
        </div>
      )}

      {showCalibrate && (
        <div className="absolute right-5 top-24 z-30 w-60 p-4 rounded-2xl bg-black/95 border border-white/15 text-xs text-white space-y-2">
          <div className="flex items-center justify-between font-semibold">
            <span>Wheel & Light Align</span>
            <button
              onClick={() => {
                setCal(DEFAULT_CAL);
                localStorage.setItem('allion_car_cal_v1', JSON.stringify(DEFAULT_CAL));
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw size={13} />
            </button>
          </div>
          {(
            [
              ['Rear Wheel X', 'rearWheelX', 10, 40, 0.5],
              ['Front Wheel X', 'frontWheelX', 55, 90, 0.5],
              ['Wheels Y', 'wheelY', 50, 92, 0.5],
              ['Wheel Size', 'wheelSize', 8, 22, 0.2],
              ['Headlight X', 'headlightX', 65, 100, 0.5],
              ['Headlight Y', 'headlightY', 30, 80, 0.5],
              ['Brake Light X', 'brakeLightX', 0, 35, 0.5],
              ['Brake Light Y', 'brakeLightY', 30, 80, 0.5],
            ] as const
          ).map(([label, key, min, max, step]) => (
            <div key={key} className="space-y-0.5">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>{label}</span>
                <span className="font-mono text-sky-400">{cal[key]}%</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={cal[key]}
                onChange={(e) => updateCal(key, Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
