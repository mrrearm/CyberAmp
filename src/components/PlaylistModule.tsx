import { Plus, Trash2 } from 'lucide-react';
import { Track } from '../types/player';

interface PlaylistModuleProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onRemoveTrack: (id: string) => void;
  onTriggerUploadAudio: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function PlaylistModule({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
  onRemoveTrack,
  onTriggerUploadAudio,
}: PlaylistModuleProps) {
  const totalSec = tracks.reduce((acc, t) => acc + t.duration, 0);

  return (
    <section
      aria-label="Scaletta Brani"
      className="w-full rounded-lg bg-[#0d121b] border border-slate-700/80 shadow-xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#151c29] border-b border-slate-700/70">
        <span className="font-display text-xs font-bold tracking-wider uppercase text-slate-200">
          Scaletta
        </span>
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span className="tabular-nums">{tracks.length} brani</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDuration(totalSec)}</span>
        </div>
      </div>

      <div className="max-h-48 overflow-y-auto amp-scroll bg-[#06090f] divide-y divide-slate-800/60">
        {tracks.map((track, idx) => {
          const isActive = track.id === currentTrackId;
          return (
            <div
              key={track.id}
              className={`group flex items-center justify-between gap-2 px-3 py-1.5 text-xs transition-colors ${
                isActive
                  ? 'bg-cyan-500/12 text-cyan-200'
                  : 'text-slate-300 hover:bg-slate-800/40'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTrack(track)}
                className="flex items-center gap-2 min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-cyan-400 rounded"
              >
                <span className="font-mono text-[11px] tabular-nums text-slate-500 w-5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span className="truncate font-medium">
                  {track.artist} — {track.title}
                </span>
                {isActive && isPlaying && (
                  <span className="font-mono text-[10px] text-cyan-400 shrink-0">▶</span>
                )}
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {formatDuration(track.duration)}
                </span>
                {track.sourceType === 'file' && (
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track.id)}
                    aria-label={`Rimuovi ${track.title}`}
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between px-3 py-2 bg-[#101622] border-t border-slate-800">
        <button
          type="button"
          onClick={onTriggerUploadAudio}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-[#182132] border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-200 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Aggiungi File Audio</span>
        </button>
        <span className="text-[11px] text-slate-400">MP3, WAV, OGG, FLAC</span>
      </div>
    </section>
  );
}
