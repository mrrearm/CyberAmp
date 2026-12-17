import React, { useEffect, useRef, useState } from 'react';
import { Move } from 'lucide-react';
import { MindZoneConfig, SkinConfig } from '../types/player';
import { CyberEyesCanvas } from './CyberEyesCanvas';
import { CyberMindCanvas } from './CyberMindCanvas';

interface ShapedSkinPlayerProps {
  skinConfig: SkinConfig;
  processedDataUrl: string | null;
  aspectRatio: number;
  isProcessing: boolean;
  isPlaying: boolean;
  isCalibrating: boolean;
  currentTrackTitle: string;
  timeLabel: string;
  volume: number;
  getAnalyserSnapshot: () => { freq: Uint8Array; time: Uint8Array };
  onUpdateMindZone: (patch: Partial<MindZoneConfig>) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeDelta: (delta: number) => void;
  onOpenOptions: () => void;
}

const SPEAKER_CENTERS: { x: number; y: number; r: number }[] = [
  { x: 0.088, y: 0.342, r: 0.048 },
  { x: 0.088, y: 0.448, r: 0.048 },
  { x: 0.104, y: 0.556, r: 0.044 },
  { x: 0.912, y: 0.342, r: 0.048 },
  { x: 0.912, y: 0.448, r: 0.048 },
  { x: 0.896, y: 0.556, r: 0.044 },
];

