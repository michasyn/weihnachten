import { BACKGROUND_MUSIC_SRC } from '../greetingConfig';

/**
 * Web Audio API Sound Engine + Background Music Controller
 * - Loads ./music.mp3 as a seamless loop with gentle fade-in on first user tap
 * - Synthesizes warm, crystalline Celesta chimes, candle puffs, star arpeggio,
 *   and subtle holiday ornament sounds without requiring additional audio files.
 */
class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private musicFadeRaf: number | null = null;
  private musicVolume = 0;
  private readonly targetMusicVolume = 0.42;
  private muted = false;
  private musicStarted = false;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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

    if (this.musicStarted) return;
    this.musicStarted = true;

    try {
      const audio = new Audio(BACKGROUND_MUSIC_SRC);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      this.musicEl = audio;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!this.muted) {
              this.fadeMusicTo(this.targetMusicVolume, 2600);
            }
          })
          .catch(() => {
            // Gracefully ignore if ./music.mp3 is not yet placed in public/ or autoplay blocked
          });
      }
    } catch {
      // Ignore audio element errors gracefully
    }
  }

  private fadeMusicTo(target: number, durationMs: number): void {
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
      this.musicVolume = startVol + (target - startVol) * eased;
      try {
        this.musicEl.volume = Math.max(0, Math.min(1, this.musicVolume));
      } catch {
        // Some mobile browsers treat volume as read-only; mute property still handles silence
      }
      if (t < 1) {
        this.musicFadeRaf = requestAnimationFrame(step);
      } else {
        this.musicFadeRaf = null;
      }
    };

    this.musicFadeRaf = requestAnimationFrame(step);
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.9, now, 0.04);
    }

    if (this.musicEl) {
      this.musicEl.muted = mute;
      if (mute) {
        this.fadeMusicTo(0, 260);
      } else {
        if (this.musicEl.paused && this.musicStarted) {
          this.musicEl.play().catch(() => {});
        }
        this.fadeMusicTo(this.targetMusicVolume, 700);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Warm crystalline Celesta / glockenspiel tone
   */
  private playCelestaTone(
    freq: number,
    startOffset = 0,
    gainPeak = 0.18,
    duration = 1.65
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + startOffset;

    // Gentle lowpass filter for warm bell character
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(9500, freq * 6.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(1200, freq * 2.1), now + duration * 0.7);
    filter.connect(this.masterGain);

    // Fundamental (warm pure sine)
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc1.connect(g1);
    g1.connect(filter);
    osc1.start(now);
    osc1.stop(now + duration + 0.05);

    // 2nd harmonic (soft body shimmer)
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(gainPeak * 0.24, now + 0.009);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);
    osc2.connect(g2);
    g2.connect(filter);
    osc2.start(now);
    osc2.stop(now + duration * 0.6);

    // 4th harmonic (delicate celesta strike chime)
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4, now);
    g3.gain.setValueAtTime(0.0001, now);
    g3.gain.linearRampToValueAtTime(gainPeak * 0.09, now + 0.005);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc3.connect(g3);
    g3.connect(filter);
    osc3.start(now);
    osc3.stop(now + 0.28);
  }

  /** Light candle with its assigned C-major frequency */
  public playCandleLight(freq: number): void {
    this.playCelestaTone(freq, 0, 0.2, 1.85);
    // Tiny subtle sparkle fifth very quietly above
    this.playCelestaTone(freq * 1.5, 0.025, 0.032, 0.65);
  }

  /** Soft airy puff when blowing out a candle */
  public playCandleBlowOut(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.setValueAtTime(1.4, now);
    bandpass.frequency.setValueAtTime(1050, now);
    bandpass.frequency.exponentialRampToValueAtTime(340, now + 0.32);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(220, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    src.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.4);
  }

  /** Shimmering C-major arpeggio when lighting the treetop star */
  public playStarToggle(lit: boolean): void {
    if (lit) {
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
      notes.forEach((freq, i) => {
        this.playCelestaTone(freq, i * 0.068, 0.135 - i * 0.006, 2.2 - i * 0.08);
      });
    } else {
      // Soft dimming descent
      this.playCelestaTone(783.99, 0, 0.09, 0.75);
      this.playCelestaTone(523.25, 0.09, 0.08, 0.95);
    }
  }

  /** Delicate glass chime when hanging a bauble */
  public playBaublePlace(): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    this.playCelestaTone(freq * 1.5, 0, 0.1, 0.85);
    this.playCelestaTone(freq, 0.015, 0.075, 0.9);
  }

  /** Ethereal harp accent when placing an angel */
  public playAngelPlace(): void {
    this.playCelestaTone(659.25, 0, 0.085, 1.2);
    this.playCelestaTone(783.99, 0.045, 0.085, 1.3);
    this.playCelestaTone(1046.5, 0.09, 0.095, 1.45);
  }

  /** Soft silk rustle + warm bell accent when placing a bow */
  public playBowPlace(): void {
    this.playSoftRustle(0.065, 0.18, 2200);
    this.playCelestaTone(880.0, 0.02, 0.075, 0.75);
  }

  /** Gentle evergreen branch rustle + cozy C-major accent when placing pinecones or berries */
  public playNaturePlace(isBerry: boolean): void {
    this.playSoftRustle(0.075, 0.16, isBerry ? 2600 : 1550);
    const freq = isBerry ? 1046.5 : 659.25;
    this.playCelestaTone(freq, 0.018, 0.072, 0.8);
  }

  /** Flowing cascade when cycling garlands */
  public playGarlandCycle(active: boolean): void {
    if (active) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((freq, i) => {
        this.playCelestaTone(freq, i * 0.042, 0.085, 1.05);
      });
      this.playSoftRustle(0.045, 0.25, 3200);
    } else {
      this.playSoftRustle(0.055, 0.2, 1600);
      this.playCelestaTone(659.25, 0, 0.06, 0.65);
    }
  }

  /** Cozy wrapping paper rustle + warm chime when placing a gift */
  public playGiftPlace(): void {
    this.playSoftRustle(0.08, 0.22, 1850);
    const notes = [523.25, 659.25, 783.99];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    this.playCelestaTone(freq, 0.035, 0.095, 0.95);
  }

  /** Warm music-box flourish when opening the personal Christmas letter */
  public playOpenLetter(): void {
    this.playSoftRustle(0.05, 0.24, 2400);
    const chord = [523.25, 659.25, 783.99, 1174.66];
    chord.forEach((freq, i) => {
      this.playCelestaTone(freq, i * 0.075, 0.11, 2.0);
    });
  }

  /** Gentle welcome chord when opening the card */
  private playWelcomeChord(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      this.playCelestaTone(freq, i * 0.085, 0.1, 2.2);
    });
  }

  private playSoftRustle(gainPeak: number, duration: number, centerFreq: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + duration + 0.04);
  }
}

export const soundEngine = new ChristmasSoundEngine();
