import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FolderOpen, ListMusic, Pin, Power, Sliders, X } from 'lucide-react';
import {
  BUILTIN_TRACKS,
  EQ_BAND_FREQUENCIES,
  EQ_PRESETS,
  MindAmpAudioEngine,
} from './audio/audioEngine';
import { EqualizerModule } from './components/EqualizerModule';
import { PlaylistModule } from './components/PlaylistModule';
import { ShapedSkinPlayer } from './components/ShapedSkinPlayer';
import { SkinStudioDrawer } from './components/SkinStudioDrawer';
import { EqualizerBand, MindZoneConfig, SkinConfig, Track } from './types/player';
import {
  DEFAULT_SKIN_CONFIG,
  processSkinImage,
} from './utils/skinProcessor';

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const engineRef = useRef<MindAmpAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new MindAmpAudioEngine();
  }

  const audioInputRef = useRef<HTMLInputElement | null>(null);

  // Audio & Playlist State
  const [tracks, setTracks] = useState<Track[]>(BUILTIN_TRACKS);
  const [currentTrackId, setCurrentTrackId] = useState<string>(BUILTIN_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(BUILTIN_TRACKS[0].duration);
  const [volume, setVolume] = useState(0.78);

  // Equalizer State
  const [eqEnabled, setEqEnabled] = useState(true);
  const [preamp, setPreamp] = useState(EQ_PRESETS.cyberpunk.preamp);
  const [eqBands, setEqBands] = useState<EqualizerBand[]>(() =>
    EQ_BAND_FREQUENCIES.map((b, i) => ({
      ...b,
      gain: EQ_PRESETS.cyberpunk.gains[i],
    }))
  );

  // On-demand Drawer State (closed by default so ONLY the head player is on screen)
  const [drawerTab, setDrawerTab] = useState<'none' | 'playlist-eq' | 'effects'>('none');
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const isElectronDesktop = Boolean(window.mindampElectron?.isDesktop);

  // Shaped Skin State
  const [skinConfig, setSkinConfig] = useState<SkinConfig>(DEFAULT_SKIN_CONFIG);
  const [processedDataUrl, setProcessedDataUrl] = useState<string | null>(
    DEFAULT_SKIN_CONFIG.imageUrl
  );
  const [skinAspectRatio, setSkinAspectRatio] = useState<number>(1165 / 1350);
  const [isProcessingSkin, setIsProcessingSkin] = useState<boolean>(false);
  const objectUrlsRef = useRef<string[]>([]);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null;

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsProcessingSkin(true);
    processSkinImage(skinConfig)
      .then((res) => {
        if (cancelled) return;
        setProcessedDataUrl(res.dataUrl);
        setSkinAspectRatio(res.width / Math.max(1, res.height));
        setIsProcessingSkin(false);
      })
      .catch(() => {
        if (cancelled) return;
        setProcessedDataUrl(skinConfig.imageUrl);
        setIsProcessingSkin(false);
      });
    return () => {
      cancelled = true;
    };
  }, [skinConfig]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setEqEnabled(eqEnabled);
    engine.setPreamp(preamp);
    engine.setEqBands(eqBands);
  }, [eqEnabled, preamp, eqBands]);

  const playTrackObj = useCallback(async (track: Track) => {
    const engine = engineRef.current;
    if (!engine) return;
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setDuration(track.duration);
    await engine.playTrack(track, 0);
    setIsPlaying(true);
  }, []);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = (idx + 1) % tracks.length;
    void playTrackObj(tracks[nextIdx]);
  }, [tracks, currentTrackId, playTrackObj]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    if (currentTime > 3 && currentTrack) {
      engineRef.current?.seek(0);
      setCurrentTime(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = (idx - 1 + tracks.length) % tracks.length;
    void playTrackObj(tracks[prevIdx]);
  }, [tracks, currentTrackId, currentTime, currentTrack, playTrackObj]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setCallbacks(
      () => {
        handleNext();
      },
      (curr, dur) => {
        setCurrentTime(curr);
        if (dur > 0) setDuration(dur);
      }
    );
  }, [handleNext]);

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !currentTrack) return;
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else if (currentTime > 0) {
      await engine.resume();
      setIsPlaying(true);
    } else {
      await engine.playTrack(currentTrack, 0);
      setIsPlaying(true);
    }
  }, [isPlaying, currentTrack, currentTime]);

  const handleVolumeDelta = useCallback((delta: number) => {
    setVolume((prev) => {
      const next = Math.max(0, Math.min(1, Number((prev + delta).toFixed(2))));
      engineRef.current?.setVolume(next);
      return next;
    });
  }, []);

  // Global keyboard controls (Space = Play/Pause, Arrows = Prev/Next/Volume)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleVolumeDelta(0.05);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleVolumeDelta(-0.05);
      } else if (e.code === 'Escape') {
        setDrawerTab('none');
        setIsCalibrating(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleNext, handlePrev, handleVolumeDelta]);

  const handleApplyEqPreset = useCallback((presetKey: string) => {
    const preset = EQ_PRESETS[presetKey];
    if (!preset) return;
    setPreamp(preset.preamp);
    setEqBands((prev) =>
      prev.map((band, i) => ({
        ...band,
        gain: preset.gains[i] ?? 0,
      }))
    );
  }, []);

  const handleAudioFiles = useCallback(
    async (files: FileList | File[]) => {
      const audioFiles = Array.from(files).filter(
        (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(f.name)
      );
      if (audioFiles.length === 0) return;

      const loadedTracks: Track[] = await Promise.all(
        audioFiles.map(async (file) => {
          const url = URL.createObjectURL(file);
          objectUrlsRef.current.push(url);
          const cleanName = file.name.replace(/\.[^.]+$/, '');
          const parts = cleanName.split(' - ');
          const artist = parts.length > 1 ? parts[0].trim() : 'File Locale';
          const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;

          const probedDuration = await new Promise<number>((resolve) => {
            const temp = new Audio();
            temp.preload = 'metadata';
            temp.onloadedmetadata = () => {
              resolve(Number.isFinite(temp.duration) ? temp.duration : 180);
            };
            temp.onerror = () => resolve(180);
            temp.src = url;
          });

          return {
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title,
            artist,
            duration: Math.max(1, Math.round(probedDuration)),
            sourceType: 'file',
            fileUrl: url,
            bitrateLabel: file.name.split('.').pop()?.toUpperCase() || 'AUDIO',
            sampleRateLabel: '44.1 kHz',
          };
        })
      );

      setTracks((prev) => [...prev, ...loadedTracks]);
      if (loadedTracks[0]) {
        void playTrackObj(loadedTracks[0]);
      }
    },
    [playTrackObj]
  );

  const handleImageFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    const cleanName = file.name.replace(/\.[^.]+$/, '');
    const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);

    setSkinConfig((prev) => ({
      ...prev,
      imageUrl: url,
      imageName: cleanName,
      isDefaultSkin: false,
      bgRemovalMode: isPng ? 'none' : 'flood-fill',
      mindZone: {
        ...prev.mindZone,
        cx: 0.5,
        cy: 0.34,
        rx: 0.24,
        ry: 0.16,
        rotation: 0,
        layerMode: 'hologram-overlay',
        cavityThreshold: 0,
      },
    }));
    setDrawerTab('effects');
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;

      const firstImg = Array.from(files).find((f) => f.type.startsWith('image/'));
      if (firstImg) {
        handleImageFile(firstImg);
      }
      void handleAudioFiles(files);
    },
    [handleImageFile, handleAudioFiles]
  );

  const getAnalyserSnapshot = useCallback(() => {
    return engineRef.current!.getAnalyserSnapshot();
  }, []);

  const updateMindZone = useCallback((patch: Partial<MindZoneConfig>) => {
    setSkinConfig((prev) => ({
      ...prev,
      mindZone: { ...prev.mindZone, ...patch },
    }));
  }, []);

  const updateSkin = useCallback((patch: Partial<SkinConfig>) => {
    setSkinConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`min-h-screen w-full flex items-center justify-center text-slate-100 relative overflow-hidden ${
        isElectronDesktop ? 'bg-transparent' : 'bg-[#06080c]'
      }`}
    >
      {/* Hidden Audio File Input */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Subtle Ambient Aura Behind the Floating Head (web preview only) */}
      {!isElectronDesktop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(0,240,255,0.06),transparent_58%)]"
        />
      )}

      {/* Discreet Top-Right Corner Controls (completely detached from the head) */}
      <div
        onMouseEnter={() => window.mindampElectron?.setIgnoreMouseEvents(false)}
        onMouseLeave={() => {
          if (drawerTab === 'none') window.mindampElectron?.setIgnoreMouseEvents(true);
        }}
        className="fixed top-4 right-4 z-40 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          title="Carica MP3 / WAV / OGG"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900/75 hover:bg-slate-800/90 border border-slate-700/60 hover:border-cyan-400/60 text-slate-200 backdrop-blur-md transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-cyan-300" />
          <span className="hidden sm:inline">Carica Audio</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setDrawerTab((t) => (t === 'playlist-eq' ? 'none' : 'playlist-eq'))
          }
          title="Scaletta & Equalizzatore"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border backdrop-blur-md transition-colors ${
            drawerTab === 'playlist-eq'
              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
              : 'bg-slate-900/75 hover:bg-slate-800/90 border-slate-700/60 hover:border-cyan-400/60 text-slate-200'
          }`}
        >
          <ListMusic className="w-3.5 h-3.5 text-cyan-300" />
          <span className="hidden sm:inline">Brani & EQ</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setDrawerTab((t) => (t === 'effects' ? 'none' : 'effects'))
          }
          title="Effetti Cyberpunk & Skin"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border backdrop-blur-md transition-colors ${
            drawerTab === 'effects'
              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
              : 'bg-slate-900/75 hover:bg-slate-800/90 border-slate-700/60 hover:border-cyan-400/60 text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5 text-cyan-300" />
          <span className="hidden sm:inline">Effetti</span>
        </button>

        {isElectronDesktop && (
          <>
            <button
              type="button"
              onClick={() => {
                const next = !alwaysOnTop;
                setAlwaysOnTop(next);
                window.mindampElectron?.setAlwaysOnTop(next);
              }}
              title="Sempre in primo piano"
              aria-label="Sempre in primo piano"
              className={`p-1.5 rounded-md border backdrop-blur-md transition-colors ${
                alwaysOnTop
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900/75 hover:bg-slate-800/90 border-slate-700/60 text-slate-300'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.mindampElectron?.closeApp()}
              title="Chiudi MindAmp"
              aria-label="Chiudi MindAmp"
              className="p-1.5 rounded-md bg-slate-900/75 hover:bg-rose-500/25 border border-slate-700/60 hover:border-rose-400/70 text-slate-300 hover:text-rose-200 backdrop-blur-md transition-colors"
            >
              <Power className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* The Head Player ITSELF (Centered, Zero Background, Zero Player Underneath) */}
      <main className="relative z-10 flex items-center justify-center p-4">
        <ShapedSkinPlayer
          skinConfig={skinConfig}
          processedDataUrl={processedDataUrl}
          aspectRatio={skinAspectRatio}
          isProcessing={isProcessingSkin}
          isPlaying={isPlaying}
          isCalibrating={isCalibrating}
          currentTrackTitle={
            currentTrack ? `${currentTrack.artist} - ${currentTrack.title}` : 'MindAmp'
          }
          timeLabel={`${formatTimer(currentTime)}/${formatTimer(duration)}`}
          volume={volume}
          getAnalyserSnapshot={getAnalyserSnapshot}
          onUpdateMindZone={updateMindZone}
          onTogglePlay={() => void handleTogglePlay()}
          onPrev={handlePrev}
          onNext={handleNext}
          onVolumeDelta={handleVolumeDelta}
          onOpenOptions={() =>
            setDrawerTab((t) => (t === 'none' ? 'playlist-eq' : 'none'))
          }
        />
      </main>

      {/* Optional On-Demand Floating Side Drawer (Hidden by default) */}
      {drawerTab !== 'none' && (
        <aside
          aria-label="Pannello impostazioni audio"
          onMouseEnter={() => window.mindampElectron?.setIgnoreMouseEvents(false)}
          onMouseLeave={() => window.mindampElectron?.setIgnoreMouseEvents(true)}
          className="fixed top-16 right-4 z-50 w-[min(92vw,400px)] max-h-[calc(100vh-5rem)] overflow-y-auto amp-scroll space-y-3 p-3 rounded-lg bg-[#0b0f17]/95 border border-slate-700/80 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
              {drawerTab === 'playlist-eq' ? 'Scaletta & Equalizzatore' : 'Effetti Mente & Skin'}
            </span>
            <button
              type="button"
              onClick={() => {
                setDrawerTab('none');
                setIsCalibrating(false);
              }}
              aria-label="Chiudi pannello"
              className="p-1 text-slate-400 hover:text-slate-100 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {drawerTab === 'playlist-eq' && (
            <>
              <PlaylistModule
                tracks={tracks}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                onSelectTrack={(t) => void playTrackObj(t)}
                onRemoveTrack={(id) => {
                  setTracks((prev) => {
                    const next = prev.filter((t) => t.id !== id);
                    if (id === currentTrackId && next.length > 0) {
                      void playTrackObj(next[0]);
                    }
                    return next;
                  });
                }}
                onTriggerUploadAudio={() => audioInputRef.current?.click()}
              />

              <EqualizerModule
                eqEnabled={eqEnabled}
                preamp={preamp}
                bands={eqBands}
                onToggleEq={() => setEqEnabled((e) => !e)}
                onPreampChange={setPreamp}
                onBandChange={(idx, db) =>
                  setEqBands((prev) =>
                    prev.map((b, i) => (i === idx ? { ...b, gain: db } : b))
                  )
                }
                onApplyPreset={handleApplyEqPreset}
              />
            </>
          )}

          {drawerTab === 'effects' && (
            <SkinStudioDrawer
              skinConfig={skinConfig}
              isCalibrating={isCalibrating}
              processedDataUrl={processedDataUrl}
              onUploadImage={handleImageFile}
              onUpdateSkin={updateSkin}
              onUpdateMindZone={updateMindZone}
              onToggleCalibrate={() => setIsCalibrating((c) => !c)}
              onResetDefault={() => {
                setSkinConfig(DEFAULT_SKIN_CONFIG);
                setIsCalibrating(false);
              }}
            />
          )}
        </aside>
      )}

      {/* Drag & Drop Audio / Skin Overlay */}
      {isDragOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs border-2 border-dashed border-cyan-400 m-4 rounded-xl pointer-events-none">
          <div className="text-center space-y-1">
            <p className="font-display text-lg font-bold text-cyan-300">
              Rilascia qui brani audio o una nuova immagine
            </p>
            <p className="text-xs text-slate-300">
              Riproduzione immediata per MP3/WAV/OGG/FLAC
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
