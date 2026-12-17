import { useEffect, useRef, useState } from 'react';
import {
  FolderOpen,
  Minus,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { Track } from '../types/player';

interface WinampDeckProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  balance: number;
  shuffle: boolean;
  repeat: boolean;
  showEq: boolean;
  showPlaylist: boolean;
  getAnalyserSnapshot: () => { freq: Uint8Array; time: Uint8Array };
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (val: number) => void;
  onBalanceChange: (val: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleEq: () => void;
  onTogglePlaylist: () => void;
  onTriggerUploadAudio: () => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WinampDeck({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  balance,
  shuffle,
  repeat,
  showEq,
  showPlaylist,
  getAnalyserSnapshot,
  onPlay,
  onPause,
  onStop,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onBalanceChange,
  onToggleShuffle,
  onToggleRepeat,
  onToggleEq,
  onTogglePlaylist,
  onTriggerUploadAudio,
}: WinampDeckProps) {
  const [shaded, setShaded] = useState(false);
  const [showRemaining, setShowRemaining] = useState(false);
  const [visMode, setVisMode] = useState<'spectrum' | 'oscilloscope'>('spectrum');
  const visCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<number[]>(new Array(22).fill(0));

  useEffect(() => {
    const canvas = visCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const renderVis = () => {
      const w = canvas.width;
      const h = canvas.height;
      const { freq, time } = getAnalyserSnapshot();

      ctx.fillStyle = '#05080e';
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT grid line
      ctx.fillStyle = 'rgba(6, 182, 212, 0.08)';
      for (let y = 4; y < h; y += 6) {
        ctx.fillRect(0, y, w, 1);
      }

      if (visMode === 'spectrum') {
        const bars = 22;
        const gap = 2;
        const barW = (w - gap * (bars - 1)) / bars;

        for (let i = 0; i < bars; i++) {
          const binIdx = Math.floor((i / bars) * Math.min(52, freq.length));
          const val = (freq[binIdx] || 0) / 255;
          const barH = Math.max(1, Math.round(val * (h - 4)));

          if (barH > peaksRef.current[i]) {
            peaksRef.current[i] = barH;
          } else {
            peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 0.55);
          }

          const x = i * (barW + gap);
          const segments = Math.floor(barH / 3);
          for (let s = 0; s < segments; s++) {
            const sy = h - 2 - s * 3;
            const ratio = s / (h / 3);
            ctx.fillStyle =
              ratio > 0.78 ? '#f43f5e' : ratio > 0.45 ? '#22d3ee' : '#0891b2';
            ctx.fillRect(x, sy - 2, barW, 2);
          }

          // Peak cap
          const peakY = Math.max(1, h - 2 - peaksRef.current[i]);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(x, peakY, barW, 1.5);
        }
      } else {
        ctx.beginPath();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.5;
        const tLen = Math.min(96, time.length);
        for (let i = 0; i < tLen; i++) {
          const v = (time[i] - 128) / 128;
          const x = (i / Math.max(1, tLen - 1)) * w;
          const y = h / 2 + v * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      rafId = requestAnimationFrame(renderVis);
    };

    rafId = requestAnimationFrame(renderVis);
    return () => cancelAnimationFrame(rafId);
  }, [getAnalyserSnapshot, visMode, shaded]);

  const displayTime = showRemaining
    ? `-${formatTime(Math.max(0, duration - currentTime))}`
    : formatTime(currentTime);

  const trackLabel = currentTrack
    ? `${currentTrack.artist} — ${currentTrack.title}`
    : 'Nessuna traccia caricata';

  return (
    <section
      aria-label="Console Winamp"
      className="w-full rounded-lg bg-[#0d121b] border border-slate-700/80 shadow-2xl overflow-hidden"
    >
      {/* Windows Classic Amp Titlebar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#151c29] border-b border-slate-700/70">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-xs font-bold tracking-wider uppercase text-cyan-300 whitespace-nowrap">
            MindAmp
          </span>
          <span className="text-[11px] text-slate-400 truncate">
            {shaded ? `· ${trackLabel}` : '· Console Principale'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShaded((s) => !s)}
            aria-label={shaded ? 'Espandi console' : 'Comprimi console'}
            className="p-1 text-slate-400 hover:text-cyan-300 rounded transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!shaded && (
        <div className="p-3 space-y-3">
          {/* Winamp LCD Screen + Spectrum Analyzer */}
          <div className="grid grid-cols-[126px_1fr] gap-2.5 p-2.5 rounded bg-[#05080e] border border-slate-800">
            <div className="flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  {isPlaying ? 'Play' : 'Pausa'}
                </span>
                <span className="text-[10px] font-mono text-cyan-400">
                  {currentTrack?.sampleRateLabel || '48 kHz'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowRemaining((r) => !r)}
                title="Clicca per tempo rimanente"
                className="text-left font-mono text-2xl font-bold tracking-tight text-cyan-300 tabular-nums leading-none my-1 focus-visible:outline-2 focus-visible:outline-cyan-400 rounded"
              >
                {displayTime}
              </button>

              <canvas
                ref={visCanvasRef}
                width={118}
                height={28}
                onClick={() =>
                  setVisMode((m) => (m === 'spectrum' ? 'oscilloscope' : 'spectrum'))
                }
                title="Clicca per alternare Spettro / Oscilloscopio"
                className="w-full h-[28px] rounded-xs border border-slate-800/90 cursor-pointer"
              />
            </div>

            <div className="flex flex-col justify-between min-w-0">
              {/* Scrolling LCD Track Title */}
              <div className="overflow-hidden rounded-xs bg-[#080d16] border border-slate-800/80 px-2 py-1">
                <div className="animate-amp-marquee font-mono text-xs text-emerald-300">
                  <span className="pr-10">{trackLabel}</span>
                  <span className="pr-10">{trackLabel}</span>
                </div>
              </div>

              {/* Audio Technical Specs (Clean unboxed metadata) */}
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 px-0.5">
                <span>{currentTrack?.bitrateLabel || '320 kbps'}</span>
                <span>Stereo</span>
                <span className="tabular-nums">{formatTime(duration)}</span>
              </div>

              {/* Winamp EQ / PL Toggles */}
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={onToggleEq}
                  className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded-xs border transition-colors ${
                    showEq
                      ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  EQ
                </button>
                <button
                  type="button"
                  onClick={onTogglePlaylist}
                  className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded-xs border transition-colors ${
                    showPlaylist
                      ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  PL
                </button>
              </div>
            </div>
          </div>

          {/* Seek Scrubber */}
          <div className="px-0.5">
            <input
              type="range"
              aria-label="Posizione brano"
              min={0}
              max={Math.max(1, duration)}
              step={0.5}
              value={Math.min(currentTime, duration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="amp-slider w-full"
            />
          </div>

          {/* Volume & Balance Row */}
          <div className="grid grid-cols-2 gap-3 items-center">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="amp-slider w-full"
              />
              <span className="font-mono text-[11px] tabular-nums text-slate-400 w-8 text-right">
                {Math.round(volume * 100)}%
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-mono text-[10px] text-slate-400 shrink-0">BAL</span>
              <input
                type="range"
                aria-label="Bilanciamento stereo"
                min={-1}
                max={1}
                step={0.05}
                value={balance}
                onChange={(e) => onBalanceChange(Number(e.target.value))}
                className="amp-slider w-full"
              />
              <span className="font-mono text-[11px] tabular-nums text-slate-400 w-8 text-right">
                {balance === 0 ? 'C' : balance < 0 ? `L${Math.round(-balance * 10)}` : `R${Math.round(balance * 10)}`}
              </span>
            </label>
          </div>

          {/* Classic Winamp Hardware Transport Buttons */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Brano precedente"
                className="p-2 rounded bg-[#161e2c] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 transition-colors"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onPlay}
                aria-label="Play"
                className={`p-2 rounded border transition-colors ${
                  isPlaying
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-[#161e2c] border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onPause}
                aria-label="Pausa"
                className="p-2 rounded bg-[#161e2c] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 transition-colors"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop"
                className="p-2 rounded bg-[#161e2c] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 transition-colors"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Brano successivo"
                className="p-2 rounded bg-[#161e2c] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onTriggerUploadAudio}
                aria-label="Carica file audio dal PC"
                title="Carica file audio (.mp3, .wav, .ogg, .flac)"
                className="p-2 rounded bg-[#161e2c] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 transition-colors ml-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Riproduzione casuale"
                title="Shuffle"
                className={`flex items-center gap-1 px-2 py-1.5 rounded text-[11px] font-mono border transition-colors ${
                  shuffle
                    ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                    : 'bg-[#161e2c] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shuffle className="w-3 h-3" />
                <span>SHF</span>
              </button>
              <button
                type="button"
                onClick={onToggleRepeat}
                aria-label="Ripeti brano o scaletta"
                title="Repeat"
                className={`flex items-center gap-1 px-2 py-1.5 rounded text-[11px] font-mono border transition-colors ${
                  repeat
                    ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                    : 'bg-[#161e2c] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>REP</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
