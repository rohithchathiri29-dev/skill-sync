import { useEffect, useRef } from 'react';
import { Code2, Lightbulb, Settings, Trophy, Users } from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: 'indigo' | 'cyan';
  alpha: number;
}

interface AnimatedBackgroundProps {
  subtle?: boolean;
}

export function AnimatedBackground({ subtle = false }: AnimatedBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let animationFrameId: number | null = null;
    let isHidden = document.hidden;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: Particle[] = [];

    const mouse = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const getParticleCount = () => {
      const base = window.innerWidth < 768 ? 28 : 66;
      return subtle ? Math.round(base * 0.55) : base;
    };
    const getConnectionDistance = () => (window.innerWidth < 768 ? 105 : 148);
    const alphaScale = subtle ? 0.52 : 1;

    const createParticles = () => {
      const count = getParticleCount();
      particles = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (subtle ? 0.28 : 0.42),
        vy: (Math.random() - 0.5) * (subtle ? 0.28 : 0.42),
        radius: 1.4 + Math.random() * 1.9,
        hue: idx % 2 === 0 ? 'indigo' : 'cyan',
        alpha: (0.42 + Math.random() * 0.42) * alphaScale,
      }));
    };

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    };

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const maxDist = getConnectionDistance();
      const mouseRadius = 155;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (animate) {
          if (mouse.active) {
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 8 && dist < mouseRadius) {
              const force = (1 - dist / mouseRadius) * 0.018;
              p.vx += (dx / dist) * force;
              p.vy += (dy / dist) * force;
            }
          }

          // Gentle velocity damping to preserve calm drift
          p.vx *= 0.992;
          p.vy *= 0.992;

          const speed = Math.hypot(p.vx, p.vy);
          if (speed < 0.14) {
            p.vx += (Math.random() - 0.5) * 0.04;
            p.vy += (Math.random() - 0.5) * 0.04;
          } else if (speed > 0.95) {
            p.vx = (p.vx / speed) * 0.95;
            p.vy = (p.vy / speed) * 0.95;
          }

          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        // Connecting lines between nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j];
          const dx = p.x - other.x;
          const dy = p.y - other.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * 0.24 * alphaScale;
            const grad = ctx.createLinearGradient(p.x, p.y, other.x, other.y);
            grad.addColorStop(0, `rgba(99, 102, 241, ${lineAlpha.toFixed(3)})`);
            grad.addColorStop(1, `rgba(6, 182, 212, ${lineAlpha.toFixed(3)})`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
        }

        // Soft line to mouse cursor
        if (animate && mouse.active && !subtle) {
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const mdist = Math.hypot(mdx, mdy);
          if (mdist < mouseRadius) {
            const mAlpha = (1 - mdist / mouseRadius) * 0.28;
            ctx.strokeStyle = `rgba(34, 211, 238, ${mAlpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }

        // Glowing node
        const color =
          p.hue === 'indigo'
            ? `rgba(129, 140, 248, ${p.alpha.toFixed(2)})`
            : `rgba(34, 211, 238, ${p.alpha.toFixed(2)})`;

        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowBlur = subtle ? 6 : 10;
        ctx.shadowColor = p.hue === 'indigo' ? '#4F46E5' : '#06B6D4';
        ctx.fill();
        ctx.restore();
      }
    };

    const tick = () => {
      if (reducedMotion || isHidden) {
        animationFrameId = null;
        return;
      }
      drawFrame(true);
      animationFrameId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      if (reducedMotion) {
        drawFrame(false);
        return;
      }
      if (!isHidden) {
        animationFrameId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      isHidden = document.hidden;
      if (isHidden) {
        if (animationFrameId !== null) {
          window.cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      } else {
        startLoop();
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      startLoop();
    };

    resizeCanvas();
    startLoop();

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
      }
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, [subtle]);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden ss-animated-gradient"
      aria-hidden="true"
    >
      {/* Floating blurred gradient orbs */}
      <div className={`ss-orb ss-orb-indigo ${subtle ? 'opacity-50' : ''}`} />
      <div className={`ss-orb ss-orb-cyan ${subtle ? 'opacity-50' : ''}`} />
      <div className={`ss-orb ss-orb-blend ${subtle ? 'opacity-40' : ''}`} />

      {/* Subtle floating theme icons (full login page only) */}
      {!subtle && (
        <>
          <div className="ss-float-icon ss-float-slow-a top-[11%] left-[7%]">
            <Code2 className="w-10 h-10" strokeWidth={1.3} />
          </div>
          <div className="ss-float-icon ss-float-slow-b top-[18%] right-[11%]">
            <Lightbulb className="w-9 h-9" strokeWidth={1.3} />
          </div>
          <div className="ss-float-icon ss-float-slow-c bottom-[17%] left-[12%]">
            <Trophy className="w-9 h-9" strokeWidth={1.3} />
          </div>
          <div className="ss-float-icon ss-float-slow-a bottom-[14%] right-[9%]">
            <Settings className="w-10 h-10" strokeWidth={1.3} />
          </div>
          <div className="ss-float-icon ss-float-slow-b top-[52%] left-[42%] hidden lg:block">
            <Users className="w-9 h-9" strokeWidth={1.3} />
          </div>
        </>
      )}

      {/* Interactive particle sync network canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
}
