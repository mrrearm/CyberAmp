import { useEffect, useRef } from 'react';
import { CyberPreset, MindZoneConfig } from '../types/player';

interface CyberMindCanvasProps {
  mindZone: MindZoneConfig;
  isPlaying: boolean;
  getAnalyserSnapshot: () => { freq: Uint8Array; time: Uint8Array };
  overlayMode?: boolean;
  hudVisorMode?: boolean;
  trackLabel?: string;
  timeLabel?: string;
  volume?: number;
  className?: string;
}

interface NeuralNode {
  x: number; // -1..1 normalized
  y: number;
  baseSize: number;
  phase: number;
  lobe: 'frontal' | 'parietal' | 'temporal' | 'core';
}

interface SynapticPulse {
  fromIdx: number;
  toIdx: number;
  progress: number;
  speed: number;
  colorIdx: 0 | 1;
}

interface Shockwave {
  radius: number;
  alpha: number;
  colorIdx: 0 | 1;
}

interface GlitchSlice {
  y: number;
  h: number;
  offsetX: number;
  alpha: number;
  color: string;
}

const PRESET_PALETTES: Record<
  CyberPreset,
  {
    primary: string;
    secondary: string;
    core: string;
    glowRgb: string;
    secRgb: string;
    bgInner: string;
  }
> = {
  neural: {
    primary: '#00F0FF',
    secondary: '#FF007A',
    core: '#E0F7FF',
    glowRgb: '0, 240, 255',
    secRgb: '255, 0, 122',
    bgInner: 'rgba(4, 15, 28, 0.96)',
  },
  matrix: {
    primary: '#10B981',
    secondary: '#38BDF8',
    core: '#D1FAE5',
    glowRgb: '16, 185, 129',
    secRgb: '56, 189, 248',
    bgInner: 'rgba(3, 18, 12, 0.96)',
  },
  solar: {
    primary: '#F59E0B',
    secondary: '#F43F5E',
    core: '#FEF3C7',
    glowRgb: '245, 158, 11',
    secRgb: '244, 63, 94',
    bgInner: 'rgba(22, 10, 8, 0.96)',
  },
};

function buildBrainNodes(hudVisorMode: boolean): { nodes: NeuralNode[]; edges: [number, number][] } {
  const nodes: NeuralNode[] = [];
  if (hudVisorMode) {
    // Hub at central Alien mind + bilateral cybernetic HUD nodes linking globe <-> core <-> radar
    const hudPts: [number, number, NeuralNode['lobe']][] = [
      [0, -0.25, 'core'],
      [-0.14, -0.35, 'core'],
      [0.14, -0.35, 'core'],
      [-0.22, -0.1, 'core'],
      [0.22, -0.1, 'core'],
      [0, 0.25, 'core'],
      [-0.36, -0.46, 'frontal'],
      [-0.48, -0.2, 'frontal'],
      [-0.66, -0.36, 'parietal'],
      [-0.74, -0.12, 'parietal'],
      [-0.58, 0.14, 'temporal'],
      [-0.38, 0.36, 'temporal'],
      [-0.18, 0.56, 'temporal'],
      [0.36, -0.46, 'frontal'],
      [0.48, -0.2, 'frontal'],
      [0.66, -0.36, 'parietal'],
      [0.74, -0.12, 'parietal'],
      [0.58, 0.14, 'temporal'],
      [0.38, 0.36, 'temporal'],
      [0.18, 0.56, 'temporal'],
      [0, -0.62, 'frontal'],
      [-0.84, -0.48, 'parietal'],
      [0.84, -0.48, 'parietal'],
      [-0.82, 0.32, 'temporal'],
      [0.82, 0.32, 'temporal'],
    ];
    hudPts.forEach(([x, y, lobe], i) => {
      nodes.push({
        x,
        y,
        baseSize: lobe === 'core' ? 2.4 : 1.7,
        phase: i * 0.61,
        lobe,
      });
    });
  } else {
    const goldenAngle = 2.3999632;
    const count = 56;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const r = Math.sqrt(t) * 0.84;
      const theta = i * goldenAngle;
      const x = Math.cos(theta) * r;
      let y = Math.sin(theta) * r * 0.92;
      if (y > 0.25 && Math.abs(x) < 0.25) y -= 0.14;
      const lobe: NeuralNode['lobe'] =
        r < 0.3 ? 'core' : x > 0.22 ? 'frontal' : y < -0.15 ? 'parietal' : 'temporal';
      nodes.push({
        x,
        y,
        baseSize: lobe === 'core' ? 2.8 : 1.7 + (i % 3) * 0.45,
        phase: i * 0.47,
        lobe,
      });
    }
  }

  const edges: [number, number][] = [];
  const maxDist = hudVisorMode ? 0.44 : 0.36;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
      if (dist < maxDist) {
        edges.push([i, j]);
      }
    }
  }
  return { nodes, edges };
}

