import { pianoSynth } from './pianoSynthesizer';

export interface MetronomeState {
  isPlaying: boolean;
  bpm: number;
  beatsPerMeasure: 3 | 4;
  currentBeat: number; // 0-indexed active beat (0 = downbeat accent)
}

const MIN_BPM = 40;
const MAX_BPM = 180;

/**
 * Global Acoustic Woodblock Metronome Engine
 * Synthesizes warm, natural wooden percussion (two-layer woodblock resonance + soft mallet click)
 * sharing pianoSynth's AudioContext so it never sounds like a harsh electronic beep.
 */
class GlobalMetronomeEngine {
  private isPlaying = false;
  private bpm = 80;
  private beatsPerMeasure: 3 | 4 = 4;
  private currentBeat = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextTickAtMs = 0;
  private listeners: Set<(s: MetronomeState) => void> = new Set();

  public getState(): MetronomeState {
    return {
      isPlaying: this.isPlaying,
      bpm: this.bpm,
      beatsPerMeasure: this.beatsPerMeasure,
      currentBeat: this.currentBeat,
    };
  }

  public subscribe(fn: (s: MetronomeState) => void): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentBeat = 0;
    pianoSynth.resume().catch(() => {});

    this.nextTickAtMs = performance.now();
    this.fireBeatAndSchedule();
  }

  public stop(): void {
    if (!this.isPlaying && this.timer === null) return;
    this.isPlaying = false;
    this.currentBeat = 0;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.notify();
  }

  public toggle(): void {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
  }

  public setBpm(bpm: number): void {
    const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));
    if (clamped === this.bpm) return;
    this.bpm = clamped;

    if (this.isPlaying) {
      // Reschedule cleanly from now without double-triggering
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      const intervalMs = (60 / this.bpm) * 1000;
      this.nextTickAtMs = performance.now() + intervalMs;
      this.timer = setTimeout(() => this.fireBeatAndSchedule(), intervalMs);
    }

    this.notify();
  }

  public setBeatsPerMeasure(beats: 3 | 4): void {
    if (beats === this.beatsPerMeasure) return;
    this.beatsPerMeasure = beats;
    if (this.currentBeat >= beats) {
      this.currentBeat = 0;
    }
    this.notify();
  }

  private fireBeatAndSchedule(): void {
    if (!this.isPlaying) return;

    const isAccent = this.currentBeat === 0;
    this.playWoodblockClick(isAccent);
    this.notify();

    const intervalMs = (60 / this.bpm) * 1000;
    this.currentBeat = (this.currentBeat + 1) % this.beatsPerMeasure;

    // Drift-compensated scheduling
    this.nextTickAtMs += intervalMs;
    const now = performance.now();
    const delayMs = Math.max(20, this.nextTickAtMs - now);
    if (now - this.nextTickAtMs > intervalMs) {
      this.nextTickAtMs = now + intervalMs;
    }

    this.timer = setTimeout(() => {
      this.fireBeatAndSchedule();
    }, delayMs);
  }

  /**
   * Warm acoustic woodblock percussion (high crisp wood for downbeat, mellow low wood for off-beats).
   */
  private playWoodblockClick(isAccent: boolean): void {
    try {
      pianoSynth.notifySfx(55);
      const ctx = pianoSynth.getAudioContext();
      const now = ctx.currentTime;

      // Primary hollow wooden resonance body
      const bodyOsc = ctx.createOscillator();
      const bodyFilter = ctx.createBiquadFilter();
      const bodyGain = ctx.createGain();

      bodyOsc.type = 'triangle';
      const baseFreq = isAccent ? 980 : 680;
      bodyOsc.frequency.setValueAtTime(baseFreq * 1.12, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.012);

      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.setValueAtTime(baseFreq * 1.15, now);
      bodyFilter.Q.setValueAtTime(3.2, now);

      const peak = isAccent ? 0.52 : 0.34;
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(peak, now + 0.0025);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (isAccent ? 0.058 : 0.048));

      bodyOsc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(ctx.destination);

      bodyOsc.start(now);
      bodyOsc.stop(now + 0.07);

      // Subtle wooden overtone ring (hollow cavity harmonic)
      const rimOsc = ctx.createOscillator();
      const rimGain = ctx.createGain();
      rimOsc.type = 'sine';
      rimOsc.frequency.setValueAtTime(isAccent ? 1860 : 1290, now);
      rimGain.gain.setValueAtTime(0.0001, now);
      rimGain.gain.linearRampToValueAtTime(isAccent ? 0.16 : 0.09, now + 0.002);
      rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      rimOsc.connect(rimGain);
      rimGain.connect(ctx.destination);
      rimOsc.start(now);
      rimOsc.stop(now + 0.035);

      // Short wooden mallet strike transient (8ms filtered noise burst)
      const noiseLen = Math.floor(ctx.sampleRate * 0.01);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.0025));
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(isAccent ? 2400 : 1650, now);
      noiseFilter.Q.setValueAtTime(2.0, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(isAccent ? 0.24 : 0.15, now);

      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noiseSrc.start(now);
    } catch {
      // Ignore if AudioContext is unavailable
    }
  }
}

const engine = new GlobalMetronomeEngine();

export const globalMetronome = {
  getState: (): MetronomeState => engine.getState(),
  subscribe: (fn: (s: MetronomeState) => void): (() => void) => engine.subscribe(fn),
  toggle: (): void => engine.toggle(),
  start: (): void => engine.start(),
  stop: (): void => engine.stop(),
  setBpm: (bpm: number): void => engine.setBpm(bpm),
  setBeatsPerMeasure: (beats: 3 | 4): void => engine.setBeatsPerMeasure(beats),
};
