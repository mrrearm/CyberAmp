import { EqualizerBand } from '../types/player';
import { EQ_PRESETS } from '../audio/audioEngine';

interface EqualizerModuleProps {
  eqEnabled: boolean;
  preamp: number;
  bands: EqualizerBand[];
  onToggleEq: () => void;
  onPreampChange: (db: number) => void;
  onBandChange: (index: number, db: number) => void;
  onApplyPreset: (presetKey: string) => void;
}

export function EqualizerModule({
  eqEnabled,
  preamp,
  bands,
  onToggleEq,
  onPreampChange,
  onBandChange,
  onApplyPreset,
}: EqualizerModuleProps) {
  return (
    <section
      aria-label="Equalizzatore Grafico"
      className="w-full rounded-lg bg-[#0d121b] border border-slate-700/80 shadow-xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#151c29] border-b border-slate-700/70">
        <div className="flex items-center gap-2">
          <span className="font-display text-xs font-bold tracking-wider uppercase text-slate-200">
            Equalizzatore
          </span>
          <button
            type="button"
            onClick={onToggleEq}
            className={`px-2 py-0.5 text-[10px] font-mono rounded-xs border transition-colors ${
              eqEnabled
                ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {eqEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <select
          aria-label="Preset Equalizzatore"
          defaultValue="cyberpunk"
          onChange={(e) => onApplyPreset(e.target.value)}
          className="bg-[#080c14] border border-slate-700 rounded-xs px-2 py-0.5 text-[11px] font-mono text-slate-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          {Object.entries(EQ_PRESETS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <div className="p-3 bg-[#090d14]">
        <div className="flex items-end justify-between gap-1">
          {/* Preamp column */}
          <div className="flex flex-col items-center gap-1 pr-2 mr-1 border-r border-slate-800">
            <span className="font-mono text-[10px] tabular-nums text-cyan-300">
              {preamp > 0 ? `+${preamp}` : preamp}
            </span>
            <input
              type="range"
              aria-label="Preamp"
              min={-12}
              max={12}
              step={1}
              value={preamp}
              onChange={(e) => onPreampChange(Number(e.target.value))}
              className="eq-slider accent-cyan-400"
            />
            <span className="font-mono text-[10px] text-slate-400">PRE</span>
          </div>

          {/* 10 EQ Frequency Bands */}
          {bands.map((band, idx) => (
            <div key={band.freq} className="flex flex-col items-center gap-1">
              <span className="font-mono text-[10px] tabular-nums text-slate-300">
                {band.gain > 0 ? `+${band.gain}` : band.gain}
              </span>
              <input
                type="range"
                aria-label={`Banda ${band.label} Hz`}
                min={-12}
                max={12}
                step={1}
                value={band.gain}
                onChange={(e) => onBandChange(idx, Number(e.target.value))}
                className="eq-slider accent-cyan-400"
              />
              <span className="font-mono text-[10px] text-slate-400">{band.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