export function CyberMindCanvas({
  mindZone,
  isPlaying,
  getAnalyserSnapshot,
  overlayMode = false,
  hudVisorMode = false,
  trackLabel = '',
  timeLabel = '',
  volume = 0.78,
  className = '',
}: CyberMindCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef({ trackLabel, timeLabel, volume });
  telemetryRef.current = { trackLabel, timeLabel, volume };
  const graphRef = useRef(buildBrainNodes(hudVisorMode));
  const pulsesRef = useRef<SynapticPulse[]>([]);
  const wavesRef = useRef<Shockwave[]>([]);
  const glitchesRef = useRef<GlitchSlice[]>([]);
  const prevBassRef = useRef(0);

  useEffect(() => {
    graphRef.current = buildBrainNodes(hudVisorMode);
    pulsesRef.current = [];
  }, [hudVisorMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(120, Math.round(rect.width * dpr));
      const targetH = Math.max(90, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const rx = w * 0.48;
      const ry = h * 0.47;

      const { freq, time } = getAnalyserSnapshot();
      let bassSum = 0;
      let midSum = 0;
      let trebleSum = 0;
      const len = freq.length || 1;
      for (let i = 0; i < len; i++) {
        const val = freq[i] / 255;
        if (i < len * 0.14) bassSum += val;
        else if (i < len * 0.5) midSum += val;
        else trebleSum += val;
      }
      const intensity = mindZone.intensity;
      const bass = Math.min(1.5, (bassSum / Math.max(1, len * 0.14)) * intensity);
      const mid = Math.min(1.5, (midSum / Math.max(1, len * 0.36)) * intensity);
      const treble = Math.min(1.5, (trebleSum / Math.max(1, len * 0.5)) * intensity);
      const energy = (bass * 0.45 + mid * 0.35 + treble * 0.2) * (isPlaying ? 1 : 0.28);

      const palette = PRESET_PALETTES[mindZone.cyberPreset];
      const tSec = now * 0.001;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.beginPath();
      if (hudVisorMode) {
        const pad = 2 * dpr;
        ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, [w * 0.07, w * 0.07, w * 0.1, w * 0.1]);
      } else {
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      }
      ctx.clip();

      if (!overlayMode && !hudVisorMode) {
        const bgGrad = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, Math.max(rx, ry));
        bgGrad.addColorStop(0, `rgba(${palette.glowRgb}, ${0.24 + bass * 0.28})`);
        bgGrad.addColorStop(0.52, palette.bgInner);
        bgGrad.addColorStop(1, 'rgba(2, 4, 9, 0.99)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = `rgba(${palette.glowRgb}, ${0.09 + mid * 0.08})`;
        ctx.lineWidth = Math.max(1, dpr * 0.65);
        const gridStep = Math.max(14, w * 0.065);
        const scrollY = prefersReducedMotion ? 0 : (tSec * 14) % gridStep;
        ctx.beginPath();
        for (let gx = 0; gx < w; gx += gridStep) {
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
        }
        for (let gy = scrollY; gy < h; gy += gridStep) {
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
        }
        ctx.stroke();
      }

      // Detect bass beat peak -> spawn shockwave
      const bassDelta = bass - prevBassRef.current;
      prevBassRef.current = bass * 0.7 + prevBassRef.current * 0.3;

      if (!prefersReducedMotion && isPlaying && bassDelta > 0.1 && bass > 0.34) {
        wavesRef.current.push({
          radius: 0.1,
          alpha: 0.85,
          colorIdx: Math.random() > 0.35 ? 0 : 1,
        });
        if (wavesRef.current.length > 6) wavesRef.current.shift();
      }

      // Spawn synaptic data pulses along neural graph
      const { nodes, edges } = graphRef.current;
      const spawnChance = isPlaying ? 0.32 + mid * 0.65 : 0.08;
      if (!prefersReducedMotion && Math.random() < spawnChance && pulsesRef.current.length < 34) {
        const edge = edges[Math.floor(Math.random() * edges.length)];
        if (edge) {
          const reverse = Math.random() > 0.5;
          pulsesRef.current.push({
            fromIdx: reverse ? edge[1] : edge[0],
            toIdx: reverse ? edge[0] : edge[1],
            progress: 0,
            speed: 1.5 + mid * 2.5 + Math.random() * 1.1,
            colorIdx: Math.random() > 0.35 ? 0 : 1,
          });
        }
      }

      // Spawn cyberpunk glitch slices on treble spikes
      if (!prefersReducedMotion && isPlaying && treble > 0.3 && Math.random() < treble * 0.5) {
        glitchesRef.current.push({
          y: Math.random() * h,
          h: Math.max(2, (2 + Math.random() * 6) * dpr),
          offsetX: (Math.random() - 0.5) * 24 * treble * dpr,
          alpha: 0.32 + treble * 0.4,
          color: Math.random() > 0.5 ? palette.primary : palette.secondary,
        });
        if (glitchesRef.current.length > 8) glitchesRef.current.shift();
      }

      // HUD VISOR SPECIALIZED CYBERPUNK OVERLAYS (for Alienware HUD)
      if (hudVisorMode) {
        // 1. Left Holographic Globe orbital rings & rotating meridian (center ~17.5%, 31%)
        const gx = w * 0.175;
        const gy = h * 0.31;
        const gr = Math.min(w, h) * 0.17;
        ctx.save();
        ctx.strokeStyle = `rgba(${palette.glowRgb}, ${0.38 + energy * 0.5})`;
        ctx.lineWidth = 1.4 * dpr;
        const globePhase = prefersReducedMotion ? 0 : tSec * (0.9 + mid * 1.5);
        ctx.beginPath();
        ctx.ellipse(
          gx,
          gy,
          Math.max(2, Math.abs(Math.cos(globePhase)) * gr),
          gr,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        ctx.strokeStyle = `rgba(${palette.secRgb}, ${0.35 + bass * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, gr * 1.15, gr * 0.34, -0.35 + Math.sin(tSec) * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 2. Right Cyber Radar Sweep (center ~82%, 33%)
        const radX = w * 0.822;
        const radY = h * 0.33;
        const radR = Math.min(w, h) * 0.2;
        const sweepAngle = prefersReducedMotion ? 0.5 : tSec * (1.8 + energy * 2.2);
        ctx.save();
        ctx.translate(radX, radY);
        ctx.rotate(sweepAngle);
        const sweepGrad = ctx.createLinearGradient(0, 0, radR, 0);
        sweepGrad.addColorStop(0, `rgba(${palette.glowRgb}, ${0.55 + energy * 0.35})`);
        sweepGrad.addColorStop(1, `rgba(${palette.secRgb}, 0.05)`);
        ctx.fillStyle = sweepGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radR, -0.45, 0.12);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = palette.core;
        ctx.lineWidth = 1.6 * dpr;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(radR, 0);
        ctx.stroke();
        ctx.restore();

        // 3. Central Hologram Core Glow & Emitter Projection Rings (cx ~50%, cy ~35% & pad ~78%)
        const coreX = w * 0.5;
        const coreY = h * 0.35;
        const coreGlow = ctx.createRadialGradient(coreX, coreY, 2, coreX, coreY, w * 0.19);
        coreGlow.addColorStop(0, `rgba(${palette.glowRgb}, ${0.26 + bass * 0.42})`);
        coreGlow.addColorStop(0.5, `rgba(${palette.secRgb}, ${0.12 + mid * 0.2})`);
        coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(coreX - w * 0.22, coreY - h * 0.25, w * 0.44, h * 0.5);

        // Rising holographic projector rings at emitter base (50%, 78%)
        const padX = w * 0.5;
        const padY = h * 0.78;
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const cycle = prefersReducedMotion ? rIdx * 0.33 : ((tSec * 0.75 + rIdx * 0.33) % 1);
          const ringY = padY - cycle * h * 0.48;
          const ringW = w * (0.15 - cycle * 0.06 + bass * 0.03);
          const ringH = ringW * 0.22;
          ctx.strokeStyle =
            rIdx % 2 === 0
              ? `rgba(${palette.glowRgb}, ${(1 - cycle) * (0.45 + energy * 0.45)})`
              : `rgba(${palette.secRgb}, ${(1 - cycle) * (0.4 + energy * 0.4)})`;
          ctx.lineWidth = 1.4 * dpr;
          ctx.beginPath();
          ctx.ellipse(padX, ringY, Math.max(4, ringW), Math.max(2, ringH), 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 4. Bottom-Right Live Spectrum Bars (x: 61%..91%, y: 63%..80%)
        const eqLeft = w * 0.615;
        const eqBottom = h * 0.805;
        const eqWidth = w * 0.295;
        const eqMaxH = h * 0.19;
        const bars = 12;
        const gap = 2.5 * dpr;
        const barW = (eqWidth - gap * (bars - 1)) / bars;
        for (let b = 0; b < bars; b++) {
          const bin = Math.floor((b / bars) * Math.min(44, freq.length));
          const val = isPlaying ? (freq[bin] || 0) / 255 : 0.12 + 0.08 * Math.sin(tSec * 2 + b);
          const bh = Math.max(3 * dpr, val * eqMaxH * intensity);
          const bx = eqLeft + b * (barW + gap);
          const by = eqBottom - bh;
          ctx.fillStyle = b > 7 ? palette.secondary : palette.primary;
          ctx.globalAlpha = 0.72 + val * 0.28;
          ctx.fillRect(bx, by, barW, bh);
        }
        ctx.globalAlpha = 1;

        // 5. Left Vertical HUD Audio Level Bars (x: 8.5%..12%, y: 58%..84%)
        const vuX = w * 0.085;
        const vuW = w * 0.032;
        const vuSegs = 7;
        const vuBottom = h * 0.84;
        const vuStep = (h * 0.26) / vuSegs;
        const vuLevel = Math.round((isPlaying ? energy : 0.2) * vuSegs);
        for (let s = 0; s < vuSegs; s++) {
          const active = s < vuLevel;
          ctx.fillStyle = active ? (s > 4 ? palette.secondary : palette.primary) : `rgba(${palette.glowRgb}, 0.15)`;
          ctx.fillRect(vuX, vuBottom - (s + 1) * vuStep, vuW, vuStep * 0.65);
        }
      }

      // Draw expanding cortical shockwaves
      if (!overlayMode) {
        for (let i = wavesRef.current.length - 1; i >= 0; i--) {
          const wave = wavesRef.current[i];
          wave.radius += dt * (1.25 + bass * 0.9);
          wave.alpha -= dt * 1.4;
          if (wave.alpha <= 0 || wave.radius > 1.25) {
            wavesRef.current.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * wave.radius, ry * wave.radius, 0, 0, Math.PI * 2);
          ctx.strokeStyle =
            wave.colorIdx === 0
              ? `rgba(${palette.glowRgb}, ${wave.alpha * 0.55})`
              : `rgba(${palette.secRgb}, ${wave.alpha * 0.45})`;
          ctx.lineWidth = Math.max(1.2, (2.2 - wave.radius) * dpr);
          ctx.stroke();
        }
      }

      // Compute animated neural node positions
      const wobbleAmp = prefersReducedMotion ? 0 : 0.018 + bass * 0.025;
      const computedNodes = nodes.map((node) => {
        const dx = Math.sin(tSec * 2.1 + node.phase) * wobbleAmp;
        const dy = Math.cos(tSec * 1.7 + node.phase * 1.3) * wobbleAmp;
        const beatExpand = hudVisorMode ? 1 + bass * 0.03 : 1 + bass * 0.08;
        return {
          px: cx + (node.x * beatExpand + dx) * rx,
          py: cy + (node.y * beatExpand + dy) * ry,
          node,
        };
      });

      // Draw neural axon edges
      ctx.lineWidth = Math.max(0.8, (hudVisorMode ? 0.95 : 1.05) * dpr);
      for (let i = 0; i < edges.length; i++) {
        const [aIdx, bIdx] = edges[i];
        const a = computedNodes[aIdx];
        const b = computedNodes[bIdx];
        const baseAlpha = hudVisorMode ? 0.14 : 0.18;
        const pulseGlow = baseAlpha + energy * 0.34 + Math.sin(tSec * 2.5 + i) * 0.05;
        ctx.strokeStyle =
          i % 4 === 0
            ? `rgba(${palette.secRgb}, ${Math.min(0.85, pulseGlow * 0.85)})`
            : `rgba(${palette.glowRgb}, ${Math.min(0.9, pulseGlow)})`;
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
      }

      // Draw synaptic firing light packets
      for (let i = pulsesRef.current.length - 1; i >= 0; i--) {
        const p = pulsesRef.current[i];
        p.progress += dt * p.speed;
        if (p.progress >= 1) {
          pulsesRef.current.splice(i, 1);
          continue;
        }
        const a = computedNodes[p.fromIdx];
        const b = computedNodes[p.toIdx];
        const px = a.px + (b.px - a.px) * p.progress;
        const py = a.py + (b.py - a.py) * p.progress;
        const tailP = Math.max(0, p.progress - 0.22);
        const tx = a.px + (b.px - a.px) * tailP;
        const ty = a.py + (b.py - a.py) * tailP;

        const col = p.colorIdx === 0 ? palette.primary : palette.secondary;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.1 * dpr;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = palette.core;
        ctx.beginPath();
        ctx.arc(px, py, 2.0 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw synaptic nodes
      for (let i = 0; i < computedNodes.length; i++) {
        const { px, py, node } = computedNodes[i];
        const freqSample = (freq[(i * 2) % Math.max(1, freq.length)] || 0) / 255;
        const nodeR = (node.baseSize + freqSample * 1.9 * intensity) * dpr;
        const isHot = freqSample > 0.55 || node.lobe === 'core';

        if (isHot) {
          ctx.fillStyle =
            node.lobe === 'core'
              ? `rgba(${palette.glowRgb}, 0.3)`
              : `rgba(${palette.secRgb}, 0.25)`;
          ctx.beginPath();
          ctx.arc(px, py, nodeR * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = node.lobe === 'core' ? palette.core : isHot ? palette.secondary : palette.primary;
        ctx.beginPath();
        ctx.arc(px, py, nodeR, 0, Math.PI * 2);
        ctx.fill();
      }

      // High-voltage cyberpunk electric arcs when bass/treble hits hard
      if (!prefersReducedMotion && isPlaying && (bass > 0.52 || treble > 0.42)) {
        const arcCount = bass > 0.7 ? 2 : 1;
        for (let a = 0; a < arcCount; a++) {
          const n1 = computedNodes[Math.floor(Math.random() * computedNodes.length)];
          const n2 = computedNodes[Math.floor(Math.random() * computedNodes.length)];
          ctx.beginPath();
          ctx.moveTo(n1.px, n1.py);
          const steps = 5;
          for (let s = 1; s < steps; s++) {
            const f = s / steps;
            const jx = n1.px + (n2.px - n1.px) * f + (Math.random() - 0.5) * 16 * dpr;
            const jy = n1.py + (n2.py - n1.py) * f + (Math.random() - 0.5) * 16 * dpr;
            ctx.lineTo(jx, jy);
          }
          ctx.lineTo(n2.px, n2.py);
          ctx.strokeStyle = a % 2 === 0 ? palette.core : palette.secondary;
          ctx.lineWidth = 1.3 * dpr;
          ctx.stroke();
        }
      }

      // Live audio neural waveform ribbon across visor
      if (!overlayMode) {
        ctx.beginPath();
        const waveW = hudVisorMode ? w * 0.42 : rx * 1.45;
        const startX = cx - waveW / 2;
        const waveY = hudVisorMode ? h * 0.78 : cy;
        const tLen = Math.min(64, time.length);
        for (let i = 0; i < tLen; i++) {
          const v = (time[i] - 128) / 128;
          const wx = startX + (i / Math.max(1, tLen - 1)) * waveW;
          const wy = waveY + v * ry * (hudVisorMode ? 0.16 : 0.28) * intensity;
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.strokeStyle = `rgba(${palette.secRgb}, ${0.42 + energy * 0.48})`;
        ctx.lineWidth = 1.4 * dpr;
        ctx.stroke();
      }

      // Cyberpunk Holographic Laser Scan Sweep + Scanlines + Glitch Slices
      if (!prefersReducedMotion) {
        const beamY = ((tSec * 0.28) % 1) * h;
        const beamGrad = ctx.createLinearGradient(0, beamY - 14 * dpr, 0, beamY + 14 * dpr);
        beamGrad.addColorStop(0, 'rgba(0,0,0,0)');
        beamGrad.addColorStop(0.5, `rgba(${palette.glowRgb}, ${0.14 + energy * 0.16})`);
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, beamY - 14 * dpr, w, 28 * dpr);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        const scanStep = Math.max(4, Math.round(4 * dpr));
        for (let sy = 0; sy < h; sy += scanStep) {
          ctx.fillRect(0, sy, w, Math.max(1, dpr));
        }

        for (let i = glitchesRef.current.length - 1; i >= 0; i--) {
          const g = glitchesRef.current[i];
          g.alpha -= dt * 3.8;
          if (g.alpha <= 0) {
            glitchesRef.current.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = g.alpha;
          ctx.fillStyle = g.color;
          ctx.fillRect(g.offsetX, g.y, w, g.h);
          ctx.restore();
        }
      }

      // Native Visor Player Readout (Track title + Timer + Volume)
      if (hudVisorMode && !overlayMode) {
        const { trackLabel: tLbl, timeLabel: tmLbl, volume: vol } = telemetryRef.current;
        const fontSize = Math.max(9, Math.round(h * 0.058));
        ctx.save();
        ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.textBaseline = 'middle';

        if (tLbl) {
          ctx.fillStyle = palette.core;
          ctx.globalAlpha = 0.85;
          const maxTextW = w * 0.44;
          let displayTxt = tLbl;
          if (ctx.measureText(displayTxt).width > maxTextW) {
            while (displayTxt.length > 3 && ctx.measureText(`${displayTxt}…`).width > maxTextW) {
              displayTxt = displayTxt.slice(0, -1);
            }
            displayTxt = `${displayTxt}…`;
          }
          ctx.fillText(displayTxt, w * 0.145, h * 0.92);
        }

        if (tmLbl) {
          ctx.fillStyle = palette.primary;
          ctx.globalAlpha = 0.92;
          ctx.textAlign = 'right';
          ctx.fillText(`${tmLbl}  VOL ${Math.round(vol * 100)}%`, w * 0.895, h * 0.92);
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [mindZone, isPlaying, getAnalyserSnapshot, overlayMode, hudVisorMode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
