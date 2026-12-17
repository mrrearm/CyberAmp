import { EqualizerBand, Track } from '../types/player';

export const EQ_BAND_FREQUENCIES: { freq: number; label: string }[] = [
  { freq: 60, label: '60' },
  { freq: 170, label: '170' },
  { freq: 310, label: '310' },
  { freq: 600, label: '600' },
  { freq: 1000, label: '1K' },
  { freq: 3000, label: '3K' },
  { freq: 6000, label: '6K' },
  { freq: 12000, label: '12K' },
  { freq: 14000, label: '14K' },
  { freq: 16000, label: '16K' },
];

export const EQ_PRESETS: Record<string, { label: string; preamp: number; gains: number[] }> = {
  flat: { label: 'Flat', preamp: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  cyberpunk: { label: 'Cyber Bass', preamp: 1, gains: [6, 5, 3, 0, -1, 1, 3, 5, 6, 5] },
  synthwave: { label: 'Synthwave', preamp: 0, gains: [4, 3, 1, -1, 0, 2, 4, 5, 4, 3] },
  vocal: { label: 'Neural Vocal', preamp: 0, gains: [-2, -1, 0, 3, 5, 4, 2, 1, 0, -1] },
  treble: { label: 'Cristallino', preamp: 0, gains: [-2, -1, 0, 0, 1, 3, 5, 7, 8, 7] },
};

export const BUILTIN_TRACKS: Track[] = [
  {
    id: 'synth-neon-synapses',
    title: 'Neon Synapses',
    artist: 'NeuroDrive Core',
    duration: 184,
    sourceType: 'synth',
    bpm: 118,
    synthPreset: 'neon_synapses',
    bitrateLabel: '320 kbps',
    sampleRateLabel: '48 kHz',
  },
  {
    id: 'synth-chrome-cortex',
    title: 'Chrome Cortex',
    artist: 'Sector-7 Relay',
    duration: 212,
    sourceType: 'synth',
    bpm: 128,
    synthPreset: 'chrome_cortex',
    bitrateLabel: '320 kbps',
    sampleRateLabel: '48 kHz',
  },
  {
    id: 'synth-ghost-buffer',
    title: 'Ghost in the Buffer',
    artist: 'Kurogane Lab',
    duration: 196,
    sourceType: 'synth',
    bpm: 96,
    synthPreset: 'ghost_buffer',
    bitrateLabel: 'FLAC',
    sampleRateLabel: '48 kHz',
  },
  {
    id: 'synth-subzero-overclock',
    title: 'Sub-Zero Overclock',
    artist: 'Vektor Pulse',
    duration: 168,
    sourceType: 'synth',
    bpm: 136,
    synthPreset: 'subzero_overclock',
    bitrateLabel: '320 kbps',
    sampleRateLabel: '48 kHz',
  },
];

type SynthScale = number[];

const SYNTH_PATTERNS: Record<
  NonNullable<Track['synthPreset']>,
  {
    rootMidi: number;
    bassSeq: number[];
    leadSeq: number[];
    waveBass: OscillatorType;
    waveLead: OscillatorType;
    filterBase: number;
  }
> = {
  neon_synapses: {
    rootMidi: 36, // C2
    bassSeq: [0, 0, 12, 0, 3, 3, 15, 3, 7, 7, 19, 7, 5, 5, 17, 10],
    leadSeq: [24, 27, 31, 34, 31, 27, 24, 22, 24, 27, 31, 36, 34, 31, 27, 24],
    waveBass: 'sawtooth',
    waveLead: 'triangle',
    filterBase: 950,
  },
  chrome_cortex: {
    rootMidi: 33, // A1
    bassSeq: [0, 12, 0, 12, 0, 12, 3, 7, 5, 17, 5, 17, 7, 19, 10, 12],
    leadSeq: [24, 24, 31, 27, 24, 31, 36, 34, 29, 29, 36, 33, 31, 34, 31, 27],
    waveBass: 'sawtooth',
    waveLead: 'square',
    filterBase: 1200,
  },
  ghost_buffer: {
    rootMidi: 38, // D2
    bassSeq: [0, 0, 7, 0, 3, 3, 10, 3, -2, -2, 5, -2, 0, 0, 12, 7],
    leadSeq: [24, 28, 31, 36, 31, 28, 24, 19, 22, 26, 29, 34, 29, 26, 22, 19],
    waveBass: 'triangle',
    waveLead: 'sine',
    filterBase: 720,
  },
  subzero_overclock: {
    rootMidi: 40, // E2
    bassSeq: [0, 0, 12, 7, 0, 15, 12, 10, 5, 5, 17, 12, 7, 7, 19, 14],
    leadSeq: [24, 31, 27, 36, 24, 34, 31, 39, 29, 36, 33, 41, 31, 38, 34, 31],
    waveBass: 'square',
    waveLead: 'sawtooth',
    filterBase: 1450,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class MindAmpAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private preampGain: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private synthBus: GainNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;

  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(128);
  private timeBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(128);

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private eqEnabled = true;
  private eqGains: number[] = new Array(10).fill(0);
  private preampDb = 0;
  private volume = 0.78;
  private balance = 0; // -1..1

  // Synth sequencer state
  private synthTimer: number | null = null;
  private synthStep = 0;
  private synthElapsed = 0;
  private synthLastTick = 0;
  private onEndedCallback: (() => void) | null = null;
  private onTimeUpdateCallback: ((currentTime: number, duration: number) => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.preampGain = this.ctx.createGain();
      this.pannerNode = this.ctx.createStereoPanner();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.76;

      this.synthBus = this.ctx.createGain();
      this.synthBus.gain.value = 0.85;

      this.freqBuffer = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeBuffer = new Uint8Array(this.analyser.frequencyBinCount);

      // Build 10-band EQ chain
      this.eqFilters = EQ_BAND_FREQUENCIES.map((band, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BAND_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = band.freq;
        filter.Q.value = 1.25;
        filter.gain.value = this.eqEnabled ? this.eqGains[idx] : 0;
        return filter;
      });

      // Chain: input -> preampGain -> eq0..eq9 -> pannerNode -> masterGain -> analyser -> destination
      let prev: AudioNode = this.preampGain;
      for (const filter of this.eqFilters) {
        prev.connect(filter);
        prev = filter;
      }
      prev.connect(this.pannerNode);
      this.pannerNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.synthBus.connect(this.preampGain);

      this.applyGainAndPan();
      this.applyEqToNodes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private ensureAudioElement(ctx: AudioContext): HTMLAudioElement {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.preload = 'metadata';

      this.audioEl.addEventListener('ended', () => {
        this.isPlaying = false;
        this.onEndedCallback?.();
      });

      this.audioEl.addEventListener('timeupdate', () => {
        if (this.currentTrack?.sourceType === 'file' && this.audioEl) {
          this.onTimeUpdateCallback?.(
            this.audioEl.currentTime,
            Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : this.currentTrack.duration
          );
        }
      });

      this.mediaSource = ctx.createMediaElementSource(this.audioEl);
      if (this.preampGain) {
        this.mediaSource.connect(this.preampGain);
      }
    }
    return this.audioEl;
  }

  private applyGainAndPan() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.02);
    }
    if (this.pannerNode) {
      this.pannerNode.pan.setTargetAtTime(this.balance, now, 0.02);
    }
  }

  private applyEqToNodes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const preampLinear = this.eqEnabled ? Math.pow(10, this.preampDb / 20) : 1;
    this.preampGain?.gain.setTargetAtTime(preampLinear, now, 0.02);

    this.eqFilters.forEach((filter, i) => {
      const targetGain = this.eqEnabled ? this.eqGains[i] : 0;
      filter.gain.setTargetAtTime(targetGain, now, 0.02);
    });
  }

  public setCallbacks(
    onEnded: () => void,
    onTimeUpdate: (currentTime: number, duration: number) => void
  ) {
    this.onEndedCallback = onEnded;
    this.onTimeUpdateCallback = onTimeUpdate;
  }

  public async playTrack(track: Track, startAt = 0): Promise<void> {
    const ctx = this.ensureContext();
    this.stopSynthLoop();

    const isSameTrack = this.currentTrack?.id === track.id;
    this.currentTrack = track;

    if (track.sourceType === 'file' && track.fileUrl) {
      const audio = this.ensureAudioElement(ctx);
      if (!isSameTrack || audio.src !== track.fileUrl) {
        audio.src = track.fileUrl;
      }
      if (startAt > 0) {
        audio.currentTime = startAt;
      }
      await audio.play();
      this.isPlaying = true;
    } else {
      // Stop HTML audio if switching from file to synth
      if (this.audioEl && !this.audioEl.paused) {
        this.audioEl.pause();
      }
      if (!isSameTrack) {
        this.synthElapsed = startAt;
        this.synthStep = Math.floor(startAt * 4) % 16;
      } else if (startAt > 0) {
        this.synthElapsed = startAt;
      }
      this.isPlaying = true;
      this.startSynthLoop(track);
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.stopSynthLoop();
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
  }

  public async resume(): Promise<void> {
    if (!this.currentTrack) return;
    const ctx = this.ensureContext();
    if (this.currentTrack.sourceType === 'file' && this.audioEl) {
      await this.audioEl.play();
      this.isPlaying = true;
    } else {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.isPlaying = true;
      this.startSynthLoop(this.currentTrack);
    }
  }

  public stop(): void {
    this.isPlaying = false;
    this.stopSynthLoop();
    this.synthElapsed = 0;
    this.synthStep = 0;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    if (this.currentTrack) {
      this.onTimeUpdateCallback?.(0, this.currentTrack.duration);
    }
  }

  public seek(seconds: number): void {
    if (!this.currentTrack) return;
    const clamped = Math.max(0, Math.min(seconds, this.currentTrack.duration));
    if (this.currentTrack.sourceType === 'file' && this.audioEl) {
      this.audioEl.currentTime = clamped;
    } else {
      this.synthElapsed = clamped;
      this.synthStep = Math.floor((clamped * ((this.currentTrack.bpm ?? 120) / 60)) * 4) % 16;
      this.onTimeUpdateCallback?.(this.synthElapsed, this.currentTrack.duration);
    }
  }

  public setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    this.applyGainAndPan();
  }

  public setBalance(val: number): void {
    this.balance = Math.max(-1, Math.min(1, val));
    this.applyGainAndPan();
  }

  public setEqEnabled(enabled: boolean): void {
    this.eqEnabled = enabled;
    this.applyEqToNodes();
  }

  public setPreamp(db: number): void {
    this.preampDb = Math.max(-12, Math.min(12, db));
    this.applyEqToNodes();
  }

  public setEqBands(bands: EqualizerBand[]): void {
    this.eqGains = bands.map((b) => b.gain);
    this.applyEqToNodes();
  }

  public getAnalyserSnapshot(): { freq: Uint8Array; time: Uint8Array } {
    if (!this.analyser || !this.isPlaying) {
      // Decay smoothly when paused
      for (let i = 0; i < this.freqBuffer.length; i++) {
        this.freqBuffer[i] = Math.max(0, Math.floor(this.freqBuffer[i] * 0.85));
      }
      this.timeBuffer.fill(128);
      return { freq: this.freqBuffer, time: this.timeBuffer };
    }
    this.analyser.getByteFrequencyData(this.freqBuffer);
    this.analyser.getByteTimeDomainData(this.timeBuffer);
    return { freq: this.freqBuffer, time: this.timeBuffer };
  }

  private stopSynthLoop() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startSynthLoop(track: Track) {
    this.stopSynthLoop();
    const bpm = track.bpm ?? 120;
    const stepMs = (60 / bpm / 4) * 1000; // 16th note
    this.synthLastTick = performance.now();

    const triggerStep = () => {
      if (!this.isPlaying || !this.ctx || !this.synthBus) return;
      const nowPerf = performance.now();
      const dt = (nowPerf - this.synthLastTick) / 1000;
      this.synthLastTick = nowPerf;
      this.synthElapsed += dt;

      if (this.synthElapsed >= track.duration) {
        this.isPlaying = false;
        this.stopSynthLoop();
        this.synthElapsed = 0;
        this.onEndedCallback?.();
        return;
      }

      this.onTimeUpdateCallback?.(this.synthElapsed, track.duration);

      const presetKey = track.synthPreset ?? 'neon_synapses';
      const pat = SYNTH_PATTERNS[presetKey];
      const step = this.synthStep % 16;
      const time = this.ctx.currentTime;
      const stepDur = stepMs / 1000;

      // 1. Kick drum on 0, 4, 8, 12
      if (step % 4 === 0) {
        this.triggerKick(time);
      }
      // 2. Snare / clap on 4, 12
      if (step === 4 || step === 12) {
        this.triggerSnare(time);
      }
      // 3. Hi-hat on offbeats & 16ths
      if (step % 2 === 1 || step % 4 === 2) {
        this.triggerHiHat(time, step % 4 === 2 ? 0.12 : 0.06);
      }

      // 4. Driving synth bass note
      const bassOffset = pat.bassSeq[step];
      const bassFreq = midiToFreq(pat.rootMidi + bassOffset);
      this.triggerSynthVoice(
        time,
        bassFreq,
        stepDur * 0.9,
        pat.waveBass,
        pat.filterBase + (step % 4 === 0 ? 450 : 120),
        0.24
      );

      // 5. Cyber arpeggio lead every 2nd or modulated step
      if (step % 2 === 0 || (presetKey === 'subzero_overclock' && step % 3 === 0)) {
        const barShift = Math.floor(this.synthStep / 32) % 2 === 1 ? 3 : 0;
        const leadOffset = pat.leadSeq[step];
        const leadFreq = midiToFreq(pat.rootMidi + leadOffset + barShift);
        this.triggerSynthVoice(
          time,
          leadFreq,
          stepDur * 1.45,
          pat.waveLead,
          pat.filterBase * 2.2,
          0.11
        );
      }

      this.synthStep++;
    };

    triggerStep();
    this.synthTimer = window.setInterval(triggerStep, stepMs);
  }

  private triggerSynthVoice(
    time: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    cutoff: number,
    peakGain: number
  ) {
    if (!this.ctx || !this.synthBus) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.35, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(140, cutoff * 0.45), time + dur);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.synthBus);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.synthBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);

    gain.gain.setValueAtTime(0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(this.synthBus);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerSnare(time: number) {
    if (!this.ctx || !this.synthBus) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.synthBus);
    noise.start(time);
    noise.stop(time + 0.15);
  }

  private triggerHiHat(time: number, level: number) {
    if (!this.ctx || !this.synthBus) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.05);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.synthBus);
    noise.start(time);
    noise.stop(time + 0.055);
  }
}
