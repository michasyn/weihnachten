import { BACKGROUND_MUSIC_TRACKS } from '../greetingConfig';

export interface MusicPlaybackState {
  activeTrackIndex: number;
  isPlaying: boolean;
}

type MusicStateListener = (state: MusicPlaybackState) => void;
type OrnamentClipId = 'angel' | 'bear' | 'gnome' | 'snowman';

/**
 * Web Audio API Sound Engine + Multi-Track Background Music Controller
 * - Plays all three Christmas MP3s in a seamless continuous loop (1 -> 2 -> 3 -> 1)
 * - Uses reduced background volume (including via Web Audio GainNode so iOS Safari respects it)
 * - Synthesizes warm, crystalline Celesta chimes, candle puffs, star arpeggio,
 *   and subtle holiday ornament sounds without requiring additional audio files.
 */
class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private preDelay: DelayNode | null = null;
  private reverbDamp: BiquadFilterNode | null = null;
  private sfxGraphConnected = false;
  private reverbConnected = false;
  private sfxActiveUntil = 0;
  private reverbActiveUntil = 0;
  private sfxIdleTimer: number | null = null;
  private musicGain: GainNode | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private musicFadeRaf: number | null = null;
  private musicVolume = 0;
  /** Gently reduced background music volume so interactive bells shine above it */
  private readonly targetMusicVolume = 0.18;
  private activeTrackIndex =
    BACKGROUND_MUSIC_TRACKS.length > 0
      ? Math.floor(Math.random() * BACKGROUND_MUSIC_TRACKS.length)
      : 0;
  private isMusicPlaying = false;
  private playbackToken = 0;
  private listeners = new Set<MusicStateListener>();
  private noiseBuffer: AudioBuffer | null = null;
  private santaHoHoHoBuffer: AudioBuffer | null = null;
  private santaHoHoHoLoading: Promise<AudioBuffer | null> | null = null;
  private santaLaughBuffer: AudioBuffer | null = null;
  private santaLaughLoading: Promise<AudioBuffer | null> | null = null;
  private activeSantaSource: AudioBufferSourceNode | null = null;
  private activeSantaAudioEl: HTMLAudioElement | null = null;
  private lamettaBuffer: AudioBuffer | null = null;
  private lamettaLoading: Promise<AudioBuffer | null> | null = null;
  private activeLamettaSource: AudioBufferSourceNode | null = null;
  private activeLamettaAudioEl: HTMLAudioElement | null = null;
  private hallelujahBuffer: AudioBuffer | null = null;
  private hallelujahLoading: Promise<AudioBuffer | null> | null = null;
  private activeHallelujahSource: AudioBufferSourceNode | null = null;
  private activeHallelujahGain: GainNode | null = null;
  private activeHallelujahAudioEl: HTMLAudioElement | null = null;
  private hallelujahStopTimer: number | null = null;
  private hallelujahAudioFadeRaf: number | null = null;
  private hallelujahDuckActive = false;
  private hallelujahPlayToken = 0;
  private readonly hallelujahVolume = 0.3;
  private angelRestoreChoirBuffer: AudioBuffer | null = null;
  private angelRestoreChoirLoading: Promise<AudioBuffer | null> | null = null;
  private activeAngelRestoreSource: AudioBufferSourceNode | null = null;
  private activeAngelRestoreAudioEl: HTMLAudioElement | null = null;
  private angelRestoreChoirDuckActive = false;
  private angelRestoreChoirPlayToken = 0;
  private readonly angelRestoreChoirVolume = 0.196;
  private readonly santaHoHoHoSrc =
    './assets/aistudio/freesound_community-hohoho-36506_474a2bcc.mp3';
  private readonly santaLaughSrc =
    './assets/aistudio/koiroylers-man-laughing-355974_4c15d3bc.mp3';
  private readonly lamettaSrc = './assets/aistudio/mehr-lametta_ddcd76e9.mp3';
  private readonly hallelujahSrc = './assets/aistudio/hallelujah_d2f19dbf.mp3';
  private readonly angelRestoreChoirSrc =
    './assets/aistudio/_angels_Choir__5_Seconds__C-major__Aaaah__ec8889a5.mp3';
  private readonly ornamentClipSpecs: Record<
    OrnamentClipId,
    { src: string; gain: number; reverb: number; overlap: boolean }
  > = {
    angel: {
      src: './assets/aistudio/Angel_d5dc182f.mp3',
      gain: 0.48,
      reverb: 0.22,
      overlap: false,
    },
    bear: {
      src: './assets/aistudio/teddy_768bb56b.mp3',
      gain: 0.36,
      reverb: 0.1,
      overlap: false,
    },
    gnome: {
      src: './assets/aistudio/wichtel_685ee033.mp3',
      gain: 0.35,
      reverb: 0.1,
      overlap: false,
    },
    snowman: {
      src: './assets/aistudio/Yippie_38d53374.mp3',
      gain: 0.34,
      reverb: 0.12,
      overlap: false,
    },
  };
  private ornamentClipBuffers: Partial<Record<OrnamentClipId, AudioBuffer>> = {};
  private ornamentClipLoading: Partial<Record<OrnamentClipId, Promise<AudioBuffer | null>>> = {};
  private activeOrnamentClipSources: Partial<Record<OrnamentClipId, AudioBufferSourceNode>> = {};
  private activeOrnamentClipEls: Partial<Record<OrnamentClipId, HTMLAudioElement>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Gentle master dynamics glue so lush overlapping bell chords never clip
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
      compressor.attack.setValueAtTime(0.008, ctx.currentTime);
      compressor.release.setValueAtTime(0.24, ctx.currentTime);
      this.compressor = compressor;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.88;
      this.masterGain.connect(ctx.destination);

      // Dry bus for crisp intimate bell presence (connected into compressor; compressor connects to master on demand)
      this.dryBus = ctx.createGain();
      this.dryBus.gain.value = 0.64;
      this.dryBus.connect(compressor);

      // Stereo cathedral convolution reverb chain — wired internally, connected to live graph ONLY during SFX tails
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.62;

      const preDelay = ctx.createDelay(0.1);
      preDelay.delayTime.setValueAtTime(0.022, ctx.currentTime);
      this.preDelay = preDelay;

      const reverbHighpass = ctx.createBiquadFilter();
      reverbHighpass.type = 'highpass';
      reverbHighpass.frequency.setValueAtTime(190, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createHallImpulseResponse(ctx, 1.45, 2.5);

      const reverbDamp = ctx.createBiquadFilter();
      reverbDamp.type = 'lowpass';
      reverbDamp.frequency.setValueAtTime(4300, ctx.currentTime);
      this.reverbDamp = reverbDamp;

      preDelay.connect(reverbHighpass);
      reverbHighpass.connect(convolver);
      convolver.connect(reverbDamp);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Connects the SFX compressor & convolution reverb ONLY while chimes/effects are actively ringing */
  private wakeSfxGraph(durationSec: number, withReverb: boolean): void {
    if (!this.compressor || !this.masterGain) return;

    if (!this.sfxGraphConnected) {
      this.compressor.connect(this.masterGain);
      this.sfxGraphConnected = true;
    }

    if (withReverb && !this.reverbConnected && this.reverbSend && this.preDelay && this.reverbDamp) {
      this.reverbSend.connect(this.preDelay);
      this.reverbDamp.connect(this.compressor);
      this.reverbConnected = true;
    }

    const nowMs = performance.now();
    const dryEnd = nowMs + (durationSec + 0.35) * 1000;
    const wetEnd = withReverb ? nowMs + (durationSec + 1.85) * 1000 : this.reverbActiveUntil;
    this.reverbActiveUntil = Math.max(this.reverbActiveUntil, wetEnd);
    this.sfxActiveUntil = Math.max(this.sfxActiveUntil, dryEnd, this.reverbActiveUntil);

    this.scheduleSfxIdleSleep();
  }

  private scheduleSfxIdleSleep(): void {
    if (typeof window === 'undefined') return;
    if (this.sfxIdleTimer !== null) {
      window.clearTimeout(this.sfxIdleTimer);
      this.sfxIdleTimer = null;
    }

    const nowMs = performance.now();
    let nextWakeMs = Infinity;
    if (this.reverbConnected) {
      nextWakeMs = Math.min(nextWakeMs, this.reverbActiveUntil);
    }
    if (this.sfxGraphConnected) {
      nextWakeMs = Math.min(nextWakeMs, this.sfxActiveUntil);
    }
    if (!Number.isFinite(nextWakeMs)) return;

    const delayMs = Math.max(60, Math.ceil(nextWakeMs - nowMs) + 40);
    this.sfxIdleTimer = window.setTimeout(() => {
      this.sfxIdleTimer = null;
      const checkMs = performance.now();

      if (this.reverbConnected && checkMs >= this.reverbActiveUntil - 20) {
        try {
          this.reverbSend?.disconnect();
          this.reverbDamp?.disconnect();
        } catch {
          // Already disconnected
        }
        this.reverbConnected = false;
      }

      if (this.sfxGraphConnected && checkMs >= this.sfxActiveUntil - 20) {
        try {
          this.compressor?.disconnect();
        } catch {
          // Already disconnected
        }
        this.sfxGraphConnected = false;
      }

      if (this.reverbConnected || this.sfxGraphConnected) {
        this.scheduleSfxIdleSleep();
      } else if (!this.isMusicPlaying && this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }, delayMs);
  }

  /**
   * Procedurally sculpts a silky stereo concert-hall / church impulse response
   * with warm early reflections and natural air-damped high-frequency decay.
   */
  private createHallImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decayRate: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      // Decorrelated deterministic-ish LCG per channel for wide velvet stereo tail
      let seed = ch === 0 ? 12252026 : 24122026;
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return (seed / 4294967296) * 2 - 1;
      };

      let lpState = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Soft swell-in over first 14ms avoids metallic slapback
        const attack = Math.min(1, i / (sampleRate * 0.014));
        const envelope = attack * Math.pow(1 - t, decayRate);

        // Progressive high-frequency air absorption along the reverb tail
        const raw = nextRand();
        const dampAlpha = 0.24 + (1 - t) * 0.56;
        lpState = lpState + dampAlpha * (raw - lpState);

        channelData[i] = lpState * envelope * 0.58;
      }

      // Subtle warm early reflections (stone/wood acoustic space)
      const reflections =
        ch === 0
          ? [
              { ms: 16, amp: 0.28 },
              { ms: 31, amp: 0.21 },
              { ms: 49, amp: 0.16 },
              { ms: 68, amp: 0.12 },
            ]
          : [
              { ms: 19, amp: 0.26 },
              { ms: 37, amp: 0.2 },
              { ms: 53, amp: 0.15 },
              { ms: 74, amp: 0.11 },
            ];
      for (const ref of reflections) {
        const idx = Math.floor((ref.ms / 1000) * sampleRate);
        if (idx < length) {
          channelData[idx] += ref.amp * 0.5;
        }
      }
    }

    return impulse;
  }

  private ensureMusicElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.musicEl) {
      const audio = new Audio();
      audio.loop = false;
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.addEventListener('ended', this.handleTrackEnded);
      this.musicEl = audio;
    }

    // Route through Web Audio GainNode when available so reduced volume works on iOS Safari too
    const ctx = this.ensureContext();
    if (ctx && !this.musicSource && this.musicEl) {
      try {
        this.musicSource = ctx.createMediaElementSource(this.musicEl);
        this.musicGain = ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicSource.connect(this.musicGain);
        this.musicGain.connect(ctx.destination);
        this.musicEl.volume = 1;
      } catch {
        // Fallback to direct HTMLAudioElement volume control
        this.musicSource = null;
        this.musicGain = null;
      }
    }

    return this.musicEl;
  }

  private handleTrackEnded = (): void => {
    if (!this.isMusicPlaying || BACKGROUND_MUSIC_TRACKS.length === 0) return;
    const nextIndex = (this.activeTrackIndex + 1) % BACKGROUND_MUSIC_TRACKS.length;
    this.startTrackAtIndex(nextIndex, 600);
  };

  private notifyListeners(): void {
    const snapshot = this.getMusicState();
    this.listeners.forEach((listener) => {
      listener(snapshot);
    });
  }

  public getMusicState(): MusicPlaybackState {
    return {
      activeTrackIndex: this.activeTrackIndex,
      isPlaying: this.isMusicPlaying,
    };
  }

  public subscribeMusicState(listener: MusicStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getMusicState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Called directly inside the "Weihnachtsgruß öffnen" user click/tap handler */
  public unlockAndStartMusic(): void {
    this.ensureContext();
    this.playWelcomeChord();
    void this.preloadSantaHoHoHo();
    void this.preloadSantaLaugh();
    void this.preloadLametta();
    void this.preloadHallelujah();
    void this.preloadOrnamentClip('angel');
    void this.preloadOrnamentClip('bear');
    void this.preloadOrnamentClip('gnome');
    void this.preloadOrnamentClip('snowman');

    if (this.isMusicPlaying) return;
    this.startTrackAtIndex(this.activeTrackIndex, 2200);
  }

  /** Preloads & decodes Santa's "Ho ho ho" MP3 into Web Audio memory for zero-lag iOS-safe playback */
  private preloadSantaHoHoHo(): Promise<AudioBuffer | null> {
    if (this.santaHoHoHoBuffer) {
      return Promise.resolve(this.santaHoHoHoBuffer);
    }
    if (this.santaHoHoHoLoading) {
      return this.santaHoHoHoLoading;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    this.santaHoHoHoLoading = fetch(this.santaHoHoHoSrc)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Santa audio');
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.santaHoHoHoBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.santaHoHoHoLoading = null;
        return null;
      });

    return this.santaHoHoHoLoading;
  }

  /** Preloads & decodes Santa's hearty laugh MP3 into Web Audio memory for instant tap response */
  private preloadSantaLaugh(): Promise<AudioBuffer | null> {
    if (this.santaLaughBuffer) {
      return Promise.resolve(this.santaLaughBuffer);
    }
    if (this.santaLaughLoading) {
      return this.santaLaughLoading;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    this.santaLaughLoading = fetch(this.santaLaughSrc)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Santa laugh audio');
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.santaLaughBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.santaLaughLoading = null;
        return null;
      });

    return this.santaLaughLoading;
  }

  private stopActiveSantaVoice(): void {
    if (this.activeSantaSource) {
      try {
        this.activeSantaSource.stop();
      } catch {
        // Already stopped
      }
      this.activeSantaSource = null;
    }
    if (this.activeSantaAudioEl) {
      try {
        this.activeSantaAudioEl.pause();
        this.activeSantaAudioEl.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  private playSantaBuffer(audioCtx: AudioContext, buffer: AudioBuffer, gainValue = 0.68): void {
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(gainValue, audioCtx.currentTime);

    src.connect(gain);
    this.routeToStage(audioCtx, gain, -0.22, 0.2, buffer.duration + 0.15);

    this.activeSantaSource = src;
    src.onended = () => {
      if (this.activeSantaSource === src) {
        this.activeSantaSource = null;
      }
    };
    src.start(audioCtx.currentTime);
  }

  /** Plays the uploaded sleigh-bells + "Ho ho ho!" Santa greeting sound */
  public playSantaHoHoHo(): void {
    const ctx = this.ensureContext();
    this.stopActiveSantaVoice();

    if (ctx && this.santaHoHoHoBuffer) {
      this.playSantaBuffer(ctx, this.santaHoHoHoBuffer, 0.68);
      return;
    }

    if (ctx) {
      void this.preloadSantaHoHoHo().then((decoded) => {
        if (decoded && this.ctx) {
          this.stopActiveSantaVoice();
          this.playSantaBuffer(this.ctx, decoded, 0.68);
        } else {
          this.playSantaAudioFallback(this.santaHoHoHoSrc);
        }
      });
      return;
    }

    this.playSantaAudioFallback(this.santaHoHoHoSrc);
  }

  /** Plays the uploaded hearty Santa laugh when the user taps the waving Santa */
  public playSantaLaugh(): void {
    const ctx = this.ensureContext();
    this.stopActiveSantaVoice();

    if (ctx && this.santaLaughBuffer) {
      this.playSantaBuffer(ctx, this.santaLaughBuffer, 0.72);
      return;
    }

    if (ctx) {
      void this.preloadSantaLaugh().then((decoded) => {
        if (decoded && this.ctx) {
          this.stopActiveSantaVoice();
          this.playSantaBuffer(this.ctx, decoded, 0.72);
        } else {
          this.playSantaAudioFallback(this.santaLaughSrc);
        }
      });
      return;
    }

    this.playSantaAudioFallback(this.santaLaughSrc);
  }

  private playSantaAudioFallback(src: string): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = this.activeSantaAudioEl ?? new Audio(src);
      audio.src = src;
      audio.volume = 0.72;
      audio.currentTime = 0;
      this.activeSantaAudioEl = audio;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Ignore playback restriction errors
    }
  }

  /** Preloads & decodes the uploaded "Früher war mehr Lametta!" MP3 into Web Audio memory */
  private preloadLametta(): Promise<AudioBuffer | null> {
    if (this.lamettaBuffer) {
      return Promise.resolve(this.lamettaBuffer);
    }
    if (this.lamettaLoading) {
      return this.lamettaLoading;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    this.lamettaLoading = fetch(this.lamettaSrc)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Lametta audio');
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.lamettaBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.lamettaLoading = null;
        return null;
      });

    return this.lamettaLoading;
  }

  private stopActiveLamettaVoice(): void {
    if (this.activeLamettaSource) {
      try {
        this.activeLamettaSource.stop();
      } catch {
        // Already stopped
      }
      this.activeLamettaSource = null;
    }
    if (this.activeLamettaAudioEl) {
      try {
        this.activeLamettaAudioEl.pause();
        this.activeLamettaAudioEl.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  private playLamettaBuffer(audioCtx: AudioContext, buffer: AudioBuffer): void {
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);

    src.connect(gain);
    this.routeToStage(audioCtx, gain, 0, 0.14, buffer.duration + 0.15);

    this.activeLamettaSource = src;
    src.onended = () => {
      if (this.activeLamettaSource === src) {
        this.activeLamettaSource = null;
      }
    };
    src.start(audioCtx.currentTime);
  }

  private playLamettaAudioFallback(): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = this.activeLamettaAudioEl ?? new Audio(this.lamettaSrc);
      audio.src = this.lamettaSrc;
      audio.volume = 0.2;
      audio.currentTime = 0;
      this.activeLamettaAudioEl = audio;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Ignore playback restriction errors
    }
  }

  /** Plays the uploaded "Früher war mehr Lametta!" clip when the Lametta garland appears */
  public playMehrLametta(): void {
    const ctx = this.ensureContext();
    this.stopActiveLamettaVoice();

    if (ctx && this.lamettaBuffer) {
      this.playLamettaBuffer(ctx, this.lamettaBuffer);
      return;
    }

    if (ctx) {
      void this.preloadLametta().then((decoded) => {
        if (decoded && this.ctx) {
          this.stopActiveLamettaVoice();
          this.playLamettaBuffer(this.ctx, decoded);
        } else {
          this.playLamettaAudioFallback();
        }
      });
      return;
    }

    this.playLamettaAudioFallback();
  }

  /** Preloads & decodes an uploaded ornament MP3 clip into Web Audio memory */
  private preloadOrnamentClip(id: OrnamentClipId): Promise<AudioBuffer | null> {
    const cached = this.ornamentClipBuffers[id];
    if (cached) {
      return Promise.resolve(cached);
    }
    const inFlight = this.ornamentClipLoading[id];
    if (inFlight) {
      return inFlight;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    const srcUrl = this.ornamentClipSpecs[id].src;
    const promise = fetch(srcUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ornament audio: ${id}`);
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.ornamentClipBuffers[id] = decoded;
        return decoded;
      })
      .catch(() => {
        delete this.ornamentClipLoading[id];
        return null;
      });

    this.ornamentClipLoading[id] = promise;
    return promise;
  }

  private stopActiveOrnamentClip(id: OrnamentClipId): void {
    const activeSrc = this.activeOrnamentClipSources[id];
    if (activeSrc) {
      try {
        activeSrc.stop();
      } catch {
        // Already stopped
      }
      delete this.activeOrnamentClipSources[id];
    }
    const activeEl = this.activeOrnamentClipEls[id];
    if (activeEl) {
      try {
        activeEl.pause();
        activeEl.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  private playOrnamentClipBuffer(
    audioCtx: AudioContext,
    id: OrnamentClipId,
    buffer: AudioBuffer,
    pan: number
  ): void {
    const spec = this.ornamentClipSpecs[id];
    if (!spec.overlap) {
      this.stopActiveOrnamentClip(id);
    }

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(spec.gain, audioCtx.currentTime);

    src.connect(gain);
    this.routeToStage(audioCtx, gain, pan, spec.reverb, buffer.duration + 0.15);

    if (!spec.overlap) {
      this.activeOrnamentClipSources[id] = src;
      src.onended = () => {
        if (this.activeOrnamentClipSources[id] === src) {
          delete this.activeOrnamentClipSources[id];
        }
      };
    }
    src.start(audioCtx.currentTime);
  }

  private playOrnamentClipFallback(id: OrnamentClipId): void {
    if (typeof window === 'undefined') return;
    const spec = this.ornamentClipSpecs[id];
    try {
      const audio = spec.overlap
        ? new Audio(spec.src)
        : (this.activeOrnamentClipEls[id] ?? new Audio(spec.src));
      if (!spec.overlap) {
        this.activeOrnamentClipEls[id] = audio;
        audio.pause();
        audio.currentTime = 0;
      }
      audio.volume = Math.min(1, spec.gain);
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Ignore playback restriction errors
    }
  }

  private playOrnamentClip(id: OrnamentClipId, pan = 0): void {
    const ctx = this.ensureContext();
    const cached = this.ornamentClipBuffers[id];

    if (ctx && cached) {
      this.playOrnamentClipBuffer(ctx, id, cached, pan);
      return;
    }

    if (ctx) {
      void this.preloadOrnamentClip(id).then((decoded) => {
        if (decoded && this.ctx) {
          this.playOrnamentClipBuffer(this.ctx, id, decoded, pan);
        } else {
          this.playOrnamentClipFallback(id);
        }
      });
      return;
    }

    this.playOrnamentClipFallback(id);
  }

  private getEffectiveMusicTargetVolume(): number {
    return this.hallelujahDuckActive || this.angelRestoreChoirDuckActive
      ? this.targetMusicVolume * 0.25
      : this.targetMusicVolume;
  }

  private duckMusicForHallelujah(): void {
    this.hallelujahDuckActive = true;
    if (this.isMusicPlaying) {
      this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), 380);
    }
  }

  private restoreMusicFromHallelujah(): void {
    if (!this.hallelujahDuckActive) return;
    this.hallelujahDuckActive = false;
    if (this.isMusicPlaying) {
      this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), 900);
    }
  }

  private duckMusicForAngelRestoreChoir(): void {
    this.angelRestoreChoirDuckActive = true;
    if (this.isMusicPlaying) {
      this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), 420);
    }
  }

  private restoreMusicFromAngelRestoreChoir(): void {
    if (!this.angelRestoreChoirDuckActive) return;
    this.angelRestoreChoirDuckActive = false;
    if (this.isMusicPlaying) {
      this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), 1100);
    }
  }

  /** Preloads & decodes the uploaded Angel Choir MP3 for the post-fire tree restoration */
  private preloadAngelRestoreChoir(): Promise<AudioBuffer | null> {
    if (this.angelRestoreChoirBuffer) {
      return Promise.resolve(this.angelRestoreChoirBuffer);
    }
    if (this.angelRestoreChoirLoading) {
      return this.angelRestoreChoirLoading;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    this.angelRestoreChoirLoading = fetch(this.angelRestoreChoirSrc)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Angel Restore Choir audio');
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.angelRestoreChoirBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.angelRestoreChoirLoading = null;
        return null;
      });

    return this.angelRestoreChoirLoading;
  }

  private stopActiveAngelRestoreChoirImmediate(): void {
    if (this.activeAngelRestoreSource) {
      const src = this.activeAngelRestoreSource;
      this.activeAngelRestoreSource = null;
      try {
        src.onended = null;
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
    }
    if (this.activeAngelRestoreAudioEl) {
      try {
        this.activeAngelRestoreAudioEl.onended = null;
        this.activeAngelRestoreAudioEl.pause();
        this.activeAngelRestoreAudioEl.currentTime = 0;
      } catch {
        // Ignore audio element stop errors
      }
    }
  }

  private playAngelRestoreChoirBuffer(
    audioCtx: AudioContext,
    buffer: AudioBuffer,
    token: number
  ): void {
    if (!this.masterGain) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.angelRestoreChoirVolume, now + 0.03);

    src.connect(gain);
    gain.connect(this.masterGain);

    this.activeAngelRestoreSource = src;
    this.duckMusicForAngelRestoreChoir();

    src.onended = () => {
      if (this.activeAngelRestoreSource === src) {
        this.activeAngelRestoreSource = null;
      }
      if (this.angelRestoreChoirPlayToken === token) {
        this.restoreMusicFromAngelRestoreChoir();
      }
    };

    src.start(now);
  }

  private playAngelRestoreChoirFallback(token: number): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = this.activeAngelRestoreAudioEl ?? new Audio(this.angelRestoreChoirSrc);
      audio.src = this.angelRestoreChoirSrc;
      audio.volume = this.angelRestoreChoirVolume;
      audio.currentTime = 0;
      this.activeAngelRestoreAudioEl = audio;
      this.duckMusicForAngelRestoreChoir();

      audio.onended = () => {
        if (this.angelRestoreChoirPlayToken === token) {
          this.restoreMusicFromAngelRestoreChoir();
        }
      };

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this.angelRestoreChoirPlayToken === token) {
            this.restoreMusicFromAngelRestoreChoir();
          }
        });
      }
    } catch {
      if (this.angelRestoreChoirPlayToken === token) {
        this.restoreMusicFromAngelRestoreChoir();
      }
    }
  }

  private triggerAngelRestoreChoirClip(): void {
    const ctx = this.ensureContext();
    this.angelRestoreChoirPlayToken += 1;
    const token = this.angelRestoreChoirPlayToken;
    this.stopActiveAngelRestoreChoirImmediate();

    if (ctx && this.angelRestoreChoirBuffer) {
      this.playAngelRestoreChoirBuffer(ctx, this.angelRestoreChoirBuffer, token);
      return;
    }

    if (ctx) {
      void this.preloadAngelRestoreChoir().then((decoded) => {
        if (this.angelRestoreChoirPlayToken !== token) return;
        if (decoded && this.ctx) {
          this.stopActiveAngelRestoreChoirImmediate();
          this.playAngelRestoreChoirBuffer(this.ctx, decoded, token);
        } else {
          this.playAngelRestoreChoirFallback(token);
        }
      });
      return;
    }

    this.playAngelRestoreChoirFallback(token);
  }

  /** Preloads & decodes the uploaded "Halleluja" choir MP3 into Web Audio memory */
  private preloadHallelujah(): Promise<AudioBuffer | null> {
    if (this.hallelujahBuffer) {
      return Promise.resolve(this.hallelujahBuffer);
    }
    if (this.hallelujahLoading) {
      return this.hallelujahLoading;
    }
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    this.hallelujahLoading = fetch(this.hallelujahSrc)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Hallelujah audio');
        return res.arrayBuffer();
      })
      .then((arrayBuf) => ctx.decodeAudioData(arrayBuf.slice(0)))
      .then((decoded) => {
        this.hallelujahBuffer = decoded;
        return decoded;
      })
      .catch(() => {
        this.hallelujahLoading = null;
        return null;
      });

    return this.hallelujahLoading;
  }

  private stopActiveHallelujahVoiceImmediate(): void {
    if (this.hallelujahStopTimer !== null) {
      window.clearTimeout(this.hallelujahStopTimer);
      this.hallelujahStopTimer = null;
    }
    if (this.hallelujahAudioFadeRaf !== null) {
      cancelAnimationFrame(this.hallelujahAudioFadeRaf);
      this.hallelujahAudioFadeRaf = null;
    }
    if (this.activeHallelujahSource) {
      const src = this.activeHallelujahSource;
      this.activeHallelujahSource = null;
      this.activeHallelujahGain = null;
      try {
        src.onended = null;
        src.stop();
      } catch {
        // Already stopped
      }
    }
    if (this.activeHallelujahAudioEl) {
      try {
        this.activeHallelujahAudioEl.onended = null;
        this.activeHallelujahAudioEl.pause();
        this.activeHallelujahAudioEl.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  /** Smoothly fades out and stops the "Halleluja" choir clip and restores background music */
  public stopGrandAngelChoir(fadeMs = 450): void {
    this.hallelujahPlayToken += 1;

    if (this.hallelujahStopTimer !== null) {
      window.clearTimeout(this.hallelujahStopTimer);
      this.hallelujahStopTimer = null;
    }
    if (this.hallelujahAudioFadeRaf !== null) {
      cancelAnimationFrame(this.hallelujahAudioFadeRaf);
      this.hallelujahAudioFadeRaf = null;
    }

    if (this.activeHallelujahSource && this.activeHallelujahGain && this.ctx) {
      const src = this.activeHallelujahSource;
      const gain = this.activeHallelujahGain;
      this.activeHallelujahSource = null;
      this.activeHallelujahGain = null;
      src.onended = null;

      const fadeSec = Math.max(0.05, fadeMs / 1000);
      const now = this.ctx.currentTime;
      try {
        const currentGain = Math.max(0.0001, gain.gain.value);
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(currentGain, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // Fallback to immediate stop below
      }

      this.hallelujahStopTimer = window.setTimeout(() => {
        this.hallelujahStopTimer = null;
        try {
          src.stop();
        } catch {
          // Already stopped
        }
      }, fadeMs + 30);
    } else if (this.activeHallelujahSource) {
      this.stopActiveHallelujahVoiceImmediate();
    }

    if (this.activeHallelujahAudioEl && !this.activeHallelujahAudioEl.paused) {
      const audio = this.activeHallelujahAudioEl;
      audio.onended = null;
      const startVol = audio.volume;
      const startTime = performance.now();
      const stepFade = (now: number) => {
        const t = Math.min(1, (now - startTime) / Math.max(1, fadeMs));
        try {
          audio.volume = Math.max(0, startVol * (1 - t));
        } catch {
          // Read-only volume on some mobile browsers
        }
        if (t < 1) {
          this.hallelujahAudioFadeRaf = requestAnimationFrame(stepFade);
        } else {
          this.hallelujahAudioFadeRaf = null;
          try {
            audio.pause();
            audio.currentTime = 0;
            audio.volume = this.hallelujahVolume;
          } catch {
            // Ignore pause errors
          }
        }
      };
      this.hallelujahAudioFadeRaf = requestAnimationFrame(stepFade);
    }

    this.restoreMusicFromHallelujah();
  }

  private playHallelujahBuffer(audioCtx: AudioContext, buffer: AudioBuffer, token: number): void {
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.hallelujahVolume, now + 0.025);

    src.connect(gain);
    this.routeToStage(audioCtx, gain, 0, 0.12, buffer.duration + 0.25);

    this.activeHallelujahSource = src;
    this.activeHallelujahGain = gain;
    this.duckMusicForHallelujah();

    src.onended = () => {
      if (this.activeHallelujahSource === src) {
        this.activeHallelujahSource = null;
        this.activeHallelujahGain = null;
      }
      if (this.hallelujahPlayToken === token) {
        this.restoreMusicFromHallelujah();
      }
    };

    src.start(now);
  }

  private playHallelujahAudioFallback(token: number): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = this.activeHallelujahAudioEl ?? new Audio(this.hallelujahSrc);
      audio.src = this.hallelujahSrc;
      audio.volume = this.hallelujahVolume;
      audio.currentTime = 0;
      this.activeHallelujahAudioEl = audio;
      this.duckMusicForHallelujah();

      audio.onended = () => {
        if (this.hallelujahPlayToken === token) {
          this.restoreMusicFromHallelujah();
        }
      };

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this.hallelujahPlayToken === token) {
            this.restoreMusicFromHallelujah();
          }
        });
      }
    } catch {
      if (this.hallelujahPlayToken === token) {
        this.restoreMusicFromHallelujah();
      }
    }
  }

  /**
   * Selects a track from the playlist:
   * - If the tapped track is already playing, smoothly pauses background music.
   * - If the tapped track is the currently paused track, resumes smoothly.
   * - Otherwise immediately starts the endless sequential loop from that track.
   */
  public selectTrack(trackIndex: number): MusicPlaybackState {
    this.ensureContext();
    if (BACKGROUND_MUSIC_TRACKS.length === 0) return this.getMusicState();

    const clampedIndex =
      ((trackIndex % BACKGROUND_MUSIC_TRACKS.length) + BACKGROUND_MUSIC_TRACKS.length) %
      BACKGROUND_MUSIC_TRACKS.length;

    if (this.isMusicPlaying && this.activeTrackIndex === clampedIndex) {
      this.pauseMusic();
      return this.getMusicState();
    }

    if (!this.isMusicPlaying && this.activeTrackIndex === clampedIndex && this.canResumeCurrentTrack()) {
      this.resumeCurrentTrack(420);
      return this.getMusicState();
    }

    this.startTrackAtIndex(clampedIndex, 650);
    return this.getMusicState();
  }

  /** Toggles between pausing and smoothly resuming/starting background music */
  public toggleMusicPlayback(): MusicPlaybackState {
    this.ensureContext();
    if (BACKGROUND_MUSIC_TRACKS.length === 0) return this.getMusicState();

    if (this.isMusicPlaying) {
      this.pauseMusic();
      return this.getMusicState();
    }

    if (this.canResumeCurrentTrack()) {
      this.resumeCurrentTrack(420);
      return this.getMusicState();
    }

    this.startTrackAtIndex(this.activeTrackIndex, 650);
    return this.getMusicState();
  }

  /** Skips to the next track in the continuous sequential playlist and plays it */
  public nextTrack(): MusicPlaybackState {
    this.ensureContext();
    if (BACKGROUND_MUSIC_TRACKS.length === 0) return this.getMusicState();
    const nextIndex = (this.activeTrackIndex + 1) % BACKGROUND_MUSIC_TRACKS.length;
    this.startTrackAtIndex(nextIndex, 550);
    return this.getMusicState();
  }

  /** Skips to the previous track in the continuous sequential playlist and plays it */
  public previousTrack(): MusicPlaybackState {
    this.ensureContext();
    if (BACKGROUND_MUSIC_TRACKS.length === 0) return this.getMusicState();
    const len = BACKGROUND_MUSIC_TRACKS.length;
    const prevIndex = (this.activeTrackIndex - 1 + len) % len;
    this.startTrackAtIndex(prevIndex, 550);
    return this.getMusicState();
  }

  private canResumeCurrentTrack(): boolean {
    if (!this.musicEl) return false;
    return Boolean(this.musicEl.src) && this.musicEl.currentTime > 0 && !this.musicEl.ended;
  }

  private resumeCurrentTrack(fadeInMs: number): void {
    const audio = this.ensureMusicElement();
    if (!audio) return;

    this.playbackToken += 1;
    const token = this.playbackToken;
    this.isMusicPlaying = true;
    this.notifyListeners();

    try {
      this.applyMusicGain(0);
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.playbackToken !== token || !this.isMusicPlaying) return;
            this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), fadeInMs);
          })
          .catch(() => {
            if (this.playbackToken !== token) return;
            this.isMusicPlaying = false;
            this.notifyListeners();
          });
      } else {
        this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), fadeInMs);
      }
    } catch {
      this.isMusicPlaying = false;
      this.notifyListeners();
    }
  }

  private pauseMusic(): void {
    this.playbackToken += 1;
    const token = this.playbackToken;
    this.isMusicPlaying = false;
    this.notifyListeners();

    this.fadeMusicTo(0, 260, () => {
      if (this.playbackToken !== token) return;
      if (this.musicEl) {
        this.musicEl.pause();
      }
      if (!this.sfxGraphConnected && !this.reverbConnected && this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    });
  }

  private startTrackAtIndex(trackIndex: number, fadeInMs: number): void {
    const track = BACKGROUND_MUSIC_TRACKS[trackIndex];
    if (!track) return;

    const audio = this.ensureMusicElement();
    if (!audio) return;

    this.playbackToken += 1;
    const token = this.playbackToken;
    this.activeTrackIndex = trackIndex;
    this.isMusicPlaying = true;
    this.notifyListeners();

    try {
      this.applyMusicGain(0);
      audio.src = track.src;
      audio.currentTime = 0;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.playbackToken !== token || !this.isMusicPlaying) return;
            this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), fadeInMs);
          })
          .catch(() => {
            if (this.playbackToken !== token) return;
            this.isMusicPlaying = false;
            this.notifyListeners();
          });
      } else {
        this.fadeMusicTo(this.getEffectiveMusicTargetVolume(), fadeInMs);
      }
    } catch {
      this.isMusicPlaying = false;
      this.notifyListeners();
    }
  }

  private applyMusicGain(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.musicVolume = clamped;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(clamped, this.ctx.currentTime);
    } else if (this.musicEl) {
      try {
        this.musicEl.volume = clamped;
      } catch {
        // Some mobile browsers treat HTMLAudioElement.volume as read-only
      }
    }
  }

  private fadeMusicTo(target: number, durationMs: number, onComplete?: () => void): void {
    if (!this.musicEl) return;
    if (this.musicFadeRaf !== null) {
      cancelAnimationFrame(this.musicFadeRaf);
      this.musicFadeRaf = null;
    }

    const startVol = this.musicVolume;
    const startTime = performance.now();

    const step = (now: number) => {
      if (!this.musicEl) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      // Smooth ease-out curve
      const eased = 1 - Math.pow(1 - t, 3);
      this.applyMusicGain(startVol + (target - startVol) * eased);

      if (t < 1) {
        this.musicFadeRaf = requestAnimationFrame(step);
      } else {
        this.musicFadeRaf = null;
        onComplete?.();
      }
    };

    this.musicFadeRaf = requestAnimationFrame(step);
  }

  /** Connects a sound voice into dry + on-demand stereo reverb buses with subtle stereo placement */
  private routeToStage(
    ctx: AudioContext,
    sourceNode: AudioNode,
    pan = 0,
    reverbAmount = 1,
    voiceDurationSec = 3.2
  ): void {
    if (!this.dryBus || !this.reverbSend) return;

    const usesReverb = reverbAmount > 0.01;
    this.wakeSfxGraph(voiceDurationSec, usesReverb);

    let outNode: AudioNode = sourceNode;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.65, Math.min(0.65, pan)), ctx.currentTime);
      sourceNode.connect(panner);
      outNode = panner;
    }

    outNode.connect(this.dryBus);
    if (usesReverb) {
      if (Math.abs(reverbAmount - 1) < 0.02) {
        outNode.connect(this.reverbSend);
      } else {
        const wetGain = ctx.createGain();
        wetGain.gain.setValueAtTime(reverbAmount, ctx.currentTime);
        outNode.connect(wetGain);
        wetGain.connect(this.reverbSend);
      }
    }
  }

  /**
   * Physical-modeled orchestral Christmas bell / concert celesta voice:
   * - Dual slightly-detuned fundamental partials for natural acoustic metal beating
   * - Real glockenspiel/bell inharmonic bar modes (2.0, 2.756, 3.0, 4.07, 5.404)
   *   with individual faster high-partial decay so chords stay pure and radiant
   * - Soft felt-mallet strike transient + warm lowpass decay sweep into stereo hall reverb
   */
  private playChristmasBell(
    freq: number,
    options: {
      startOffset?: number;
      gainPeak?: number;
      duration?: number;
      brightness?: number;
      pan?: number;
      reverb?: number;
      character?: 'chime' | 'glass' | 'celesta';
    } = {}
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const {
      startOffset = 0,
      gainPeak = 0.16,
      duration = 2.6,
      brightness = 1.0,
      pan = 0,
      reverb = 1.05,
      character = 'chime',
    } = options;

    const now = ctx.currentTime + startOffset;
    const nyquistLimit = ctx.sampleRate * 0.44;

    // Warm resonant tone-shaper that mellows gracefully as the bell rings out
    const voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'lowpass';
    const startCutoff = Math.min(nyquistLimit, Math.max(2400, freq * (character === 'glass' ? 7.2 : 5.4) * brightness));
    const endCutoff = Math.min(startCutoff, Math.max(1350, freq * 1.9));
    voiceFilter.frequency.setValueAtTime(startCutoff, now);
    voiceFilter.frequency.exponentialRampToValueAtTime(endCutoff, now + duration * 0.72);
    voiceFilter.Q.setValueAtTime(0.65, now);

    this.routeToStage(ctx, voiceFilter, pan, reverb, startOffset + duration + 0.1);

    // Acoustic modal partials: [ratio, relativeGain, decayFraction, detuneCents]
    const partials: Array<[number, number, number, number]> =
      character === 'glass'
        ? [
            [1.0, 0.85, 0.92, -1.6],
            [1.0, 0.42, 0.88, 1.9],
            [2.0, 0.24, 0.56, 0.8],
            [2.756, 0.19, 0.34, -2.5],
            [4.12, 0.08, 0.18, 3.0],
            [5.43, 0.04, 0.11, 0],
          ]
        : character === 'celesta'
          ? [
              [0.5, 0.14, 0.95, 0],
              [1.0, 0.92, 1.0, -1.5],
              [1.0, 0.52, 0.94, 1.8],
              [2.0, 0.28, 0.62, 1.0],
              [2.756, 0.11, 0.28, -2.0],
              [3.0, 0.09, 0.42, 0.6],
              [4.07, 0.055, 0.19, 2.2],
            ]
          : [
              // Classic festive orchestral chime / warm bronze Christmas bell
              [0.5, 0.18, 1.05, -0.8], // Warm gentle hum undertone
              [1.0, 0.94, 1.0, -2.1], // Fundamental left-beating mode
              [1.0, 0.58, 0.96, 2.3], // Fundamental right-beating mode (organic bell shimmer)
              [2.0, 0.31, 0.64, 1.2], // Octave nominal
              [2.756, 0.14, 0.31, -1.8], // Acoustic bar / chime bell mode
              [3.0, 0.11, 0.45, 0.8], // Warm twelfth glow
              [4.07, 0.065, 0.2, 2.5], // Subtle metallic brilliance
              [5.404, 0.032, 0.12, -1.5], // Delicate high winter sparkle
            ];

    for (const [ratio, relGain, decayFrac, detuneCents] of partials) {
      const pFreq = freq * ratio;
      if (pFreq > nyquistLimit || pFreq < 60) continue;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pFreq, now);
      if (detuneCents !== 0) {
        osc.detune.setValueAtTime(detuneCents, now);
      }

      const peak = gainPeak * relGain;
      const pDur = Math.max(0.12, duration * decayFrac);
      const attackSec = ratio > 2.2 ? 0.004 : 0.009;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + attackSec);
      // Natural two-stage bell decay (initial bloom -> long warm sustain)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.28), now + pDur * 0.34);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + pDur);

      osc.connect(gain);
      gain.connect(voiceFilter);
      osc.start(now);
      osc.stop(now + pDur + 0.06);
    }

    // Soft felt-mallet impact transient (tiny filtered noise kiss, eliminates "synth beep" feel)
    const malletSrc = ctx.createBufferSource();
    malletSrc.buffer = this.getNoiseBuffer(ctx);

    const malletFilter = ctx.createBiquadFilter();
    malletFilter.type = 'bandpass';
    malletFilter.frequency.setValueAtTime(Math.min(nyquistLimit, freq * 3.2), now);
    malletFilter.Q.setValueAtTime(2.6, now);

    const malletGain = ctx.createGain();
    const malletPeak = gainPeak * (character === 'glass' ? 0.14 : 0.095);
    malletGain.gain.setValueAtTime(0.0001, now);
    malletGain.gain.linearRampToValueAtTime(malletPeak, now + 0.003);
    malletGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    malletSrc.connect(malletFilter);
    malletFilter.connect(malletGain);
    malletGain.connect(voiceFilter);
    malletSrc.start(now);
    malletSrc.stop(now + 0.04);
  }

  /**
   * Delicate wintry sleigh-bell / silvery jingle shimmer cluster for festive transitions
   */
  private playSleighShimmer(startOffset = 0, intensity = 0.042, count = 5): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime + startOffset;
    const baseFreqs = [3136, 3520, 4186, 4698, 5274, 6272];

    for (let i = 0; i < count; i++) {
      const t0 = now + i * 0.032 + Math.random() * 0.018;
      const f = baseFreqs[(i + Math.floor(Math.random() * 3)) % baseFreqs.length] * (0.985 + Math.random() * 0.03);
      if (f > ctx.sampleRate * 0.44) continue;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      const dur = 0.22 + Math.random() * 0.18;
      const amp = intensity * (0.65 + Math.random() * 0.45);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(amp, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(gain);
      this.routeToStage(ctx, gain, (Math.random() - 0.5) * 0.7, 1.35, startOffset + i * 0.05 + dur + 0.1);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }
  }

  /** Light candle with a warm, resonant Christmas chime at its assigned C-major frequency */
  public playCandleLight(freq: number): void {
    // Gentle pitch-mapped stereo spread from warm left (low) to sparkling right (high)
    const pan = Math.max(-0.35, Math.min(0.35, ((freq - 523) / 1044) * 0.65 - 0.32));
    this.playChristmasBell(freq, {
      gainPeak: 0.165,
      duration: 2.75,
      brightness: 1.0,
      pan,
      reverb: 1.15,
      character: 'chime',
    });
    // Ethereal soft upper harmonic halo blooming gently behind the chime
    this.playChristmasBell(freq * 2, {
      startOffset: 0.022,
      gainPeak: 0.026,
      duration: 1.4,
      brightness: 0.9,
      pan: -pan * 0.5,
      reverb: 1.45,
      character: 'celesta',
    });
  }

  /** Soft airy breath puff when blowing out a candle */
  public playCandleBlowOut(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.setValueAtTime(1.3, now);
    bandpass.frequency.setValueAtTime(980, now);
    bandpass.frequency.exponentialRampToValueAtTime(310, now + 0.34);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(210, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    this.routeToStage(ctx, gain, 0, 0.35, 0.45);

    src.start(now);
    src.stop(now + 0.42);
  }

  /** Majestic Christmas bell & celesta arpeggio when lighting the treetop star */
  public playStarToggle(lit: boolean): void {
    if (lit) {
      // Warm Cmaj9 celestial Christmas bell sweep across stereo
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093.0];
      notes.forEach((freq, i) => {
        const pan = -0.4 + (i / (notes.length - 1)) * 0.8;
        this.playChristmasBell(freq, {
          startOffset: i * 0.078,
          gainPeak: 0.115 - i * 0.006,
          duration: 3.1 - i * 0.14,
          brightness: 1.08,
          pan,
          reverb: 1.35,
          character: i % 2 === 0 ? 'chime' : 'celesta',
        });
      });
      this.playSleighShimmer(0.18, 0.032, 6);
    } else {
      // Gentle evening lullaby descent
      this.playChristmasBell(783.99, {
        gainPeak: 0.085,
        duration: 1.5,
        brightness: 0.8,
        pan: 0.15,
        reverb: 1.1,
        character: 'celesta',
      });
      this.playChristmasBell(523.25, {
        startOffset: 0.14,
        gainPeak: 0.08,
        duration: 1.9,
        brightness: 0.72,
        pan: -0.15,
        reverb: 1.2,
        character: 'celesta',
      });
    }
  }

  /** Delicate hand-blown glass ornament clink + warm bell bloom when hanging a bauble */
  public playBaublePlace(): void {
    const scale = [659.25, 783.99, 987.77, 1046.5, 1174.66, 1318.51];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    const pan = (Math.random() - 0.5) * 0.45;
    this.playChristmasBell(freq * 1.5, {
      gainPeak: 0.068,
      duration: 1.45,
      brightness: 1.15,
      pan,
      reverb: 1.25,
      character: 'glass',
    });
    this.playChristmasBell(freq, {
      startOffset: 0.02,
      gainPeak: 0.072,
      duration: 1.8,
      brightness: 0.92,
      pan: pan * 0.6,
      reverb: 1.15,
      character: 'celesta',
    });
  }

  /**
   * Synthesizes a single velvety angelic choir voice ("Aaah -> Oooh") using
   * detuned ensemble oscillators, delayed vocal vibrato, 3 parallel vowel formant filters,
   * and a whisper of cathedral breath air.
   */
  private playAngelicChoirVoice(
    freq: number,
    options: {
      startOffset?: number;
      gainPeak?: number;
      duration?: number;
      pan?: number;
    } = {}
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const { startOffset = 0, gainPeak = 0.055, duration = 2.55, pan = 0 } = options;
    const now = ctx.currentTime + startOffset;

    // Master vocal swell envelope for this choir voice
    const voiceEnv = ctx.createGain();
    voiceEnv.gain.setValueAtTime(0.0001, now);
    voiceEnv.gain.linearRampToValueAtTime(gainPeak, now + 0.34);
    voiceEnv.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainPeak * 0.72), now + duration * 0.45);
    voiceEnv.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Send generously into the stereo cathedral reverb for ethereal spaciousness
    this.routeToStage(ctx, voiceEnv, pan, 1.7, startOffset + duration + 0.12);

    // Pre-softening lowpass keeps silky soprano warmth while letting high choir harmonics shine
    const preWarmth = ctx.createBiquadFilter();
    preWarmth.type = 'lowpass';
    preWarmth.frequency.setValueAtTime(5200, now);
    preWarmth.Q.setValueAtTime(0.5, now);

    // 3 parallel soprano-tuned vowel formants gliding softly from "Aaah" -> "Oooh"
    // (Classical soprano formant tuning ensures F1 tracks above the fundamental so high notes stay full & clear)
    const formants: Array<{ fStart: number; fEnd: number; q: number; gain: number }> = [
      { fStart: Math.max(760, freq * 1.03), fEnd: Math.max(620, freq * 1.0), q: 3.2, gain: 1.1 },
      { fStart: Math.max(1480, freq * 2.04), fEnd: Math.max(1200, freq * 1.96), q: 4.6, gain: 0.62 },
      { fStart: 3050, fEnd: 2750, q: 6.0, gain: 0.26 },
    ];

    for (const fmt of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(fmt.fStart, now);
      bp.frequency.exponentialRampToValueAtTime(fmt.fEnd, now + duration * 0.85);
      bp.Q.setValueAtTime(fmt.q, now);

      const fg = ctx.createGain();
      fg.gain.setValueAtTime(fmt.gain, now);

      preWarmth.connect(bp);
      bp.connect(fg);
      fg.connect(voiceEnv);
    }

    // Natural delayed vocal vibrato LFO (blooms gently after breath attack)
    const vibOsc = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(5.1 + Math.random() * 0.65, now);
    vibGain.gain.setValueAtTime(0.0001, now);
    vibGain.gain.linearRampToValueAtTime(7.5, now + 0.52);
    vibOsc.connect(vibGain);
    vibOsc.start(now);
    vibOsc.stop(now + duration + 0.08);

    // 3-singer ensemble unison per note for lush chorused vocal warmth
    const singers: Array<{ type: OscillatorType; detune: number; amp: number }> = [
      { type: 'sawtooth', detune: -9, amp: 0.36 },
      { type: 'triangle', detune: 0, amp: 0.44 },
      { type: 'sawtooth', detune: 9, amp: 0.36 },
    ];

    for (const s of singers) {
      const osc = ctx.createOscillator();
      const sg = ctx.createGain();
      osc.type = s.type;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(s.detune, now);
      vibGain.connect(osc.detune);

      sg.gain.setValueAtTime(s.amp, now);
      osc.connect(sg);
      sg.connect(preWarmth);

      osc.start(now);
      osc.stop(now + duration + 0.08);
    }
  }

  /** Plays the uploaded Angel.mp3 choir sound when placing an angel ornament */
  public playAngelPlace(): void {
    this.playOrnamentClip('angel', 0);
  }

  /** Soft silk ribbon rustle + tender silver jingle bell when placing a bow */
  public playBowPlace(): void {
    this.playSoftRustle(0.055, 0.2, 2300);
    this.playChristmasBell(1046.5, {
      startOffset: 0.025,
      gainPeak: 0.068,
      duration: 1.65,
      brightness: 1.02,
      pan: (Math.random() - 0.5) * 0.3,
      reverb: 1.2,
      character: 'glass',
    });
    this.playSleighShimmer(0.03, 0.024, 3);
  }

  /** Synthesizes a fine, bright metallic Christmas handbell ("Christkind-Glöckchen") ringing on the branch */
  private playTinySilverBell(pan: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const baseNow = ctx.currentTime;
    // Slight natural pitch variation per bell ornament (around C7 / D7 for a fine bright tinkle)
    const baseFreq = 2093.0 * (0.97 + Math.random() * 0.08);
    // Classic metallic bell overtone ratios (fundamental, octave, metallic tierce/fifth, bright shimmer)
    const partials: Array<{ ratio: number; gain: number; decay: number }> = [
      { ratio: 1.0, gain: 0.56, decay: 1.45 },
      { ratio: 2.0, gain: 0.34, decay: 0.88 },
      { ratio: 2.756, gain: 0.24, decay: 0.52 },
      { ratio: 4.07, gain: 0.14, decay: 0.3 },
      { ratio: 5.404, gain: 0.075, decay: 0.16 },
    ];

    // Natural 3-strike swinging tinkle (initial hang + two gentle swing clinks)
    const strikes = [
      { delay: 0.0, velocity: 0.105, freqMult: 1.0 },
      { delay: 0.082, velocity: 0.078, freqMult: 1.004 },
      { delay: 0.175, velocity: 0.052, freqMult: 0.997 },
    ];

    const bellBus = ctx.createGain();
    bellBus.gain.setValueAtTime(1, baseNow);
    this.routeToStage(ctx, bellBus, pan, 1.35, 1.95);

    for (const strike of strikes) {
      const t0 = baseNow + strike.delay;
      for (const p of partials) {
        const freq = baseFreq * strike.freqMult * p.ratio;
        if (freq > 15500) continue;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);

        const g = ctx.createGain();
        const peak = strike.velocity * p.gain;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay);

        osc.connect(g);
        g.connect(bellBus);
        osc.start(t0);
        osc.stop(t0 + p.decay + 0.04);
      }

      // Crisp tiny metallic clapper-impact ping
      const pingSrc = ctx.createBufferSource();
      pingSrc.buffer = this.getNoiseBuffer(ctx);
      const pingFilter = ctx.createBiquadFilter();
      pingFilter.type = 'bandpass';
      pingFilter.frequency.setValueAtTime(6200, t0);
      pingFilter.Q.setValueAtTime(5.5, t0);
      const pingGain = ctx.createGain();
      pingGain.gain.setValueAtTime(0.0001, t0);
      pingGain.gain.linearRampToValueAtTime(strike.velocity * 0.22, t0 + 0.0015);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.022);

      pingSrc.connect(pingFilter);
      pingFilter.connect(pingGain);
      pingGain.connect(bellBus);
      pingSrc.start(t0);
      pingSrc.stop(t0 + 0.03);
    }
  }

  /** Delicate festive chimes when hanging stars, bells (synthesized silver bell), hearts & candy canes */
  public playCharmPlace(variant: 'star' | 'bell' | 'heart' | 'candycane'): void {
    const pan = (Math.random() - 0.5) * 0.3;
    if (variant === 'bell') {
      this.playTinySilverBell(pan);
    } else if (variant === 'star') {
      this.playSoftRustle(0.038, 0.14, 2800);
      [1318.51, 1567.98].forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: i * 0.048,
          gainPeak: 0.062,
          duration: 1.8,
          brightness: 1.18,
          pan: pan + i * 0.07,
          reverb: 1.3,
          character: 'chime',
        });
      });
    } else if (variant === 'heart') {
      this.playSoftRustle(0.042, 0.16, 1900);
      [880.0, 1108.73].forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: i * 0.052,
          gainPeak: 0.065,
          duration: 1.85,
          brightness: 1.0,
          pan: pan + i * 0.06,
          reverb: 1.25,
          character: 'celesta',
        });
      });
    } else {
      // Candy cane: crisp playful high glass tinkle
      this.playSoftRustle(0.045, 0.15, 2400);
      [987.77, 1318.51].forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: i * 0.045,
          gainPeak: 0.064,
          duration: 1.55,
          brightness: 1.12,
          pan: pan + i * 0.08,
          reverb: 1.18,
          character: 'glass',
        });
      });
    }
  }

  /** Gentle evergreen branch rustle + cozy winter bell accent for nature ornaments */
  public playNaturePlace(variant: 'pinecone' | 'berries' | 'apple' | 'acorn'): void {
    const isBright = variant === 'berries' || variant === 'apple';
    this.playSoftRustle(0.065, 0.19, isBright ? 2400 : 1450);
    const freqMap: Record<'pinecone' | 'berries' | 'apple' | 'acorn', number> = {
      pinecone: 659.25,
      berries: 1174.66,
      apple: 880.0,
      acorn: 783.99,
    };
    this.playChristmasBell(freqMap[variant], {
      startOffset: 0.022,
      gainPeak: 0.064,
      duration: isBright ? 1.55 : 1.75,
      brightness: isBright ? 1.08 : 0.84,
      pan: (Math.random() - 0.5) * 0.3,
      reverb: 1.12,
      character: variant === 'berries' ? 'glass' : 'celesta',
    });
  }

  /** Plays the assigned MP3 clip when hanging a snowman, teddy bear, or gnome figurine */
  public playFigurePlace(variant: 'snowman' | 'bear' | 'gnome'): void {
    const pan = (Math.random() - 0.5) * 0.28;
    this.playOrnamentClip(variant, pan);
  }

  /** Flowing festive chime & sleigh-bell cascade when cycling garlands */
  public playGarlandCycle(active: boolean): void {
    if (active) {
      const notes = [523.25, 659.25, 783.99, 987.77, 1318.51];
      notes.forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: i * 0.055,
          gainPeak: 0.072,
          duration: 2.1,
          brightness: 1.06,
          pan: -0.35 + i * 0.18,
          reverb: 1.3,
          character: 'chime',
        });
      });
      this.playSleighShimmer(0.05, 0.034, 6);
      this.playSoftRustle(0.038, 0.26, 3000);
    } else {
      this.playSoftRustle(0.048, 0.22, 1550);
      this.playChristmasBell(659.25, {
        gainPeak: 0.055,
        duration: 1.3,
        brightness: 0.78,
        reverb: 1.0,
        character: 'celesta',
      });
    }
  }

  /** Cozy wrapping paper rustle + warm festive bell interval when placing a gift */
  public playGiftPlace(): void {
    this.playSoftRustle(0.072, 0.23, 1850);
    const pairs: Array<[number, number]> = [
      [523.25, 783.99],
      [587.33, 880.0],
      [659.25, 987.77],
    ];
    const [low, high] = pairs[Math.floor(Math.random() * pairs.length)];
    this.playChristmasBell(low, {
      startOffset: 0.03,
      gainPeak: 0.078,
      duration: 1.9,
      brightness: 0.88,
      pan: -0.15,
      reverb: 1.15,
      character: 'chime',
    });
    this.playChristmasBell(high, {
      startOffset: 0.075,
      gainPeak: 0.055,
      duration: 1.7,
      brightness: 0.96,
      pan: 0.18,
      reverb: 1.25,
      character: 'celesta',
    });
  }

  /** Warm heirloom music-box & cathedral bell flourish when opening the personal Christmas letter */
  public playOpenLetter(): void {
    this.playSoftRustle(0.042, 0.24, 2400);
    const chord = [523.25, 783.99, 987.77, 1174.66, 1318.51];
    chord.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: i * 0.09,
        gainPeak: 0.09,
        duration: 3.0,
        brightness: 0.98,
        pan: -0.3 + i * 0.15,
        reverb: 1.45,
        character: i === 0 ? 'chime' : 'celesta',
      });
    });
    this.playSleighShimmer(0.16, 0.022, 4);
  }

  /** Serene Christmas Eve bell chord welcoming the user when opening the greeting card */
  private playWelcomeChord(): void {
    const chord = [523.25, 659.25, 783.99, 1174.66];
    chord.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: i * 0.105,
        gainPeak: 0.088,
        duration: 3.1,
        brightness: 0.94,
        pan: -0.28 + i * 0.19,
        reverb: 1.4,
        character: 'chime',
      });
    });
  }

  /**
   * Magical winter breeze, crystal sparkle, or ethereal Northern Lights shimmer
   * when cycling the crescent moon: light-snow -> heavy-snow -> aurora.
   */
  public playMoonSnowToggle(mode: 'light-snow' | 'heavy-snow' | 'aurora'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const intensifying = mode === 'heavy-snow';

    if (mode === 'aurora') {
      // Ethereal Northern Lights harmonic shimmer + gentle choir swell
      const auroraChoir = [392.0, 493.88, 587.33, 739.99];
      auroraChoir.forEach((freq, i) => {
        this.playAngelicChoirVoice(freq, {
          startOffset: 0.04 + i * 0.05,
          gainPeak: 0.038,
          duration: 2.8,
          pan: -0.4 + i * 0.27,
        });
      });
      const auroraCrystals = [1174.66, 1479.98, 1760.0, 2349.32, 2959.96];
      auroraCrystals.forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: 0.06 + i * 0.09,
          gainPeak: 0.042 - i * 0.003,
          duration: 2.2,
          brightness: 1.22,
          pan: -0.45 + i * 0.22,
          reverb: 1.75,
          character: 'glass',
        });
      });
      return;
    }

    // 1. Soft, silky winter wind breeze swell
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.getNoiseBuffer(ctx);
    windSrc.loop = true;

    const windBand = ctx.createBiquadFilter();
    windBand.type = 'bandpass';
    windBand.Q.setValueAtTime(intensifying ? 1.8 : 1.5, now);

    const windLowpass = ctx.createBiquadFilter();
    windLowpass.type = 'lowpass';
    windLowpass.frequency.setValueAtTime(intensifying ? 2800 : 1900, now);

    const windGain = ctx.createGain();
    const windDur = intensifying ? 1.65 : 1.3;

    if (intensifying) {
      windBand.frequency.setValueAtTime(380, now);
      windBand.frequency.exponentialRampToValueAtTime(1280, now + 0.55);
      windBand.frequency.exponentialRampToValueAtTime(620, now + windDur);

      windGain.gain.setValueAtTime(0.0001, now);
      windGain.gain.linearRampToValueAtTime(0.072, now + 0.34);
      windGain.gain.exponentialRampToValueAtTime(0.032, now + 0.92);
      windGain.gain.exponentialRampToValueAtTime(0.0001, now + windDur);
    } else {
      windBand.frequency.setValueAtTime(900, now);
      windBand.frequency.exponentialRampToValueAtTime(310, now + windDur);

      windGain.gain.setValueAtTime(0.0001, now);
      windGain.gain.linearRampToValueAtTime(0.052, now + 0.22);
      windGain.gain.exponentialRampToValueAtTime(0.0001, now + windDur);
    }

    windSrc.connect(windBand);
    windBand.connect(windLowpass);
    windLowpass.connect(windGain);
    this.routeToStage(ctx, windGain, intensifying ? -0.18 : 0.12, 1.35, windDur + 0.12);

    windSrc.start(now);
    windSrc.stop(now + windDur + 0.08);

    // 2. Delicate icy crystal sparkle (ascending shimmer when intensifying, serene descent when calming)
    if (intensifying) {
      const crystals = [1567.98, 1975.53, 2349.32, 2637.02, 3135.96];
      crystals.forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: 0.04 + i * 0.068,
          gainPeak: 0.042 - i * 0.003,
          duration: 1.85 - i * 0.1,
          brightness: 1.25,
          pan: -0.38 + i * 0.19,
          reverb: 1.55,
          character: 'glass',
        });
      });
      this.playSleighShimmer(0.14, 0.028, 6);
    } else {
      const crystals = [2349.32, 1975.53, 1567.98];
      crystals.forEach((freq, i) => {
        this.playChristmasBell(freq, {
          startOffset: 0.03 + i * 0.11,
          gainPeak: 0.036,
          duration: 1.65,
          brightness: 0.92,
          pan: 0.22 - i * 0.22,
          reverb: 1.45,
          character: 'glass',
        });
      });
    }
  }

  /** Enchanting ascending celestial harp glissando when catching a golden shooting star */
  public playShootingStarWish(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    // Luminous Lydian-major harp cascade (C5 -> D5 -> E5 -> G5 -> B5 -> D6 -> G6 -> B6)
    const harpNotes = [523.25, 587.33, 659.25, 783.99, 987.77, 1174.66, 1567.98, 1975.53];
    harpNotes.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: i * 0.046,
        gainPeak: 0.064 - i * 0.003,
        duration: 2.3 - i * 0.1,
        brightness: 1.16,
        pan: -0.45 + (i / (harpNotes.length - 1)) * 0.9,
        reverb: 1.65,
        character: i >= 5 ? 'glass' : 'celesta',
      });
    });
    this.playSleighShimmer(0.16, 0.024, 5);
  }

  /** Radiant festive cathedral bell fanfare when all 12 candles and the star are illuminated */
  public playAllLightsFinale(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const cascade = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98, 2093.0];
    cascade.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: 0.04 + i * 0.075,
        gainPeak: 0.078 - i * 0.003,
        duration: 3.1 - i * 0.12,
        brightness: 1.12,
        pan: -0.5 + (i / (cascade.length - 1)) * 1.0,
        reverb: 1.75,
        character: i < 4 ? 'chime' : 'celesta',
      });
    });
    this.playSleighShimmer(0.28, 0.036, 7);
  }

  /** Plays the uploaded "Halleluja" choir clip at 30% volume when 3+ angels grace the tree */
  public playGrandAngelChoir(): void {
    const ctx = this.ensureContext();
    this.hallelujahPlayToken += 1;
    const token = this.hallelujahPlayToken;
    this.stopActiveHallelujahVoiceImmediate();

    if (ctx && this.hallelujahBuffer) {
      this.playHallelujahBuffer(ctx, this.hallelujahBuffer, token);
      return;
    }

    if (ctx) {
      void this.preloadHallelujah().then((decoded) => {
        if (this.hallelujahPlayToken !== token) return;
        if (decoded && this.ctx) {
          this.stopActiveHallelujahVoiceImmediate();
          this.playHallelujahBuffer(this.ctx, decoded, token);
        } else {
          this.playHallelujahAudioFallback(token);
        }
      });
      return;
    }

    this.playHallelujahAudioFallback(token);
  }

  /** Distant festive silver sleigh bells sweeping gently from left to right across the night sky */
  public playSleighFlyby(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    // 7 gentle rhythmic trotting sleigh-bell bursts panning across the stereo sky
    const steps = 7;
    for (let s = 0; s < steps; s++) {
      const start = 0.08 + s * 0.42;
      const u = s / (steps - 1);
      const pan = -0.68 + u * 1.36;
      const arc = Math.sin(Math.PI * (0.15 + u * 0.7)); // swell louder near center moon
      const baseGain = 0.018 + arc * 0.022;

      // Triple silver jingle cluster per reindeer stride
      const freqs = [2637.02, 3135.96, 3951.07];
      freqs.forEach((f, idx) => {
        this.playChristmasBell(f + (Math.random() - 0.5) * 45, {
          startOffset: start + idx * 0.028,
          gainPeak: baseGain * (1 - idx * 0.18),
          duration: 0.75 + Math.random() * 0.25,
          brightness: 1.35,
          pan,
          reverb: 1.6,
          character: 'glass',
        });
      });
    }

    // Soft nocturnal winter breeze gliding with the sleigh
    const now = ctx.currentTime;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.getNoiseBuffer(ctx);
    windSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1080, now + 1.4);
    filter.frequency.exponentialRampToValueAtTime(420, now + 3.2);
    filter.Q.setValueAtTime(1.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.042, now + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    windSrc.connect(filter);
    filter.connect(gain);
    this.routeToStage(ctx, gain, 0, 1.5, 3.35);
    windSrc.start(now);
    windSrc.stop(now + 3.3);
  }

  /**
   * Evergreen pine-branch rustling pulses when shaking the tree,
   * plus delicate twinkling glass-ornament chimes when decorations tumble down.
   */
  public playTreeShake(hasOrnaments: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    // 5 rhythmic pine-branch swoosh bursts decaying naturally across the vigorous shake phase
    const burstOffsets = [0, 0.22, 0.48, 0.78, 1.15];
    burstOffsets.forEach((offset, idx) => {
      const t0 = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 + (idx % 2) * 320, t0);
      bp.frequency.exponentialRampToValueAtTime(640, t0 + 0.28);
      bp.Q.setValueAtTime(0.95, t0);

      const peak = 0.088 * Math.pow(0.76, idx);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);

      src.connect(bp);
      bp.connect(gain);
      this.routeToStage(ctx, gain, idx % 2 === 0 ? -0.22 : 0.22, 0.35, offset + 0.36);

      src.start(t0);
      src.stop(t0 + 0.33);
    });

    if (hasOrnaments) {
      // Playful descending glassy ornament clinks as decorations shake loose & land in the snow
      const clinks = [1567.98, 1318.51, 1174.66, 987.77, 1046.5, 880.0];
      clinks.forEach((freq, i) => {
        this.playChristmasBell(freq * (0.97 + Math.random() * 0.06), {
          startOffset: 0.14 + i * 0.12 + Math.random() * 0.04,
          gainPeak: 0.044 - i * 0.003,
          duration: 0.75,
          brightness: 1.18,
          pan: -0.45 + (i / (clinks.length - 1)) * 0.9,
          reverb: 0.9,
          character: 'glass',
        });
      });
      this.playSleighShimmer(0.12, 0.026, 6);
    }
  }

  /**
   * Cute, warm cartoon tractor chug-chug engine panning right-to-left across the snow
   * with a friendly two-tone elf "meep-meep!" horn on entry.
   */
  public playBulldozerDrive(delaySec: number, durationSec: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const clampedDur = Math.max(1.8, Math.min(5.2, durationSec));
    const tStart = ctx.currentTime + Math.max(0, delaySec);
    const tEnd = tStart + clampedDur;

    // 1. Friendly tractor "chug-chug" engine panning smoothly from right (+0.6) to left (-0.6)
    const engineOut = ctx.createGain();
    engineOut.gain.setValueAtTime(0.0001, tStart);
    engineOut.gain.linearRampToValueAtTime(0.11, tStart + 0.35);
    engineOut.gain.setValueAtTime(0.105, Math.max(tStart + 0.4, tEnd - 0.55));
    engineOut.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(340, tStart);
    engineFilter.Q.setValueAtTime(2.1, tStart);

    // Rhythmic chug-chug amplitude modulation (~9.5 Hz cute diesel/tractor putter)
    const chugAmp = ctx.createGain();
    chugAmp.gain.setValueAtTime(0.68, tStart);
    const chugLfo = ctx.createOscillator();
    const chugLfoDepth = ctx.createGain();
    chugLfo.type = 'sine';
    chugLfo.frequency.setValueAtTime(9.6, tStart);
    chugLfoDepth.gain.setValueAtTime(0.32, tStart);
    chugLfo.connect(chugLfoDepth);
    chugLfoDepth.connect(chugAmp.gain);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.setValueAtTime(64, tStart);
    oscMain.frequency.linearRampToValueAtTime(72, tStart + clampedDur * 0.45);
    oscMain.frequency.linearRampToValueAtTime(62, tEnd);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(33, tStart);
    oscSub.frequency.linearRampToValueAtTime(36, tStart + clampedDur * 0.45);
    oscSub.frequency.linearRampToValueAtTime(31, tEnd);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.65, tStart);

    oscMain.connect(engineFilter);
    oscSub.connect(subGain);
    subGain.connect(engineFilter);
    engineFilter.connect(chugAmp);

    // 1b. Parallel mid-range engine body & mechanical diesel chug (450–1600 Hz)
    //     so the tractor sounds clearly audible on small smartphone speakers
    //     while leaving the warm low-frequency rumble completely unchanged.
    const oscMid = ctx.createOscillator();
    oscMid.type = 'sawtooth';
    oscMid.frequency.setValueAtTime(192, tStart);
    oscMid.frequency.linearRampToValueAtTime(216, tStart + clampedDur * 0.45);
    oscMid.frequency.linearRampToValueAtTime(186, tEnd);

    const midBand = ctx.createBiquadFilter();
    midBand.type = 'bandpass';
    midBand.frequency.setValueAtTime(720, tStart);
    midBand.frequency.linearRampToValueAtTime(840, tStart + clampedDur * 0.45);
    midBand.frequency.linearRampToValueAtTime(690, tEnd);
    midBand.Q.setValueAtTime(1.45, tStart);

    const midToneGain = ctx.createGain();
    midToneGain.gain.setValueAtTime(0.46, tStart);

    oscMid.connect(midBand);
    midBand.connect(midToneGain);
    midToneGain.connect(chugAmp);

    // Subtle rhythmic exhaust puff / piston rattle in the upper-mid range
    const clatterSrc = ctx.createBufferSource();
    clatterSrc.buffer = this.getNoiseBuffer(ctx);
    clatterSrc.loop = true;

    const clatterBand = ctx.createBiquadFilter();
    clatterBand.type = 'bandpass';
    clatterBand.frequency.setValueAtTime(980, tStart);
    clatterBand.frequency.linearRampToValueAtTime(1120, tStart + clampedDur * 0.45);
    clatterBand.frequency.linearRampToValueAtTime(940, tEnd);
    clatterBand.Q.setValueAtTime(1.85, tStart);

    const clatterGain = ctx.createGain();
    clatterGain.gain.setValueAtTime(0.24, tStart);

    clatterSrc.connect(clatterBand);
    clatterBand.connect(clatterGain);
    clatterGain.connect(chugAmp);

    chugAmp.connect(engineOut);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(0.62, tStart);
      panner.pan.linearRampToValueAtTime(-0.62, tEnd);
      engineOut.connect(panner);
      this.routeToStage(ctx, panner, 0, 0.18, delaySec + clampedDur + 0.2);
    } else {
      this.routeToStage(ctx, engineOut, 0, 0.18, delaySec + clampedDur + 0.2);
    }

    oscMain.start(tStart);
    oscSub.start(tStart);
    oscMid.start(tStart);
    clatterSrc.start(tStart);
    chugLfo.start(tStart);
    oscMain.stop(tEnd + 0.05);
    oscSub.stop(tEnd + 0.05);
    oscMid.stop(tEnd + 0.05);
    clatterSrc.stop(tEnd + 0.05);
    chugLfo.stop(tEnd + 0.05);

    // 2. Cheerful playful elf tractor horn ("meep-meep!") as the elf enters from the right
    const hornNotes = [
      { offset: 0.32, dur: 0.13, freq: 523.25 },
      { offset: 0.52, dur: 0.17, freq: 659.25 },
    ];
    for (const h of hornNotes) {
      const ht0 = tStart + h.offset;
      const hOsc1 = ctx.createOscillator();
      const hOsc2 = ctx.createOscillator();
      hOsc1.type = 'triangle';
      hOsc2.type = 'sawtooth';
      hOsc1.frequency.setValueAtTime(h.freq, ht0);
      hOsc2.frequency.setValueAtTime(h.freq * 1.005, ht0);

      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.setValueAtTime(h.freq * 2.1, ht0);
      hFilter.Q.setValueAtTime(1.6, ht0);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, ht0);
      hGain.gain.linearRampToValueAtTime(0.085, ht0 + 0.018);
      hGain.gain.setValueAtTime(0.075, ht0 + h.dur - 0.03);
      hGain.gain.exponentialRampToValueAtTime(0.0001, ht0 + h.dur);

      hOsc1.connect(hFilter);
      hOsc2.connect(hFilter);
      hFilter.connect(hGain);
      this.routeToStage(ctx, hGain, 0.42, 0.45, delaySec + h.offset + h.dur + 0.2);

      hOsc1.start(ht0);
      hOsc2.start(ht0);
      hOsc1.stop(ht0 + h.dur + 0.04);
      hOsc2.stop(ht0 + h.dur + 0.04);
    }
  }

  /** Crackling Christmas-tree fire whoosh & roaring flames (audible on both phone & desktop speakers) */
  public playTreeFireIgnite(): void {
    const ctx = this.ensureContext();
    // Preload the angel restoration choir MP3 early so it is decoded and ready ~19s later
    void this.preloadAngelRestoreChoir();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const totalDur = 8.4;

    // 1. Warm roaring flame body (low-mid bandpass noise)
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = this.getNoiseBuffer(ctx);
    roarSrc.loop = true;

    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(420, now);
    roarFilter.frequency.linearRampToValueAtTime(680, now + 1.4);
    roarFilter.frequency.linearRampToValueAtTime(520, now + 5.0);
    roarFilter.frequency.exponentialRampToValueAtTime(280, now + totalDur);
    roarFilter.Q.setValueAtTime(0.85, now);

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.linearRampToValueAtTime(0.14, now + 0.55);
    roarGain.gain.setValueAtTime(0.13, now + 4.8);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    this.routeToStage(ctx, roarGain, 0, 0.35, totalDur + 0.15);
    roarSrc.start(now);
    roarSrc.stop(now + totalDur + 0.05);

    // 2. Crisp mid-high pine-needle crackling pops (clearly audible on small mobile speakers)
    const crackleCount = 26;
    for (let i = 0; i < crackleCount; i++) {
      const offset = 0.08 + (i / crackleCount) * 6.4 + Math.random() * 0.14;
      const t0 = now + offset;
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = this.getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + Math.random() * 1900, t0);
      bp.Q.setValueAtTime(2.8, t0);

      const fade = offset > 4.8 ? Math.max(0.15, 1 - (offset - 4.8) / 3.4) : 1;
      const peak = (0.042 + Math.random() * 0.048) * fade;
      const dur = 0.035 + Math.random() * 0.045;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      popSrc.connect(bp);
      bp.connect(g);
      this.routeToStage(ctx, g, (Math.random() - 0.5) * 0.55, 0.25, offset + dur + 0.1);
      popSrc.start(t0);
      popSrc.stop(t0 + dur + 0.02);
    }
  }

  /** Authentic German fire-brigade Martinshorn ("Tatü-tata!") panning in from the right */
  public playFireTruckSiren(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    // DIN 14610 fourth interval: A4 (440 Hz) -> D5 (587.33 Hz)
    const tones = [440, 587.33, 440, 587.33, 440, 587.33, 440, 587.33, 440, 587.33];
    const stepDur = 0.46;

    tones.forEach((freq, idx) => {
      const t0 = now + idx * stepDur;
      const dur = stepDur * 0.94;
      const progress = idx / (tones.length - 1);
      // Pan smoothly from far right (+0.68) to right-side stand (+0.26)
      const pan = 0.68 - Math.min(1, progress * 1.8) * 0.42;
      // Gentle approach swell then calm down as Santa finishes extinguishing
      const envScale = idx < 2 ? 0.65 + idx * 0.18 : idx >= 8 ? 0.65 : 1.0;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 1.004, t0);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq * 1.9, t0);
      bp.Q.setValueAtTime(1.5, t0);

      const g = ctx.createGain();
      const peak = 0.072 * envScale;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.032);
      g.gain.setValueAtTime(peak * 0.92, t0 + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc1.connect(bp);
      osc2.connect(bp);
      bp.connect(g);
      this.routeToStage(ctx, g, pan, 0.52, idx * stepDur + dur + 0.25);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + dur + 0.03);
      osc2.stop(t0 + dur + 0.03);
    });
  }

  /** Pressurized fire-hose water spray + hot extinguishing steam "Zisch!" */
  public playFireHoseWater(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const dur = 4.25;

    // 1. Steady pressurized water jet whoosh
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = this.getNoiseBuffer(ctx);
    waterSrc.loop = true;

    const waterBand = ctx.createBiquadFilter();
    waterBand.type = 'bandpass';
    waterBand.frequency.setValueAtTime(1650, now);
    waterBand.frequency.linearRampToValueAtTime(2250, now + dur * 0.45);
    waterBand.frequency.linearRampToValueAtTime(1450, now + dur);
    waterBand.Q.setValueAtTime(0.9, now);

    const waterGain = ctx.createGain();
    waterGain.gain.setValueAtTime(0.0001, now);
    waterGain.gain.linearRampToValueAtTime(0.115, now + 0.25);
    waterGain.gain.setValueAtTime(0.105, now + dur - 0.45);
    waterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    waterSrc.connect(waterBand);
    waterBand.connect(waterGain);
    this.routeToStage(ctx, waterGain, 0.14, 0.35, dur + 0.15);
    waterSrc.start(now);
    waterSrc.stop(now + dur + 0.06);

    // 2. Bright hot-flame sizzling steam hiss
    const steamSrc = ctx.createBufferSource();
    steamSrc.buffer = this.getNoiseBuffer(ctx);
    steamSrc.loop = true;

    const steamHp = ctx.createBiquadFilter();
    steamHp.type = 'highpass';
    steamHp.frequency.setValueAtTime(3400, now);

    const steamGain = ctx.createGain();
    steamGain.gain.setValueAtTime(0.0001, now);
    steamGain.gain.linearRampToValueAtTime(0.055, now + 0.45);
    steamGain.gain.exponentialRampToValueAtTime(0.014, now + dur * 0.85);
    steamGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    steamSrc.connect(steamHp);
    steamHp.connect(steamGain);
    this.routeToStage(ctx, steamGain, -0.05, 0.45, dur + 0.15);
    steamSrc.start(now);
    steamSrc.stop(now + dur + 0.06);
  }

  /** Soft intermittent hissing steam & cooling wisps rising from the charred tree over 10 seconds */
  public playCharredSmokeSizzle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const puffs = [0.1, 1.85, 3.9, 6.2, 8.1];
    puffs.forEach((offset, idx) => {
      const t0 = now + offset;
      const dur = 1.15 + (idx % 2) * 0.35;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2950 - idx * 140, t0);
      bp.Q.setValueAtTime(1.6, t0);

      const peak = 0.028 * Math.pow(0.84, idx);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(bp);
      bp.connect(g);
      this.routeToStage(ctx, g, (idx % 2 === 0 ? -1 : 1) * 0.18, 0.45, offset + dur + 0.15);
      src.start(t0);
      src.stop(t0 + dur + 0.04);
    });
  }

  /** Heavenly angel choir clip & shimmering golden wand glissando restoring the fresh green tree */
  public playAngelTreeRestoreMagic(): void {
    // Play the uploaded C-major Angel Choir MP3 as the Christmas Angel conjures the fresh tree
    this.triggerAngelRestoreChoirClip();

    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    // Delicate C-major golden wand sparkle synchronized with the tree restoration sweep (~3.8s after choir start)
    const wandHarp = [523.25, 587.33, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093.0];
    wandHarp.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: 3.8 + i * 0.11,
        gainPeak: 0.031 - i * 0.0014,
        duration: 2.3 - i * 0.09,
        brightness: 1.14,
        pan: -0.45 + (i / (wandHarp.length - 1)) * 0.9,
        reverb: 1.55,
        character: i >= 5 ? 'glass' : 'celesta',
      });
    });

    this.playSleighShimmer(4.0, 0.017, 7);
    this.playSleighShimmer(4.9, 0.014, 6);
  }

  /** Short, warm woody two-note descending "tock-tock" reject cue (marimba/woodblock character) */
  public playWoodReject(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const notes = [
      { offset: 0, freq: 392.0, gain: 0.19, dur: 0.13 }, // G4
      { offset: 0.115, freq: 293.66, gain: 0.2, dur: 0.16 }, // D4
    ];

    for (const n of notes) {
      const t0 = now + n.offset;

      // Hollow rosewood body fundamental
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(n.freq * 1.035, t0);
      bodyOsc.frequency.exponentialRampToValueAtTime(n.freq, t0 + 0.018);

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(1450, t0);
      bodyFilter.Q.setValueAtTime(1.4, t0);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t0);
      bodyGain.gain.linearRampToValueAtTime(n.gain, t0 + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

      bodyOsc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      this.routeToStage(ctx, bodyGain, 0, 0.22, n.offset + n.dur + 0.1);

      bodyOsc.start(t0);
      bodyOsc.stop(t0 + n.dur + 0.02);

      // Characteristic marimba/woodblock ~3x upper partial for crisp mobile-speaker clarity
      const overOsc = ctx.createOscillator();
      overOsc.type = 'sine';
      overOsc.frequency.setValueAtTime(n.freq * 2.98, t0);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.0001, t0);
      overGain.gain.linearRampToValueAtTime(n.gain * 0.34, t0 + 0.003);
      overGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);

      overOsc.connect(overGain);
      this.routeToStage(ctx, overGain, 0, 0.18, n.offset + 0.08);

      overOsc.start(t0);
      overOsc.stop(t0 + 0.055);

      // Short wooden mallet tap transient
      const tapSrc = ctx.createBufferSource();
      tapSrc.buffer = this.getNoiseBuffer(ctx);

      const tapBand = ctx.createBiquadFilter();
      tapBand.type = 'bandpass';
      tapBand.frequency.setValueAtTime(1320, t0);
      tapBand.Q.setValueAtTime(2.6, t0);

      const tapGain = ctx.createGain();
      tapGain.gain.setValueAtTime(0.0001, t0);
      tapGain.gain.linearRampToValueAtTime(0.095, t0 + 0.002);
      tapGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);

      tapSrc.connect(tapBand);
      tapBand.connect(tapGain);
      this.routeToStage(ctx, tapGain, 0, 0.15, n.offset + 0.05);

      tapSrc.start(t0);
      tapSrc.stop(t0 + 0.022);
    }
  }

  /** Crisp snowy crunch + bouncy pop when the cheeky snowman pops up out of the snow */
  public playSnowmanPop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;

    // Crisp packed-snow crunch
    const crunchSrc = ctx.createBufferSource();
    crunchSrc.buffer = this.getNoiseBuffer(ctx);

    const crunchBand = ctx.createBiquadFilter();
    crunchBand.type = 'bandpass';
    crunchBand.frequency.setValueAtTime(1650, now);
    crunchBand.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
    crunchBand.Q.setValueAtTime(1.5, now);

    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.0001, now);
    crunchGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    crunchSrc.connect(crunchBand);
    crunchBand.connect(crunchGain);
    this.routeToStage(ctx, crunchGain, -0.35, 0.2, 0.16);
    crunchSrc.start(now);
    crunchSrc.stop(now + 0.14);

    // Cheerful bouncy upward pop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(250, now + 0.01);
    osc.frequency.exponentialRampToValueAtTime(610, now + 0.13);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.0001, now + 0.01);
    popGain.gain.linearRampToValueAtTime(0.17, now + 0.032);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(popGain);
    this.routeToStage(ctx, popGain, -0.35, 0.28, 0.22);
    osc.start(now + 0.01);
    osc.stop(now + 0.19);
  }

  /** Playful icy air whoosh when the snowman winds up and throws a snowball toward the screen */
  public playSnowballThrow(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;

    // Airy upward sweeping whoosh
    const whooshSrc = ctx.createBufferSource();
    whooshSrc.buffer = this.getNoiseBuffer(ctx);

    const whooshBand = ctx.createBiquadFilter();
    whooshBand.type = 'bandpass';
    whooshBand.frequency.setValueAtTime(480, now + 0.04);
    whooshBand.frequency.exponentialRampToValueAtTime(2150, now + 0.26);
    whooshBand.Q.setValueAtTime(1.8, now + 0.04);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now + 0.04);
    whooshGain.gain.linearRampToValueAtTime(0.16, now + 0.12);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);

    whooshSrc.connect(whooshBand);
    whooshBand.connect(whooshGain);
    this.routeToStage(ctx, whooshGain, -0.25, 0.22, 0.34);
    whooshSrc.start(now + 0.04);
    whooshSrc.stop(now + 0.31);

    // Quick nimble throw flick chirp
    const flick = ctx.createOscillator();
    flick.type = 'triangle';
    flick.frequency.setValueAtTime(410, now + 0.05);
    flick.frequency.exponentialRampToValueAtTime(790, now + 0.15);

    const flickGain = ctx.createGain();
    flickGain.gain.setValueAtTime(0.0001, now + 0.05);
    flickGain.gain.linearRampToValueAtTime(0.09, now + 0.075);
    flickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);

    flick.connect(flickGain);
    this.routeToStage(ctx, flickGain, -0.25, 0.2, 0.2);
    flick.start(now + 0.05);
    flick.stop(now + 0.18);
  }

  /** Soft fluffy wet-snow PLOPP on the viewport glass + tiny cheeky 2-note giggle chime */
  public playSnowballSplat(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;

    // 1. Soft muffled glass thump ("Plopp!")
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(162, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.12);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.24, now + 0.009);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

    thump.connect(thumpGain);
    this.routeToStage(ctx, thumpGain, 0, 0.16, 0.18);
    thump.start(now);
    thump.stop(now + 0.16);

    // 2. Fluffy snow splatter puff
    const splatSrc = ctx.createBufferSource();
    splatSrc.buffer = this.getNoiseBuffer(ctx);

    const splatBand = ctx.createBiquadFilter();
    splatBand.type = 'bandpass';
    splatBand.frequency.setValueAtTime(1380, now);
    splatBand.frequency.exponentialRampToValueAtTime(2650, now + 0.11);
    splatBand.Q.setValueAtTime(0.95, now);

    const splatGain = ctx.createGain();
    splatGain.gain.setValueAtTime(0.0001, now);
    splatGain.gain.linearRampToValueAtTime(0.21, now + 0.012);
    splatGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.185);

    splatSrc.connect(splatBand);
    splatBand.connect(splatGain);
    this.routeToStage(ctx, splatGain, 0, 0.22, 0.22);
    splatSrc.start(now);
    splatSrc.stop(now + 0.2);

    // 3. Tiny cheeky 2-note giggle sparkle (E5 -> A5)
    const giggleNotes = [
      { freq: 659.25, offset: 0.095, gain: 0.075 },
      { freq: 880.0, offset: 0.185, gain: 0.085 },
    ];
    for (const g of giggleNotes) {
      const t0 = now + g.offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(g.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(g.freq * 1.045, t0 + 0.09);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(g.gain, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);

      osc.connect(env);
      this.routeToStage(ctx, env, -0.2, 0.32, g.offset + 0.18);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    }
  }

  /** Playful lid-pop + sparkling crystalline star-rain celesta cascade for Santa's wiggle gift */
  public playSantaGiftPop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;

    // 1. Cheerful springy box-lid pop
    const popOsc = ctx.createOscillator();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(220, now);
    popOsc.frequency.exponentialRampToValueAtTime(640, now + 0.11);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.0001, now);
    popGain.gain.linearRampToValueAtTime(0.2, now + 0.014);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    popOsc.connect(popGain);
    this.routeToStage(ctx, popGain, 0, 0.28, 0.22);
    popOsc.start(now);
    popOsc.stop(now + 0.17);

    // 2. Joyful cascading star-rain celesta arpeggio across the stereo field
    const starNotes = [1046.5, 1318.51, 1567.98, 1975.53, 2093.0, 2637.02, 3135.96];
    const pans = [-0.48, -0.32, -0.14, 0.04, 0.2, 0.36, 0.5];
    starNotes.forEach((freq, i) => {
      this.playChristmasBell(freq, {
        startOffset: 0.045 + i * 0.068,
        gainPeak: 0.095 - i * 0.006,
        duration: 1.55 + i * 0.12,
        brightness: 1.25,
        pan: pans[i],
        reverb: 1.45,
        character: i % 2 === 0 ? 'celesta' : 'chime',
      });
    });

    // 3. Delicate fairy-dust shimmer tail
    this.playSleighShimmer(0.18, 0.032, 6);
  }

  private playSoftRustle(gainPeak: number, duration: number, centerFreq: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.reverbSend) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(0.85, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.028);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeToStage(ctx, gain, 0, 0.25, duration + 0.1);

    src.start(now);
    src.stop(now + duration + 0.05);
  }
}

export const soundEngine = new ChristmasSoundEngine();
