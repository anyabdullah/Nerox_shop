import { useEffect, useRef } from 'react';

interface HeroAmbientCanvasProps {
  theme: 'dark' | 'light';
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  hue: 'cyan' | 'violet' | 'white';
}

/**
 * Calm, Stripe / Apple Pro-grade flowing silk-aurora ambient canvas
 * with a gentle cursor-reactive studio softbox glow and drifting micro-motes.
 */
export function HeroAmbientCanvas({ theme }: HeroAmbientCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 1280;
    let height = 640;
    let dpr = 1;
    let rafId = 0;
    let disposed = false;

    const targetPtr = { x: 0.68, y: 0.42 };
    const ptr = { x: 0.68, y: 0.42 };

    const motes: DustMote[] = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.79) % 100) / 100,
      r: 0.9 + (i % 3) * 0.55,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.002 + (i % 5) * 0.0008)),
      vy: -(0.0025 + (i % 4) * 0.0009),
      alpha: 0.16 + (i % 4) * 0.08,
      phase: i * 0.85,
      hue: i % 3 === 0 ? 'cyan' : i % 3 === 1 ? 'violet' : 'white',
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = Math.max(parent.clientWidth, 320);
      height = Math.max(parent.clientHeight, 360);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (e.clientY > rect.bottom + 80 || e.clientY < rect.top - 80) return;
      targetPtr.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetPtr.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const drawRibbon = (
      t: number,
      baseY: number,
      amp: number,
      freq: number,
      speed: number,
      thickness: number,
      stops: Array<[number, string]>
    ) => {
      ctx.save();
      ctx.beginPath();
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * width;
        const wave =
          Math.sin(u * Math.PI * freq + t * speed) * amp +
          Math.cos(u * Math.PI * (freq * 0.6) - t * speed * 0.72) * (amp * 0.45);
        const y = height * baseY + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const x = u * width;
        const wave =
          Math.sin(u * Math.PI * freq + t * speed + 0.55) * (amp * 0.9) +
          Math.cos(u * Math.PI * (freq * 0.6) - t * speed * 0.65) * (amp * 0.4);
        const taper = Math.sin(u * Math.PI);
        const y = height * baseY + wave + thickness * (0.45 + 0.55 * taper);
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      for (const [offset, color] of stops) {
        grad.addColorStop(offset, color);
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const drawFineCrest = (
      t: number,
      baseY: number,
      amp: number,
      freq: number,
      speed: number,
      colorA: string,
      colorB: string
    ) => {
      ctx.save();
      ctx.beginPath();
      const steps = 72;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * width;
        const y =
          height * baseY +
          Math.sin(u * Math.PI * freq + t * speed) * amp +
          Math.cos(u * Math.PI * (freq * 0.55) - t * speed * 0.7) * (amp * 0.4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
      lineGrad.addColorStop(0, 'rgba(0,0,0,0)');
      lineGrad.addColorStop(0.28, colorA);
      lineGrad.addColorStop(0.68, colorB);
      lineGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    };

    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (dt: number) => {
      const isDark = themeRef.current === 'dark';
      ptr.x += (targetPtr.x - ptr.x) * Math.min(1, dt * 2.2);
      ptr.y += (targetPtr.y - ptr.y) * Math.min(1, dt * 2.2);

      ctx.clearRect(0, 0, width, height);

      // 1. Wide studio softbox behind the 3D showcase stage
      const stageX = width * (0.72 + (ptr.x - 0.5) * 0.08 + Math.sin(elapsed * 0.28) * 0.03);
      const stageY = height * (0.48 + (ptr.y - 0.5) * 0.07 + Math.cos(elapsed * 0.24) * 0.03);
      const softbox = ctx.createRadialGradient(stageX, stageY, 10, stageX, stageY, Math.max(width, height) * 0.48);
      if (isDark) {
        softbox.addColorStop(0, 'rgba(148, 163, 184, 0.12)');
        softbox.addColorStop(0.38, 'rgba(56, 189, 248, 0.08)');
        softbox.addColorStop(0.72, 'rgba(15, 23, 42, 0.04)');
        softbox.addColorStop(1, 'rgba(5, 5, 8, 0)');
      } else {
        softbox.addColorStop(0, 'rgba(15, 23, 42, 0.065)');
        softbox.addColorStop(0.42, 'rgba(14, 165, 233, 0.06)');
        softbox.addColorStop(1, 'rgba(244, 246, 250, 0)');
      }
      ctx.fillStyle = softbox;
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle counter-balance ambient aura on the left copy side
      const leftX = width * (0.18 + Math.cos(elapsed * 0.19) * 0.04);
      const leftY = height * (0.3 + Math.sin(elapsed * 0.23) * 0.04);
      const leftGlow = ctx.createRadialGradient(leftX, leftY, 8, leftX, leftY, Math.max(width, height) * 0.42);
      if (isDark) {
        leftGlow.addColorStop(0, 'rgba(51, 65, 85, 0.22)');
        leftGlow.addColorStop(0.55, 'rgba(30, 41, 59, 0.06)');
        leftGlow.addColorStop(1, 'rgba(5, 5, 8, 0)');
      } else {
        leftGlow.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
        leftGlow.addColorStop(0.55, 'rgba(226, 232, 240, 0.08)');
        leftGlow.addColorStop(1, 'rgba(244, 246, 250, 0)');
      }
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, width, height);

      // 3. Layered serene studio silk ribbons (zero harsh neon lasers)
      drawRibbon(elapsed, 0.56, Math.min(48, height * 0.08), 1.55, 0.24, height * 0.22, isDark
        ? [
            [0, 'rgba(148, 163, 184, 0)'],
            [0.26, 'rgba(148, 163, 184, 0.065)'],
            [0.54, 'rgba(56, 189, 248, 0.055)'],
            [0.78, 'rgba(100, 116, 139, 0.065)'],
            [1, 'rgba(148, 163, 184, 0)'],
          ]
        : [
            [0, 'rgba(15, 23, 42, 0)'],
            [0.28, 'rgba(100, 116, 139, 0.055)'],
            [0.58, 'rgba(14, 165, 233, 0.045)'],
            [0.82, 'rgba(100, 116, 139, 0.04)'],
            [1, 'rgba(15, 23, 42, 0)'],
          ]
      );

      drawRibbon(elapsed + 2.4, 0.68, Math.min(42, height * 0.07), 1.3, -0.2, height * 0.2, isDark
        ? [
            [0, 'rgba(148, 163, 184, 0)'],
            [0.3, 'rgba(56, 189, 248, 0.045)'],
            [0.64, 'rgba(148, 163, 184, 0.055)'],
            [0.88, 'rgba(51, 65, 85, 0.04)'],
            [1, 'rgba(51, 65, 85, 0)'],
          ]
        : [
            [0, 'rgba(14, 165, 233, 0)'],
            [0.32, 'rgba(148, 163, 184, 0.05)'],
            [0.65, 'rgba(14, 165, 233, 0.035)'],
            [1, 'rgba(148, 163, 184, 0)'],
          ]
      );

      // 4. Whisper-thin specular silver ridge lines for refined architectural depth
      drawFineCrest(
        elapsed,
        0.56,
        Math.min(48, height * 0.08),
        1.55,
        0.24,
        isDark ? 'rgba(203, 213, 225, 0.14)' : 'rgba(71, 85, 105, 0.1)',
        isDark ? 'rgba(125, 211, 252, 0.16)' : 'rgba(14, 165, 233, 0.1)'
      );
      drawFineCrest(
        elapsed + 2.4,
        0.68,
        Math.min(42, height * 0.07),
        1.3,
        -0.2,
        isDark ? 'rgba(148, 163, 184, 0.11)' : 'rgba(100, 116, 139, 0.08)',
        isDark ? 'rgba(186, 230, 253, 0.12)' : 'rgba(14, 165, 233, 0.08)'
      );

      // 5. Delicate drifting dust motes
      for (const m of motes) {
        if (!prefersReducedMotion) {
          m.x = (m.x + m.vx * dt + 1) % 1;
          m.y = (m.y + m.vy * dt + 1) % 1;
        }
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 1.4 + m.phase);
        const alpha = m.alpha * twinkle * (isDark ? 1 : 0.65);
        const px = m.x * width;
        const py = m.y * height;

        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        if (m.hue === 'cyan') {
          ctx.fillStyle = isDark
            ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
            : `rgba(2, 132, 199, ${alpha.toFixed(3)})`;
        } else if (m.hue === 'violet') {
          ctx.fillStyle = isDark
            ? `rgba(196, 181, 253, ${alpha.toFixed(3)})`
            : `rgba(109, 40, 217, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = isDark
            ? `rgba(241, 245, 249, ${(alpha * 0.85).toFixed(3)})`
            : `rgba(15, 23, 42, ${(alpha * 0.35).toFixed(3)})`;
        }
        ctx.fill();
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!document.hidden && !prefersReducedMotion) {
        elapsed += dt;
        renderFrame(dt);
      }
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    renderFrame(0.016);
    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
    />
  );
}
