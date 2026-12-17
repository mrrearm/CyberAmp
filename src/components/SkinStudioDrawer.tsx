import { Download, RotateCcw, Sliders, Upload } from 'lucide-react';
import {
  BgRemovalMode,
  CyberPreset,
  MindLayerMode,
  MindZoneConfig,
  SkinConfig,
} from '../types/player';

interface SkinStudioDrawerProps {
  skinConfig: SkinConfig;
  isCalibrating: boolean;
  processedDataUrl: string | null;
  onUploadImage: (file: File) => void;
  onUpdateSkin: (patch: Partial<SkinConfig>) => void;
  onUpdateMindZone: (patch: Partial<MindZoneConfig>) => void;
  onToggleCalibrate: () => void;
  onResetDefault: () => void;
}

export function SkinStudioDrawer({
  skinConfig,
  isCalibrating,
  processedDataUrl,
  onUploadImage,
  onUpdateSkin,
  onUpdateMindZone,
  onToggleCalibrate,
  onResetDefault,
}: SkinStudioDrawerProps) {
  const { mindZone } = skinConfig;

  const handleExportPng = () => {
    const href = processedDataUrl || skinConfig.imageUrl;
    const a = document.createElement('a');
    a.href = href;
    a.download = `${skinConfig.imageName.replace(/\s+/g, '_').toLowerCase()}_nobg.png`;
    a.click();
  };

  return (
    <section
      aria-label="Studio Skin e Mente Cyberpunk"
      className="w-full rounded-lg bg-[#0d121b] border border-slate-700/80 shadow-xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-[#151c29] border-b border-slate-700/70">
        <span className="font-display text-xs font-bold tracking-wider uppercase text-cyan-300">
          Skin Sagomata & Mente
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportPng}
            title="Scarica skin PNG senza sfondo"
            className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-[#0b1019] border border-slate-700 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors"
          >
            <Download className="w-3 h-3" />
            <span>PNG</span>
          </button>
          {!skinConfig.isDefaultSkin && (
            <button
              type="button"
              onClick={onResetDefault}
              title="Ripristina skin predefinita"
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-[#0b1019] border border-slate-700 text-slate-300 hover:border-amber-400/60 hover:text-amber-200 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-4 text-xs">
        {/* Upload Custom Image */}
        <label className="flex items-center justify-between gap-3 p-2.5 rounded border border-dashed border-cyan-500/45 bg-cyan-500/5 hover:bg-cyan-500/10 cursor-pointer transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <Upload className="w-4 h-4 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium text-slate-100 truncate">
                Carica la tua immagine skin
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Attuale: {skinConfig.imageName}
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/60 text-[11px] font-medium text-cyan-200 whitespace-nowrap shrink-0">
            Scegli File
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadImage(file);
              e.target.value = '';
            }}
          />
        </label>

        {/* Background Removal Controls */}
        <div className="space-y-2.5 pt-1 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-200">Rimozione Sfondo</span>
            <select
              aria-label="Modalità rimozione sfondo"
              value={skinConfig.bgRemovalMode}
              onChange={(e) =>
                onUpdateSkin({ bgRemovalMode: e.target.value as BgRemovalMode })
              }
              className="bg-[#080c14] border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
            >
              <option value="flood-fill">Ritaglio Bordi Auto</option>
              <option value="chroma-key">Chroma-Key Globale</option>
              <option value="none">Trasparenza Originale</option>
            </select>
          </div>

          {skinConfig.bgRemovalMode !== 'none' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Tolleranza</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {skinConfig.tolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={95}
                  value={skinConfig.tolerance}
                  onChange={(e) =>
                    onUpdateSkin({ tolerance: Number(e.target.value) })
                  }
                  className="amp-slider w-full"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Morbidezza Bordi</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {skinConfig.feather}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={skinConfig.feather}
                  onChange={(e) =>
                    onUpdateSkin({ feather: Number(e.target.value) })
                  }
                  className="amp-slider w-full"
                />
              </label>
            </div>
          )}
        </div>

        {/* Inner Mind Cyberpunk Effects */}
        <div className="space-y-2.5 pt-2.5 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-200">Mente Interna Cyberpunk</span>
            <button
              type="button"
              onClick={onToggleCalibrate}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                isCalibrating
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-[#161e2c] border-slate-700 text-slate-200 hover:border-cyan-400/60'
              }`}
            >
              <Sliders className="w-3 h-3" />
              <span>{isCalibrating ? 'Fine Calibrazione' : 'Posiziona Mente'}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['neural', 'Neural Cyan'],
                ['matrix', 'Matrix Core'],
                ['solar', 'Solar Synth'],
              ] as [CyberPreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateMindZone({ cyberPreset: id })}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                  mindZone.cyberPreset === id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-[#101622] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Livello Effetti</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(mindZone.intensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1.5}
                step={0.05}
                value={mindZone.intensity}
                onChange={(e) =>
                  onUpdateMindZone({ intensity: Number(e.target.value) })
                }
                className="amp-slider w-full"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Ritaglio Cavità</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {mindZone.cavityThreshold}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={95}
                step={2}
                value={mindZone.cavityThreshold}
                onChange={(e) =>
                  onUpdateMindZone({ cavityThreshold: Number(e.target.value) })
                }
                className="amp-slider w-full"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <label className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Fusione</span>
              <select
                value={mindZone.layerMode}
                onChange={(e) =>
                  onUpdateMindZone({ layerMode: e.target.value as MindLayerMode })
                }
                className="bg-[#080c14] border border-slate-700 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
              >
                <option value="dual-depth">Doppia Profondità</option>
                <option value="cavity-cutout">Interno Cavità</option>
                <option value="hologram-overlay">Ologramma Sopra</option>
              </select>
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Rotazione</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {mindZone.rotation}°
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={mindZone.rotation}
                onChange={(e) =>
                  onUpdateMindZone({ rotation: Number(e.target.value) })
                }
                className="amp-slider w-full"
              />
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