export function ShapedSkinPlayer({
  skinConfig,
  processedDataUrl,
  aspectRatio,
  isProcessing,
  isPlaying,
  isCalibrating,
  currentTrackTitle,
  timeLabel,
  volume,
  getAnalyserSnapshot,
  onUpdateMindZone,
  onTogglePlay,
  onPrev,
  onNext,
  onVolumeDelta,
  onOpenOptions,
}: ShapedSkinPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    mode: 'window' | 'mind-move' | 'mind-resize';
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    origMind: MindZoneConfig;
  } | null>(null);

  const { mindZone, isDefaultSkin } = skinConfig;

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || !drag.active) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (drag.mode === 'window') {
        if (window.mindampElectron?.isDesktop) {
          const stepX = e.clientX - drag.startX;
          const stepY = e.clientY - drag.startY;
          drag.startX = e.clientX;
          drag.startY = e.clientY;
          if (stepX !== 0 || stepY !== 0) {
            window.mindampElectron.moveWindowBy(stepX, stepY);
          }
        } else {
          setOffset({
            x: drag.origOffsetX + dx,
            y: drag.origOffsetY + dy,
          });
        }
      } else if (drag.mode === 'mind-move' && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const nx = Math.max(0.08, Math.min(0.92, drag.origMind.cx + dx / rect.width));
        const ny = Math.max(0.08, Math.min(0.92, drag.origMind.cy + dy / rect.height));
        onUpdateMindZone({ cx: Number(nx.toFixed(3)), cy: Number(ny.toFixed(3)) });
      } else if (drag.mode === 'mind-resize' && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const nrx = Math.max(0.05, Math.min(0.46, drag.origMind.rx + dx / rect.width));
        const nry = Math.max(0.05, Math.min(0.46, drag.origMind.ry + dy / rect.height));
        onUpdateMindZone({ rx: Number(nrx.toFixed(3)), ry: Number(nry.toFixed(3)) });
      }
    };

    const handlePointerUp = () => {
      if (dragRef.current) {
        dragRef.current.active = false;
        dragRef.current = null;
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onUpdateMindZone]);

  // Speaker cone bass pulses & antenna beacons for the Alienware HUD skin
  useEffect(() => {
    if (!isDefaultSkin) return;
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const renderFx = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(120, Math.round(rect.width * dpr));
      const targetH = Math.max(120, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const { freq } = getAnalyserSnapshot();

      let bassSum = 0;
      let trebleSum = 0;
      const len = freq.length || 1;
      for (let i = 0; i < len; i++) {
        if (i < len * 0.14) bassSum += freq[i] / 255;
        else if (i > len * 0.55) trebleSum += freq[i] / 255;
      }
      const bass = (bassSum / Math.max(1, len * 0.14)) * mindZone.intensity;
      const treble = (trebleSum / Math.max(1, len * 0.45)) * mindZone.intensity;
      const tSec = now * 0.001;

      ctx.clearRect(0, 0, w, h);

      if (!prefersReducedMotion) {
        SPEAKER_CENTERS.forEach((sp, idx) => {
          const sx = sp.x * w;
          const sy = sp.y * h;
          const baseR = sp.r * w;
          const bandAmp = isPlaying
            ? (freq[(idx * 3) % Math.max(1, len)] || 0) / 255
            : 0.12 + 0.06 * Math.sin(tSec * 2 + idx);
          const pulseR = baseR * (0.72 + bass * 0.42 + bandAmp * 0.18);

          const rgb =
            mindZone.cyberPreset === 'matrix'
              ? idx % 2 === 0
                ? '16, 185, 129'
                : '56, 189, 248'
              : mindZone.cyberPreset === 'solar'
              ? idx % 2 === 0
                ? '245, 158, 11'
                : '244, 63, 94'
              : idx % 2 === 0
              ? '0, 240, 255'
              : '255, 0, 122';

          const g = ctx.createRadialGradient(sx, sy, pulseR * 0.35, sx, sy, pulseR * 1.25);
          g.addColorStop(0, `rgba(${rgb}, 0)`);
          g.addColorStop(0.65, `rgba(${rgb}, ${isPlaying ? 0.25 + bass * 0.48 : 0.14})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);

          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sx, sy, pulseR * 1.25, 0, Math.PI * 2);
          ctx.fill();

          if (isPlaying && bass > 0.38) {
            ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.85, bass * 0.75)})`;
            ctx.lineWidth = 1.6 * dpr;
            ctx.beginPath();
            ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
            ctx.stroke();
          }
        });

        const tips = [
          { x: 0.132 * w, y: 0.015 * h, rgb: '0, 240, 255', phase: 0 },
          { x: 0.892 * w, y: 0.015 * h, rgb: '255, 0, 122', phase: Math.PI },
        ];
        tips.forEach((tip) => {
          const pulse = isPlaying
            ? 0.35 + treble * 0.8 + 0.25 * Math.sin(tSec * 8 + tip.phase)
            : 0.25 + 0.15 * Math.sin(tSec * 2.2 + tip.phase);
          const rad = (10 + pulse * 14) * dpr;
          const tg = ctx.createRadialGradient(tip.x, tip.y, 1, tip.x, tip.y, rad);
          tg.addColorStop(0, `rgba(${tip.rgb}, ${Math.min(0.95, pulse)})`);
          tg.addColorStop(1, `rgba(${tip.rgb}, 0)`);
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, rad, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      rafId = requestAnimationFrame(renderFx);
    };

    rafId = requestAnimationFrame(renderFx);
    return () => cancelAnimationFrame(rafId);
  }, [isDefaultSkin, isPlaying, getAnalyserSnapshot, mindZone.intensity, mindZone.cyberPreset]);

  const startDrag = (
    e: React.PointerEvent,
    mode: 'window' | 'mind-move' | 'mind-resize'
  ) => {
    e.stopPropagation();
    dragRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offset.x,
      origOffsetY: offset.y,
      origMind: { ...mindZone },
    };
  };

  const auraFilter =
    mindZone.cyberPreset === 'matrix'
      ? 'drop-shadow(0 24px 42px rgba(0, 0, 0, 0.94)) drop-shadow(0 0 22px rgba(16, 185, 129, 0.26))'
      : mindZone.cyberPreset === 'solar'
      ? 'drop-shadow(0 24px 42px rgba(0, 0, 0, 0.94)) drop-shadow(0 0 22px rgba(245, 158, 11, 0.26))'
      : 'drop-shadow(0 24px 42px rgba(0, 0, 0, 0.94)) drop-shadow(0 0 24px rgba(0, 240, 255, 0.25))';

  const mindStyle: React.CSSProperties = {
    left: `${(mindZone.cx - mindZone.rx) * 100}%`,
    top: `${(mindZone.cy - mindZone.ry) * 100}%`,
    width: `${mindZone.rx * 2 * 100}%`,
    height: `${mindZone.ry * 2 * 100}%`,
    transform: `rotate(${mindZone.rotation}deg)`,
  };

  const activeImageSrc = processedDataUrl || skinConfig.imageUrl;

  return (
    <div
      className="relative flex flex-col items-center select-none"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
    >
      {/* Pure Background-Free Shaped Head Player */}
      <div
        ref={containerRef}
        onMouseEnter={() => window.mindampElectron?.setIgnoreMouseEvents(false)}
        onMouseLeave={() => {
          if (!dragRef.current?.active) {
            window.mindampElectron?.setIgnoreMouseEvents(true);
          }
        }}
        onPointerDown={(e) => {
          if (!isCalibrating) startDrag(e, 'window');
        }}
        onWheel={(e) => {
          onVolumeDelta(e.deltaY < 0 ? 0.05 : -0.05);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenOptions();
        }}
        title={
          isCalibrating
            ? 'Trascina il mirino per calibrare la mente'
            : 'Clicca ⏮ ▶ ⏭ sul visore · Trascina per spostare · Rotella per volume · Tasto destro per opzioni'
        }
        className={`relative w-[min(90vw,74vh,560px)] ${
          isCalibrating ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
        style={{
          aspectRatio: `${aspectRatio}`,
          filter: auraFilter,
        }}
      >
        {/* Layer 1: Inner Cyberpunk Mind (for cavity cutout / custom skins) */}
        {(mindZone.layerMode === 'cavity-cutout' || mindZone.layerMode === 'dual-depth') && (
          <div className="absolute overflow-hidden pointer-events-none" style={mindStyle}>
            <CyberMindCanvas
              mindZone={mindZone}
              isPlaying={isPlaying}
              getAnalyserSnapshot={getAnalyserSnapshot}
              overlayMode={false}
              hudVisorMode={isDefaultSkin}
              trackLabel={currentTrackTitle}
              timeLabel={timeLabel}
              volume={volume}
              className="w-full h-full"
            />
          </div>
        )}

        {/* Layer 2: Background-Removed Skin Silhouette */}
        <img
          src={activeImageSrc}
          alt={skinConfig.imageName}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`relative z-10 w-full h-full object-contain pointer-events-none transition-opacity duration-200 ${
            isProcessing ? 'opacity-70' : 'opacity-100'
          }`}
        />

        {/* Layer 3: Animated Inner Mind HUD / Holographic Cyberpunk Effects */}
        {(mindZone.layerMode === 'hologram-overlay' || mindZone.layerMode === 'dual-depth') && (
          <div
            className="absolute z-20 overflow-hidden pointer-events-none mix-blend-screen"
            style={{
              ...mindStyle,
              opacity: mindZone.layerMode === 'hologram-overlay' ? 0.95 : 0.45,
            }}
          >
            <CyberMindCanvas
              mindZone={mindZone}
              isPlaying={isPlaying}
              getAnalyserSnapshot={getAnalyserSnapshot}
              overlayMode={mindZone.layerMode === 'dual-depth'}
              hudVisorMode={isDefaultSkin}
              trackLabel={currentTrackTitle}
              timeLabel={timeLabel}
              volume={volume}
              className="w-full h-full"
            />
          </div>
        )}

        {/* Layer 4: Speaker Bass Pulses & Antenna Tip Beacons */}
        {isDefaultSkin && (
          <canvas
            ref={fxCanvasRef}
            aria-hidden="true"
            className="absolute inset-0 z-20 w-full h-full pointer-events-none mix-blend-screen"
          />
        )}

        {/* Layer 4b: Animated Opening & Closing Cybernetic Eyes */}
        {isDefaultSkin && (
          <div
            style={{ left: '20%', top: '59%', width: '60%', height: '14%' }}
            className="absolute z-20 pointer-events-none"
          >
            <CyberEyesCanvas
              isPlaying={isPlaying}
              cyberPreset={mindZone.cyberPreset}
              intensity={mindZone.intensity}
              getAnalyserSnapshot={getAnalyserSnapshot}
              className="w-full h-full"
            />
          </div>
        )}

        {/* Layer 5: Interactive Visor Controls directly on Prev / Play-Pause / Next */}
        {isDefaultSkin && !isCalibrating && (
          <div className="absolute inset-0 z-30 pointer-events-none">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onPrev}
              aria-label="Traccia precedente"
              title="Traccia precedente"
              style={{ left: '34.5%', top: '49.2%', width: '8%', height: '5%' }}
              className="pointer-events-auto absolute rounded-md hover:bg-cyan-400/20 hover:shadow-[0_0_16px_rgba(0,240,255,0.65)] active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer"
            />
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
              title={isPlaying ? 'Pausa' : 'Riproduci'}
              style={{ left: '46%', top: '49.2%', width: '8%', height: '5%' }}
              className={`pointer-events-auto absolute rounded-md transition-all focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer ${
                isPlaying
                  ? 'bg-cyan-400/18 shadow-[0_0_20px_rgba(0,240,255,0.75)]'
                  : 'hover:bg-cyan-400/20 hover:shadow-[0_0_16px_rgba(0,240,255,0.65)]'
              } active:scale-95`}
            />
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onNext}
              aria-label="Traccia successiva"
              title="Traccia successiva"
              style={{ left: '57.5%', top: '49.2%', width: '8%', height: '5%' }}
              className="pointer-events-auto absolute rounded-md hover:bg-cyan-400/20 hover:shadow-[0_0_16px_rgba(0,240,255,0.65)] active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-cyan-400 cursor-pointer"
            />
          </div>
        )}

        {/* Calibration Reticle Overlay */}
        {isCalibrating && (
          <div
            onPointerDown={(e) => startDrag(e, 'mind-move')}
            style={mindStyle}
            className="absolute z-40 border-2 border-dashed border-cyan-400 rounded-xl bg-cyan-500/10 cursor-move flex items-center justify-center"
          >
            <div className="flex items-center gap-1 bg-slate-950/85 border border-cyan-400/60 px-2 py-0.5 rounded text-[11px] font-mono text-cyan-200 pointer-events-none">
              <Move className="w-3 h-3" />
              <span>Zona Mente</span>
            </div>

            <button
              type="button"
              aria-label="Ridimensiona zona mente"
              onPointerDown={(e) => startDrag(e, 'mind-resize')}
              className="absolute -bottom-2 -right-2 w-5 h-5 rounded-full bg-cyan-400 border-2 border-slate-950 cursor-nwse-resize shadow-md"
            />
          </div>
        )}
      </div>
    </div>
  );
}
