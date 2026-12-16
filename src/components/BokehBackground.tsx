import { useEffect, useRef } from 'react';

interface BokehCircle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  rgb: [number, number, number];
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  softness: number;
}

const BOKEH_PALETTE: Array<[number, number, number]> = [
  [6, 182, 212],   // Cyan #06B6D4
  [34, 211, 238],  // Bright cyan
  [79, 70, 229],   // Indigo #4F46E5
  [129, 140, 248], // Soft indigo
  [250, 204, 21],  // Warm yellow #FACC15
  [254, 240, 138], // Soft warm gold
  [255, 255, 255], // Crisp white city light
];

export function BokehBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let isHidden = document.hidden;
    let rafId: number | null = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let circles: BokehCircle[] = [];

    const getCircleCount = () => (window.innerWidth < 768 ? 34 : 78);

    const spawnCircles = () => {
      const count = getCircleCount();
      circles = Array.from({ length: count }, (_, idx) => {
        // Concentrate ~78% of bokeh circles toward the bottom third like blurred city lights
        const isBottomBand = idx < Math.floor(count * 0.78);
        const y = isBottomBand
          ? height * (0.62 + Math.random() * 0.42)
          : height * (0.18 + Math.random() * 0.5);

        const radius = isBottomBand
          ? 14 + Math.random() * 44
          : 10 + Math.random() * 28;

        // Weighted palette: cyan, indigo, warm yellow, white
        const paletteWeights = [0, 1, 2, 3, 4, 5, 6, 0, 2, 4, 6];
        const rgb = BOKEH_PALETTE[paletteWeights[idx % paletteWeights.length]];

        return {
          x: Math.random() * width,
          y,
          radius,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.12 - 0.04,
          rgb,
          baseAlpha: isBottomBand ? 0.14 + Math.random() * 0.26 : 0.06 + Math.random() * 0.12,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.008 + Math.random() * 0.014,
          softness: 0.35 + Math.random() * 0.45,
        };
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spawnCircles();
    };

    const renderFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);

      // Subtle nocturnal horizon glow in bottom third
      const horizonGlow = ctx.createLinearGradient(0, height * 0.55, 0, height);
      horizonGlow.addColorStop(0, 'rgba(30, 27, 75, 0)');
      horizonGlow.addColorStop(0.55, 'rgba(79, 70, 229, 0.16)');
      horizonGlow.addColorStop(1, 'rgba(6, 182, 212, 0.18)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];

        if (animate) {
          c.x += c.vx;
          c.y += c.vy;
          c.twinklePhase += c.twinkleSpeed;

          if (c.x < -c.radius * 2) c.x = width + c.radius;
          if (c.x > width + c.radius * 2) c.x = -c.radius;
          if (c.y < height * 0.14) c.y = height + c.radius;
          if (c.y > height + c.radius * 2) c.y = height * 0.65;
        }

        const twinkle = animate ? 0.72 + 0.28 * Math.sin(c.twinklePhase) : 0.9;
        const alpha = c.baseAlpha * twinkle;
        const [r, g, b] = c.rgb;

        const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.radius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 1.15).toFixed(3)})`);
        grad.addColorStop(c.softness, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.58).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const tick = () => {
      if (reducedMotion || isHidden) {
        rafId = null;
        return;
      }
      renderFrame(true);
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reducedMotion) {
        renderFrame(false);
        return;
      }
      if (!isHidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      isHidden = document.hidden;
      if (isHidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!isHidden) {
        start();
      }
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      start();
    };

    resize();
    start();

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, #070620 0%, #0B0A2A 34%, #171543 68%, #1E1B4B 100%)',
      }}
      aria-hidden="true"
    >
      {/* Animated city-lights bokeh canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />

      {/* Dark readability gradient overlay */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(11, 10, 42, 0.25) 0%, rgba(7, 6, 32, 0.62) 72%, rgba(7, 6, 32, 0.78) 100%)',
        }}
      />
    </div>
  );
}
