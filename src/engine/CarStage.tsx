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
    let cloudOffset = 0;
    let wheelAngle = 0;

    const roadGrain = Array.from({ length: 90 }, () => ({
      x: Math.random() * 1280,
      y: Math.random(),
      w: 2 + Math.random() * 16,
      a: 0.03 + Math.random() * 0.08,
    }));

    const stars = Array.from({ length: 45 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 340,
      r: 0.6 + Math.random() * 1.2,
      a: 0.25 + Math.random() * 0.6,
    }));

    const clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 240 + Math.random() * 80,
      y: 65 + Math.random() * 120,
      rx: 90 + Math.random() * 80,
      ry: 16 + Math.random() * 14,
    }));

    // Realistic Raindrop Particles
    const raindrops = Array.from({ length: 130 }, () => ({
      x: Math.random() * 1400,
      y: Math.random() * 720,
      len: 14 + Math.random() * 18,
      vy: 680 + Math.random() * 360,
      alpha: 0.18 + Math.random() * 0.35,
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

      wheelAngle = (wheelAngle + v * 52 * dt) % 360;
      const blurPx = v > 65 ? Math.min(1.8, (v - 65) / 65) : 0;
      const wheelTransform = `translate(-50%, -50%) rotate(${wheelAngle}deg)`;

      if (wheelFrontRef.current) {
        wheelFrontRef.current.style.transform = wheelTransform;
        wheelFrontRef.current.style.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
      }
      if (wheelRearRef.current) {
        wheelRearRef.current.style.transform = wheelTransform;
        wheelRearRef.current.style.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const horizonY = h * 0.55;
          const roadStartY = h * 0.64;

          ctx.clearRect(0, 0, w, h);

          // 1. SKY GRADIENT (Overcast when raining)
          const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
          if (rain) {
            if (night) {
              skyGrad.addColorStop(0, '#04070c');
              skyGrad.addColorStop(1, '#141d2b');
            } else {
              skyGrad.addColorStop(0, '#364454');
              skyGrad.addColorStop(0.6, '#58697a');
              skyGrad.addColorStop(1, '#7c8b99');
            }
          } else if (mode === 'SPORT') {
            if (night) {
              skyGrad.addColorStop(0, '#090306');
              skyGrad.addColorStop(0.55, '#1f080d');
              skyGrad.addColorStop(1, '#451219');
            } else {
              skyGrad.addColorStop(0, '#3b2435');
              skyGrad.addColorStop(0.45, '#8c3b3b');
              skyGrad.addColorStop(0.82, '#d97a54');
              skyGrad.addColorStop(1, '#f5b878');
            }
          } else if (mode === 'ECO') {
            if (night) {
              skyGrad.addColorStop(0, '#030d0c');
              skyGrad.addColorStop(0.55, '#07221f');
              skyGrad.addColorStop(1, '#0f3d36');
            } else {
              skyGrad.addColorStop(0, '#4f8691');
              skyGrad.addColorStop(0.5, '#96c5bf');
              skyGrad.addColorStop(0.85, '#d4e8dc');
              skyGrad.addColorStop(1, '#eaf3e6');
            }
          } else {
            if (night) {
              skyGrad.addColorStop(0, '#060a14');
              skyGrad.addColorStop(0.55, '#101a2e');
              skyGrad.addColorStop(1, '#1e2c42');
            } else {
              skyGrad.addColorStop(0, '#5f84a6');
              skyGrad.addColorStop(0.45, '#aec4d6');
              skyGrad.addColorStop(0.82, '#dfd8cc');
              skyGrad.addColorStop(1, '#ebdec8');
            }
          }
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, horizonY + 8);

          if (!rain && night) {
            stars.forEach((st) => {
              ctx.fillStyle = `rgba(255,255,255,${st.a})`;
              ctx.beginPath();
              ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
              ctx.fill();
            });
          } else if (!night) {
            cloudOffset = (cloudOffset + (4 + v * 0.25) * dt) % (w + 300);
            clouds.forEach((c) => {
              const cx = ((c.x - cloudOffset) % (w + 300) + (w + 300)) % (w + 300) - 150;
              const cg = ctx.createRadialGradient(cx, c.y, 6, cx, c.y, c.rx);
              cg.addColorStop(
                0,
                rain
                  ? 'rgba(40,52,66,0.55)'
                  : mode === 'SPORT'
                  ? 'rgba(255,220,195,0.42)'
                  : 'rgba(255,255,255,0.52)'
              );
              cg.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
              ctx.fill();
            });
          }

          if (!rain) {
            const sunGlow = ctx.createRadialGradient(w * 0.72, horizonY, 8, w * 0.72, horizonY, w * 0.45);
            if (mode === 'SPORT') {
              sunGlow.addColorStop(0, night ? 'rgba(239,68,68,0.34)' : 'rgba(255,165,105,0.75)');
              sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
            } else if (mode === 'ECO') {
              sunGlow.addColorStop(0, night ? 'rgba(16,185,129,0.26)' : 'rgba(230,255,240,0.72)');
              sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
            } else {
              sunGlow.addColorStop(0, night ? 'rgba(148,163,184,0.2)' : 'rgba(255,244,219,0.78)');
              sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
            }
            ctx.fillStyle = sunGlow;
            ctx.fillRect(0, 0, w, horizonY + 50);
          }

          // 2. LAYERED PARALLAX MOUNTAINS
          const pxPerSec = v * 17;
          farBgOffset = (farBgOffset + pxPerSec * 0.04 * dt) % w;
          nearBgOffset = (nearBgOffset + pxPerSec * 0.11 * dt) % w;

          ctx.fillStyle = rain
            ? night ? '#0e1520' : '#4a5a6a'
            : night
            ? mode === 'SPORT' ? '#240b11' : mode === 'ECO' ? '#0b2925' : '#131d2e'
            : mode === 'SPORT' ? '#8c534d' : mode === 'ECO' ? '#7ea39e' : '#9caab5';
          ctx.beginPath();
          ctx.moveTo(0, roadStartY);
          for (let x = 0; x <= w; x += 18) {
            const wx = x + farBgOffset;
            const y = horizonY - 14 + Math.sin(wx * 0.0032) * 24 + Math.sin(wx * 0.008) * 9;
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
          for (let x = 0; x <= w; x += 16) {
            const wx = x + nearBgOffset;
            const y = horizonY + 8 + Math.sin(wx * 0.0055) * 14 + Math.cos(wx * 0.013) * 5;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, roadStartY);
          ctx.closePath();
          ctx.fill();

          // 3. HIGHWAY GUARDRAIL & POSTS
          postOffset = (postOffset + pxPerSec * 0.65 * dt) % 150;
          ctx.fillStyle = night ? 'rgba(148,163,184,0.22)' : 'rgba(226,232,240,0.55)';
          ctx.fillRect(0, roadStartY - 10, w, 3);
          for (let x = w + 150 - postOffset; x > -150; x -= 150) {
            ctx.fillStyle = night ? 'rgba(100,116,139,0.35)' : 'rgba(100,116,139,0.65)';
            ctx.fillRect(x, roadStartY - 13, 3, 14);
            ctx.fillStyle = mode === 'SPORT' ? 'rgba(239,68,68,0.8)' : 'rgba(251,191,36,0.75)';
            ctx.fillRect(x, roadStartY - 11, 3, 3);
          }

          // 4. ASPHALT ROAD (Wet glossy look when raining)
          const roadGrad = ctx.createLinearGradient(0, roadStartY, 0, h);
          if (night || rain) {
            roadGrad.addColorStop(0, rain && !night ? '#454e59' : mode === 'SPORT' ? '#1c1215' : '#161c26');
            roadGrad.addColorStop(0.42, rain && !night ? '#2c343d' : '#0f131a');
            roadGrad.addColorStop(1, '#06080c');
          } else {
            roadGrad.addColorStop(0, '#85827d');
            roadGrad.addColorStop(0.28, '#5f6061');
            roadGrad.addColorStop(0.7, '#3f4145');
            roadGrad.addColorStop(1, '#232529');
          }
          ctx.fillStyle = roadGrad;
          ctx.fillRect(0, roadStartY, w, h - roadStartY);

          ctx.strokeStyle = night ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.52)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, roadStartY + 5);
          ctx.lineTo(w, roadStartY + 5);
          ctx.stroke();

          roadGrain.forEach((g) => {
            const depthMult = 0.6 + g.y * 1.5;
            g.x -= pxPerSec * depthMult * dt;
            if (g.x + g.w < 0) {
              g.x = w + Math.random() * 80;
              g.y = Math.random();
            }
            const py = roadStartY + 12 + g.y * (h - roadStartY - 16);
            const stretch = g.w + v * 0.3 * depthMult;
            ctx.fillStyle = night
              ? `rgba(255,255,255,${g.a * 0.55})`
              : `rgba(255,255,255,${g.a * 1.1})`;
            ctx.fillRect(g.x, py, stretch, 1.5);
          });

          roadOffset = (roadOffset + pxPerSec * 1.2 * dt) % 240;
          ctx.fillStyle =
            mode === 'SPORT'
              ? night ? 'rgba(248,113,113,0.45)' : 'rgba(255,230,210,0.75)'
              : mode === 'ECO'
              ? night ? 'rgba(52,211,153,0.4)' : 'rgba(235,255,245,0.72)'
              : night ? 'rgba(226,232,240,0.3)' : 'rgba(255,252,240,0.68)';
          const laneY = h * 0.85;
          for (let x = w + 240 - roadOffset; x > -240; x -= 240) {
            ctx.beginPath();
            ctx.moveTo(x, laneY);
            ctx.lineTo(x + 95, laneY);
            ctx.lineTo(x + 88, laneY + 5);
            ctx.lineTo(x - 7, laneY + 5);
            ctx.closePath();
            ctx.fill();
          }

          // 5. REALISTIC SPEED-REACTIVE RAIN STREAKS & ROAD SPLASHES
          if (rain) {
            const slantX = -(120 + v * 5.2); // Rain slants sharper as speed increases
            ctx.lineWidth = 1.2;
            raindrops.forEach((r) => {
              r.x += slantX * dt;
              r.y += r.vy * dt;
              if (r.y > h) {
                r.y = -20;
                r.x = Math.random() * (w + 350);
              }
              if (r.x < -50) r.x = w + Math.random() * 150;

              ctx.strokeStyle = `rgba(200, 225, 255, ${r.alpha})`;
              ctx.beginPath();
              ctx.moveTo(r.x, r.y);
              ctx.lineTo(r.x + (slantX / r.vy) * r.len, r.y + r.len);
              ctx.stroke();

              // Tiny splash ripple on wet road surface
              if (r.y > roadStartY + 15 && Math.random() > 0.96) {
                ctx.strokeStyle = `rgba(200, 225, 255, ${r.alpha * 0.6})`;
                ctx.beginPath();
                ctx.ellipse(r.x, r.y, 4, 1.5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            });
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
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {driveMode !== 'NORMAL' && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            boxShadow:
              driveMode === 'SPORT'
                ? 'inset 0 0 110px rgba(239, 68, 68, 0.32)'
                : 'inset 0 0 95px rgba(16, 185, 129, 0.24)',
          }}
        />
      )}

      <button
        onClick={() => setShowCalibrate((s) => !s)}
        className="absolute top-14 right-5 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 text-[11px] text-white/85 backdrop-blur-md cursor-pointer"
      >
        {showCalibrate ? <Check size={12} className="text-emerald-400" /> : <Sliders size={12} />}
        <span>{showCalibrate ? 'Done' : 'Align'}</span>
      </button>

      {imgMissing ? (
        <div className="relative z-20 max-w-md text-center p-6 rounded-2xl bg-black/70 border border-white/15 backdrop-blur-md text-white">
          <div className="text-sm font-bold mb-1">Allion 240 Photo එක දාන්න</div>
          <code className="text-sky-300 text-xs">public/car/allion-body.png</code>
        </div>
      ) : (
        <div
          className="relative z-10 w-[56%] max-w-[640px] transition-transform duration-300 ease-out"
          style={{ transform: `translateY(${58 + microBounce}px) rotate(${pitchAngle}deg)` }}
        >
          <div
            className="absolute left-[4%] right-[4%] bottom-[3%] h-[28px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.55) 52%, rgba(0,0,0,0) 78%)',
              filter: 'blur(7px)',
            }}
          />

          {headlightsOn && (
            <>
              <div
                className="absolute pointer-events-none transition-opacity duration-500 mix-blend-screen"
                style={{
                  left: `${cal.headlightX}%`,
                  top: `${cal.headlightY}%`,
                  width: '360px',
                  height: '140px',
                  transformOrigin: '0% 50%',
                  transform: 'translateY(-45%) rotate(7deg)',
                  opacity: isNight || isRaining ? 1 : 0.35,
                  background:
                    'radial-gradient(ellipse at 0% 50%, rgba(224,242,254,0.65) 0%, rgba(186,230,253,0.2) 40%, rgba(186,230,253,0) 75%)',
                  clipPath: 'polygon(0 44%, 100% 10%, 100% 95%, 0 56%)',
                  filter: 'blur(10px)',
                }}
              />
              <div
                className="absolute w-9 h-5 rounded-full pointer-events-none mix-blend-screen"
                style={{
                  left: `${cal.headlightX}%`,
                  top: `${cal.headlightY}%`,
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(circle, #ffffff 0%, rgba(186,230,253,0.7) 35%, transparent 75%)',
                  filter: 'blur(3px)',
                }}
              />
            </>
          )}

          {(isBraking || (headlightsOn && (isNight || isRaining))) && (
            <div
              className="absolute rounded-full pointer-events-none transition-all duration-150"
              style={{
                left: `${cal.brakeLightX}%`,
                top: `${cal.brakeLightY}%`,
                width: isBraking ? '90px' : '40px',
                height: isBraking ? '60px' : '26px',
                transform: 'translate(-50%, -50%)',
                background: isBraking
                  ? 'radial-gradient(circle, rgba(255,30,30,0.95) 0%, rgba(239,68,68,0.45) 45%, transparent 75%)'
                  : 'radial-gradient(circle, rgba(220,38,38,0.6) 0%, transparent 70%)',
                filter: isBraking ? 'blur(5px)' : 'blur(3px)',
              }}
            />
          )}

          <img
            src="./car/allion-body.png"
            alt="Toyota Allion 240"
            onError={() => setImgMissing(true)}
            className="w-full h-auto block relative z-10 pointer-events-none"
            style={{
              filter: isNight
                ? 'brightness(0.84) contrast(1.08) drop-shadow(0 16px 18px rgba(0,0,0,0.85))'
                : isRaining
                ? 'brightness(0.9) contrast(1.12) drop-shadow(0 16px 18px rgba(0,0,0,0.75))'
                : 'brightness(1.02) contrast(1.03) drop-shadow(0 14px 16px rgba(0,0,0,0.55))',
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
      )}

      {showCalibrate && (
        <div className="absolute right-5 top-24 z-30 w-60 p-4 rounded-2xl bg-black/80 border border-white/15 backdrop-blur-xl text-xs text-white space-y-2">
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