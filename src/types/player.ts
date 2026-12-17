export type TrackSourceType = 'synth' | 'file';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number; // seconds
  sourceType: TrackSourceType;
  fileUrl?: string;
  bpm?: number;
  synthPreset?: 'neon_synapses' | 'chrome_cortex' | 'ghost_buffer' | 'subzero_overclock';
  bitrateLabel: string;
  sampleRateLabel: string;
}

export interface EqualizerBand {
  freq: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export type BgRemovalMode = 'flood-fill' | 'chroma-key' | 'none';
export type MindLayerMode = 'cavity-cutout' | 'hologram-overlay' | 'dual-depth';
export type CyberPreset = 'neural' | 'matrix' | 'solar';

export interface MindZoneConfig {
  cx: number; // normalized 0..1
  cy: number; // normalized 0..1
  rx: number; // normalized 0..0.5
  ry: number; // normalized 0..0.5
  rotation: number; // degrees -45..45
  cyberPreset: CyberPreset;
  intensity: number; // 0.3..1.5
  layerMode: MindLayerMode;
  cavityThreshold: number; // 0..100 dark interior cutout inside mindZone
}

export interface SkinConfig {
  imageUrl: string;
  imageName: string;
  isDefaultSkin: boolean;
  bgRemovalMode: BgRemovalMode;
  tolerance: number; // 5..95
  feather: number; // 0..6
  mindZone: MindZoneConfig;
}

export interface AudioTelemetry {
  bass: number; // 0..1
  mid: number; // 0..1
  treble: number; // 0..1
  energy: number; // 0..1
  peakHit: boolean;
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
}

export interface MindampElectronAPI {
  isDesktop: boolean;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  moveWindowBy: (dx: number, dy: number) => void;
  setAlwaysOnTop: (enabled: boolean) => void;
  closeApp: () => void;
}

declare global {
  interface Window {
    mindampElectron?: MindampElectronAPI;
  }
}
