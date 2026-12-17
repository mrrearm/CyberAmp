import { useEffect, useRef } from 'react';
import { CyberPreset } from '../types/player';

interface CyberEyesCanvasProps {
  isPlaying: boolean;
  cyberPreset: CyberPreset;
  intensity: number;
  getAnalyserSnapshot: () => { freq: Uint8Array; time: Uint8Array };
  className?: string;
}

const EYE_COLORS: Record<
  CyberPreset,
  { irisInner: string; irisOuter: string; glowRgb: string; ring: string }
> = {
  neural: {
    irisInner: '#7df9ff',
    irisOuter: '#0284c7',
    glowRgb: '0, 240, 255',
    ring: '#e0f7ff',
  },
  matrix: {
    irisInner: '#6ee7b7',
    irisOuter: '#059669',
    glowRgb: '16, 185, 129',
    ring: '#d1fae5',
  },
  solar: {
    irisInner: '#fcd34d',
    irisOuter: '#ea580c',
    glowRgb: '245, 158, 11',
    ring: '#fef3c7',
  },
};

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function CyberEyesCanvas({
  isPlaying,
  cyberPreset,
  intensity,
  getAnalyserSnapshot,
  className = '',
}: CyberEyesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    // Eye open/close state machine: cycles naturally between closed and open
    let cycleStart = performance.now();
    // Period: 4.2s total (0..0.45s opening, 0.45..2.85s open, 2.85..3.25s closing, 3.25..4.2s closed)
    const CYCLE_MS = 4200;

    const drawEye = (
      cx: number,
      cy: number,
      rx: number,
      maxRy: number,
      tiltRad: number,
      openness: number,
      gazeX: number,
      gazeY: number,
      bass: number,
      dpr: number,
      palette: (typeof EYE_COLORS)[CyberPreset]
    ) => {
      if (openness <= 0.015) return;

      const curRy = Math.max(1.2 * dpr, maxRy * openness);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltRad);

      // Almond path coordinates
      const leftX = -rx;
      const rightX = rx;
      const innerY = rx * 0.06;
      const outerY = -rx * 0.04;
      const topCtrlY = -curRy * 1.48;
      const botCtrlY = curRy * 1.18;

      // Soft ambient eyelid skin blend around the seam so closed lash line disappears cleanly
      if (openness > 0.08) {
        const maskGrad = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.05);
        maskGrad.addColorStop(0, `rgba(84, 102, 158, ${0.88 * Math.min(1, openness * 1.6)})`);
        maskGrad.addColorStop(0.75, `rgba(82, 100, 155, ${0.55 * Math.min(1, openness * 1.4)})`);
        maskGrad.addColorStop(1, 'rgba(82, 100, 155, 0)');
        ctx.fillStyle = maskGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.05, maxRy * 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Clip to almond eye aperture
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftX, innerY);
      ctx.quadraticCurveTo(0, topCtrlY, rightX, outerY);
      ctx.quadraticCurveTo(0, botCtrlY, leftX, innerY);
      ctx.closePath();
      ctx.clip();

      // 1. Shaded cool cybernetic sclera
      const scleraGrad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx * 1.02);
      scleraGrad.addColorStop(0, '#eef6ff');
      scleraGrad.addColorStop(0.62, '#bfd5f5');
      scleraGrad.addColorStop(1, '#5d74a8');
      ctx.fillStyle = scleraGrad;
      ctx.fillRect(-rx * 1.1, -maxRy * 1.6, rx * 2.2, maxRy * 3.2);

      // 2. Iris & Cybernetic HUD Reticle
      const irisR = rx * 0.44;
      const ix = gazeX * rx * 0.16;
      const iy = -maxRy * 0.08 + gazeY * maxRy * 0.12;

      // Outer limbal ring
      const irisGrad = ctx.createRadialGradient(ix, iy, irisR * 0.18, ix, iy, irisR);
      irisGrad.addColorStop(0, palette.ring);
      irisGrad.addColorStop(0.38, palette.irisInner);
      irisGrad.addColorStop(0.84, palette.irisOuter);
      irisGrad.addColorStop(1, '#071124');

      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Radial cyber-iris fibers
      ctx.strokeStyle = `rgba(${palette.glowRgb}, 0.55)`;
      ctx.lineWidth = Math.max(0.7, 0.9 * dpr);
      for (let f = 0; f < 18; f++) {
        const ang = (f / 18) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ang) * irisR * 0.42, iy + Math.sin(ang) * irisR * 0.42);
        ctx.lineTo(ix + Math.cos(ang) * irisR * 0.92, iy + Math.sin(ang) * irisR * 0.92);
        ctx.stroke();
      }

      // Inner HUD target ring
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 + bass * 0.4})`;
      ctx.lineWidth = Math.max(0.8, 1.0 * dpr);
      ctx.beginPath();
      ctx.arc(ix, iy, irisR * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Pupil (pulses subtly with bass)
      const pupilR = irisR * (0.36 + bass * 0.09);
      ctx.fillStyle = '#030712';
      ctx.beginPath();
      ctx.arc(ix, iy, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // 4. Specular catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ix - irisR * 0.28, iy - irisR * 0.28, irisR * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(224, 247, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(ix + irisR * 0.25, iy + irisR * 0.24, irisR * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // 5. Realistic upper eyelid shadow cast onto sclera & iris
      const lidShadow = ctx.createLinearGradient(0, topCtrlY * 0.85, 0, topCtrlY * 0.2 + curRy * 0.35);
      lidShadow.addColorStop(0, 'rgba(6, 12, 28, 0.72)');
      lidShadow.addColorStop(1, 'rgba(6, 12, 28, 0)');
      ctx.fillStyle = lidShadow;
      ctx.fillRect(-rx * 1.1, -maxRy * 1.6, rx * 2.2, maxRy * 1.8);

      ctx.restore(); // end almond clip

      // 6. Crisp Upper & Lower Lash Rim
      ctx.strokeStyle = '#080e1c';
      ctx.lineWidth = Math.max(1.6, 2.5 * dpr);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftX, innerY);
      ctx.quadraticCurveTo(0, topCtrlY, rightX, outerY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(18, 28, 52, 0.72)';
      ctx.lineWidth = Math.max(1.0, 1.4 * dpr);
      ctx.beginPath();
      ctx.moveTo(leftX, innerY);
      ctx.quadraticCurveTo(0, botCtrlY, rightX, outerY);
      ctx.stroke();

      // 7. Subtle neon iris emission glow when music is active
      if (isPlaying || openness > 0.4) {
        const aura = ctx.createRadialGradient(0, 0, irisR * 0.2, 0, 0, rx * 1.1);
        aura.addColorStop(0, `rgba(${palette.glowRgb}, ${(0.18 + bass * 0.28) * openness})`);
        aura.addColorStop(1, `rgba(${palette.glowRgb}, 0)`);
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.1, maxRy * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(120, Math.round(rect.width * dpr));
      const targetH = Math.max(40, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const { freq } = getAnalyserSnapshot();
      let bassSum = 0;
      const bassBins = Math.max(1, Math.floor(freq.length * 0.14));
      for (let i = 0; i < bassBins; i++) {
        bassSum += freq[i] / 255;
      }
      const bass = Math.min(1.4, (bassSum / bassBins) * intensity);

      let openness = 1;
      let gazeX = 0;
      let gazeY = 0;

      if (!prefersReducedMotion) {
        const elapsed = (now - cycleStart) % CYCLE_MS;
        if (elapsed < 420) {
          // Smoothly open eyes
          openness = smoothstep(elapsed / 420);
        } else if (elapsed < 2850) {
          // Eyes open — add quick natural micro-blink mid-way when playing
          if (isPlaying && elapsed > 1650 && elapsed < 1850) {
            const bt = (elapsed - 1650) / 200;
            openness = 1 - Math.sin(bt * Math.PI) * 0.92;
          } else {
            openness = 1;
          }
        } else if (elapsed < 3280) {
          // Smoothly close eyes
          openness = 1 - smoothstep((elapsed - 2850) / 430);
        } else {
          // Eyes resting closed
          openness = 0;
        }

        const tSec = now * 0.001;
        gazeX = Math.sin(tSec * 0.85) * 0.45;
        gazeY = Math.cos(tSec * 0.6) * 0.25;
      }

      const palette = EYE_COLORS[cyberPreset];
      // Canvas covers x: 20%..80% (width 60%) and y: 59%..73% (height 14%) of head
      const leftEyeX = w * 0.246;
      const rightEyeX = w * 0.754;
      const eyeY = h * 0.455;
      const eyeRx = w * 0.118;
      const eyeMaxRy = h * 0.155;

      drawEye(
        leftEyeX,
        eyeY,
        eyeRx,
        eyeMaxRy,
        0.045,
        openness,
        gazeX,
        gazeY,
        bass,
        dpr,
        palette
      );
      drawEye(
        rightEyeX,
        eyeY,
        eyeRx,
        eyeMaxRy,
        -0.045,
        openness,
        gazeX,
        gazeY,
        bass,
        dpr,
        palette
      );

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, cyberPreset, intensity, getAnalyserSnapshot]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
