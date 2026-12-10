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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelFrontRef = useRef<HTMLImageElement | null>(null);
  const wheelRearRef = useRef<HTMLImageElement | null>(null);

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

  const speed = useCarStore((s) => s.speed);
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

  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let roadOffset = 0;
    let postOffset = 0;
    let farBgOffset = 0;
    let nearBgOffset = 0;
    let wheelAngle = 0;

    const roadGrain = Array.from({ length: 45 }, () => ({
      x: Math.random() * 640,
      y: Math.random(),
      w: 2 + Math.random() * 10,
      a: 0.04 + Math.random() * 0.08,
    }));

    const stars = Array.from({ length: 30 }, () => ({
      x: Math.random() * 640,
      y: Math.random() * 170,
      r: 0.6 + Math.random() * 1.0,
      a: 0.3 + Math.random() * 0.55,
    }));

    const raindrops = Array.from({ length: 70 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 360,
      len: 10 + Math.random() * 12,
      vy: 420 + Math.random() * 240,
      alpha: 0.2 + Math.random() * 0.3,
    }));

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      tickPhysics(dt);
      const state = useCarStore.getState();
      const v = state.speed;
      const mode = state.driveMode;
      const night = state.isNight;
      const rain = state.isRaining;

      // Smooth GPU-only rotation for front & rear wheels (no heavy CSS blur filter)
      wheelAngle = (wheelAngle + v * 52 * dt) % 360;
      const wheelTransform = `translate3d(-50%, -50%, 0) rotate(${wheelAngle}deg)`;

      if (wheelFrontRef.current) {
        wheelFrontRef.current.style.transform = wheelTransform;
      }
      if (wheelRearRef.current) {
        wheelRearRef.current.style.transform = wheelTransform;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const horizonY = h * 0.55;
          const roadStartY = h * 0.64;

          // 1. SKY GRADIENT
          const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
          if (rain) {
            if (night) {
              skyGrad.addColorStop(0, '#04070c');
              skyGrad.addColorStop(1, '#141d2b');
            } else {
              skyGrad.addColorStop(0, '#364454');
              skyGrad.addColorStop(1, '#7c8b99');
            }
          } else if (mode === 'SPORT') {
            if (night) {
              skyGrad.addColorStop(0, '#090306');
              skyGrad.addColorStop(1, '#451219');
            } else {
              skyGrad.addColorStop(0, '#3b2435');
              skyGrad.addColorStop(0.5, '#8c3b3b');
              skyGrad.addColorStop(1, '#f5b878');
            }
          } else if (mode === 'ECO') {
            if (night) {
              skyGrad.addColorStop(0, '#030d0c');
              skyGrad.addColorStop(1, '#0f3d36');
            } else {
              skyGrad.addColorStop(0, '#4f8691');
              skyGrad.addColorStop(0.5, '#96c5bf');
              skyGrad.addColorStop(1, '#eaf3e6');
            }
          } else {
            if (night) {
              skyGrad.addColorStop(0, '#060a14');
              skyGrad.addColorStop(0.55, '#101a2e');
              skyGrad.addColorStop(1, '#1e2c42');
            } else {
              skyGrad.addColorStop(0, '#5f84a6');
              skyGrad.addColorStop(0.5, '#aec4d6');
              skyGrad.addColorStop(1, '#ebdec8');
            }
          }
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, horizonY + 8);

          if (!rain && night) {
            stars.forEach((st) => {
              ctx.fillStyle = `rgba(255,255,255,${st.a})`;
              ctx.fillRect(st.x, st.y, st.r * 1.5, st.r * 1.5);
            });
          }

          // 2. LAYERED PARALLAX MOUNTAINS
          const pxPerSec = v * 11;
          farBgOffset = (farBgOffset + pxPerSec * 0.04 * dt) % w;
          nearBgOffset = (nearBgOffset + pxPerSec * 0.11 * dt) % w;

          ctx.fillStyle = rain
            ? night ? '#0e1520' : '#4a5a6a'
            : night
            ? mode === 'SPORT' ? '#240b11' : mode === 'ECO' ? '#0b2925' : '#131d2e'
            : mode === 'SPORT' ? '#8c534d' : mode === 'ECO' ? '#7ea39e' : '#9caab5';
          ctx.beginPath();
          ctx.moveTo(0, roadStartY);
          for (let x = 0; x <= w; x += 20) {
            const wx = x + farBgOffset;
            const y = horizonY - 8 + Math.sin(wx * 0.0064) * 14 + Math.sin(wx * 0.016) * 5;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, roadStartY);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = rain
            ? night ? '#0a0f18' : '#3d4a57'
            : night
            ? mode === 'SPORT' ? '#18080b' : mode === 'ECO' ? '#081d1a' : '#0f1622'
            : mode === 'SPORT' ? '#633c39' : mode === 'ECO' ? '#64857c' : '#8e8d87';
          ctx.beginPath();
          ctx.moveTo(0, roadStartY);
          for (let x = 0; x <= w; x += 20) {
            const wx = x + nearBgOffset;
            const y = horizonY + 4 + Math.sin(wx * 0.011) * 8 + Math.cos(wx * 0.026) * 3;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, roadStartY);
          ctx.closePath();
          ctx.fill();

          // 3. HIGHWAY GUARDRAIL & POSTS
          postOffset = (postOffset + pxPerSec * 0.65 * dt) % 90;
          ctx.fillStyle = night ? 'rgba(148,163,184,0.22)' : 'rgba(226,232,240,0.55)';
          ctx.fillRect(0, roadStartY - 6, w, 2);
          for (let x = w + 90 - postOffset; x > -90; x -= 90) {
            ctx.fillStyle = night ? 'rgba(100,116,139,0.35)' : 'rgba(100,116,139,0.65)';
            ctx.fillRect(x, roadStartY - 8, 2, 9);
            ctx.fillStyle = mode === 'SPORT' ? 'rgba(239,68,68,0.8)' : 'rgba(251,191,36,0.75)';
            ctx.fillRect(x, roadStartY - 7, 2, 2);
          }

          // 4. ASPHALT ROAD
          const roadGrad = ctx.createLinearGradient(0, roadStartY, 0, h);
          if (night || rain) {
            roadGrad.addColorStop(0, rain && !night ? '#454e59' : mode === 'SPORT' ? '#1c1215' : '#161c26');
            roadGrad.addColorStop(0.45, rain && !night ? '#2c343d' : '#0f131a');
            roadGrad.addColorStop(1, '#06080c');
          } else {
            roadGrad.addColorStop(0, '#85827d');
            roadGrad.addColorStop(0.35, '#5f6061');
            roadGrad.addColorStop(1, '#232529');
          }
          ctx.fillStyle = roadGrad;
          ctx.fillRect(0, roadStartY, w, h - roadStartY);

          ctx.strokeStyle = night ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.52)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, roadStartY + 3);
          ctx.lineTo(w, roadStartY + 3);
          ctx.stroke();

          roadGrain.forEach((g) => {
            const depthMult = 0.6 + g.y * 1.5;
            g.x -= pxPerSec * depthMult * dt;
            if (g.x + g.w < 0) {
              g.x = w + Math.random() * 40;
              g.y = Math.random();
            }
            const py = roadStartY + 8 + g.y * (h - roadStartY - 10);
            const stretch = g.w + v * 0.2 * depthMult;
            ctx.fillStyle = night
              ? `rgba(255,255,255,${g.a * 0.55})`
              : `rgba(255,255,255,${g.a * 1.1})`;
            ctx.fillRect(g.x, py, stretch, 1);
          });

          roadOffset = (roadOffset + pxPerSec * 1.2 * dt) % 140;
          ctx.fillStyle =
            mode === 'SPORT'
              ? night ? 'rgba(248,113,113,0.45)' : 'rgba(255,230,210,0.75)'
              : mode === 'ECO'
              ? night ? 'rgba(52,211,153,0.4)' : 'rgba(235,255,245,0.72)'
              : night ? 'rgba(226,232,240,0.3)' : 'rgba(255,252,240,0.68)';
          const laneY = h * 0.85;
          for (let x = w + 140 - roadOffset; x > -140; x -= 140) {
            ctx.fillRect(x, laneY, 55, 3);
          }

          // 5. RAIN STREAKS
          if (rain) {
            const slantX = -(80 + v * 3.2);
            ctx.lineWidth = 1;
            ctx.strokeStyle = 'rgba(200, 225, 255, 0.28)';
            ctx.beginPath();
            raindrops.forEach((r) => {
              r.x += slantX * dt;
              r.y += r.vy * dt;
              if (r.y > h) {
                r.y = -12;
                r.x = Math.random() * (w + 180);
              }
              if (r.x < -30) r.x = w + Math.random() * 80;

              ctx.moveTo(r.x, r.y);
              ctx.lineTo(r.x + (slantX / r.vy) * r.len, r.y + r.len);
            });
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [tickPhysics]);

  const pitchAngle = isAccelerating ? -0.9 : isBraking ? 1.3 : 0;
  const microBounce = speed > 15 ? Math.sin(speed * 1.3) * 0.55 : 0;

  return (
    <div className="relative w-full h-full bg-[#05070b] flex items-center justify-center overflow-hidden select-none border-0 outline-none">
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none border-0 outline-none block"
      />

      <button
        onClick={() => setShowCalibrate((s) => !s)}
        className="absolute top-14 right-5 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 border border-white/15 text-[11px] text-white/90 cursor-pointer"
      >
        {showCalibrate ? <Check size={12} className="text-emerald-400" /> : <Sliders size={12} />}
        <span>{showCalibrate ? 'Done' : 'Align'}</span>
      </button>

      {imgMissing ? (
        <div className="relative z-20 max-w-md text-center p-6 rounded-2xl bg-black/80 border border-white/15 text-white">
          <div className="text-sm font-bold mb-1">Allion 240 Photo Missing</div>
          <code className="text-sky-300 text-xs">public/car/allion-body.png</code>
        </div>
      ) : (
        <div
          className="relative z-10 w-[56%] max-w-[640px] bg-transparent border-0"
          style={{
            transform: `translate3d(0, ${58 + microBounce}px, 0) rotate(${pitchAngle}deg)`,
          }}
        >
          {/* Ground Contact Shadow (no heavy CSS filter blur) */}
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
            className="w-full h-auto block relative z-10 pointer-events-none bg-transparent border-0"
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
                className="absolute z-20 rounded-full pointer-events-none bg-transparent border-0"
                style={{
                  left: `${cal.rearWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              />
              <img
                ref={wheelFrontRef}
                src="./car/alloy-wheel.png"
                alt=""
                decoding="sync"
                loading="eager"
                className="absolute z-20 rounded-full pointer-events-none bg-transparent border-0"
                style={{
                  left: `${cal.frontWheelX}%`,
                  top: `${cal.wheelY}%`,
                  width: `${cal.wheelSize}%`,
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
              />
            </>
          )}
        </div>
      )}

      {showCalibrate && (
        <div className="absolute right-5 top-24 z-30 w-60 p-4 rounded-2xl bg-black/90 border border-white/15 text-xs text-white space-y-2">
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
