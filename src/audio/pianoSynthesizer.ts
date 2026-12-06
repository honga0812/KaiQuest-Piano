import { midiToFrequency } from '../utils/musicMath';
import { pianoSampleLoader, SampleLoadProgress } from './pianoSampleLoader';

export interface TimbreStatus {
  mode: 'sampled' | 'loading' | 'synth';
  loadedCount: number;
  totalCount: number;
}

interface ActiveVoice {
  id: number;
  midiNote: number;
  startedAt: number;
  gain: GainNode;
  filter?: BiquadFilterNode;
  source?: AudioBufferSourceNode;
  oscillators?: OscillatorNode[];
  releaseTimer?: ReturnType<typeof setTimeout>;
  autoStopTimer?: ReturnType<typeof setTimeout>;
  isReleasing: boolean;
}

const MAX_POLYPHONY = 48;
const RELEASE_SECONDS_SAMPLED = 0.22;
const RELEASE_SECONDS_SYNTH = 0.12;
const PEDAL_RELEASE_SECONDS = 0.24;

class PianoSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbDryGain: GainNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;

  private activeVoices: ActiveVoice[] = [];
  private heldKeys: Set<number> = new Set();
  private sustainedNotes: Set<number> = new Set();
  private sustainPedalDown = false;
  private nextVoiceId = 1;
  private isUnlocked = false;
  private timbreListeners: Set<(status: TimbreStatus) => void> = new Set();
  private sampleProgress: SampleLoadProgress = pianoSampleLoader.getProgress();
  private onSfxPlayedCallback: ((durationMs: number) => void) | null = null;

  constructor() {
    this.attachAutoUnlock();
    pianoSampleLoader.subscribe((progress) => {
      this.sampleProgress = progress;
      this.notifyTimbreListeners();
    });
  }

  public setOnSfxPlayed(cb: ((durationMs: number) => void) | null): void {
    this.onSfxPlayedCallback = cb;
  }

  public notifySfx(durationMs = 120): void {
    this.onSfxPlayedCallback?.(durationMs);
  }

  private attachAutoUnlock(): void {
    if (typeof window === 'undefined') return;

    const unlock = () => {
      this.resume().catch(() => {});
      if (!this.isUnlocked) {
        this.playSilentUnlockBuffer();
      }
      // Kick off background sample preloading on first user gesture if still idle
      if (this.sampleProgress.status === 'idle') {
        this.preloadSamples().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });

    // Recover from iPadOS/iOS AudioContext 'interrupted' state when returning to app
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.ctx) {
        const state = this.ctx.state as string;
        if (state === 'suspended' || state === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
      }
    });
  }

  private playSilentUnlockBuffer(): void {
    try {
      const ctx = this.getAudioContext();
      const silentBuffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silentBuffer;
      src.connect(ctx.destination);
      src.start(0);
      this.isUnlocked = true;
    } catch {
      // Ignore if AudioContext not yet allowed
    }
  }

  public async resume(): Promise<void> {
    const ctx = this.getAudioContext();
    const state = ctx.state as string;
    if (ctx && (state === 'suspended' || state === 'interrupted')) {
      try {
        await ctx.resume();
      } catch (err) {
        console.warn('AudioContext resume error:', err);
      }
    }
  }

  public getAudioContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.setupAudioGraph(this.ctx);

      this.ctx.onstatechange = () => {
        if (this.ctx && (this.ctx.state as string) === 'interrupted') {
          // Will resume automatically on next gesture or visibilitychange
        }
      };
    }

    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private setupAudioGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.88, ctx.currentTime);

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    this.compressor.knee.setValueAtTime(18, ctx.currentTime);
    this.compressor.ratio.setValueAtTime(4, ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    this.compressor.release.setValueAtTime(0.18, ctx.currentTime);

    this.reverbDryGain = ctx.createGain();
    this.reverbDryGain.gain.setValueAtTime(0.86, ctx.currentTime);

    this.reverbWetGain = ctx.createGain();
    this.reverbWetGain.gain.setValueAtTime(0.14, ctx.currentTime);

    // Subtle warm concert hall impulse response (synthesized procedurally, zero extra network cost)
    try {
      this.convolver = ctx.createConvolver();
      this.convolver.buffer = this.createConcertHallIR(ctx, 1.15, 2.8);

      this.masterGain.connect(this.reverbDryGain);
      this.masterGain.connect(this.convolver);
      this.convolver.connect(this.reverbWetGain);

      this.reverbDryGain.connect(this.compressor);
      this.reverbWetGain.connect(this.compressor);
      this.compressor.connect(ctx.destination);
    } catch {
      // Fallback direct graph if ConvolverNode unavailable
      this.masterGain.connect(this.compressor);
      this.compressor.connect(ctx.destination);
    }
  }

  private createConcertHallIR(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass so hall tail stays warm, never metallic
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.45;
      }
    }
    return ir;
  }

  public preloadSamples(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    return pianoSampleLoader.preload(() => this.getAudioContext());
  }

  public getTimbreStatus(): TimbreStatus {
    const { status, loadedCount, totalCount, coreReady } = this.sampleProgress;
    let mode: 'sampled' | 'loading' | 'synth' = 'synth';
    if (status === 'ready' || coreReady) {
      mode = 'sampled';
    } else if (status === 'loading') {
      mode = 'loading';
    } else {
      mode = 'synth';
    }
    return { mode, loadedCount, totalCount };
  }

  public subscribeTimbreStatus(cb: (s: TimbreStatus) => void): () => void {
    this.timbreListeners.add(cb);
    cb(this.getTimbreStatus());
    return () => {
      this.timbreListeners.delete(cb);
    };
  }

  private notifyTimbreListeners(): void {
    const status = this.getTimbreStatus();
    this.timbreListeners.forEach((cb) => cb(status));
  }

  /**
   * Starts a sustained realistic acoustic piano note (Sampled Salamander Grand Piano with instant synth fallback).
   * Call noteOff(midiNote) when the key is released.
   */
  public noteOn(midiNote: number, velocity = 0.8): void {
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;
    const clampedMidi = Math.max(21, Math.min(108, Math.round(midiNote)));

    // Normalize velocity if caller passes 0..1 or accidentally passes 2..127
    const normVel = velocity > 1 ? Math.min(1, velocity / 127) : Math.max(0.05, Math.min(1, velocity));

    this.heldKeys.add(clampedMidi);
    this.sustainedNotes.delete(clampedMidi);

    // Re-triggering same key: gently damp previous voice on this note
    this.releaseVoicesForMidi(clampedMidi, 0.045);

    // Enforce polyphony cap via LRU voice stealing
    this.enforcePolyphonyLimit();

    const nearest = pianoSampleLoader.findNearestSample(clampedMidi, 6);
    if (nearest) {
      this.triggerSampledVoice(ctx, now, clampedMidi, normVel, nearest.buffer, nearest.semitoneDiff);
    } else {
      this.triggerEnhancedSynthVoice(ctx, now, clampedMidi, normVel);
    }
  }

  /**
   * Releases a currently playing note. If Sustain Pedal (CC64) is held down,
   * defers damper release until setSustainPedal(false) is called.
   */
  public noteOff(midiNote: number): void {
    const clampedMidi = Math.max(21, Math.min(108, Math.round(midiNote)));
    this.heldKeys.delete(clampedMidi);

    if (this.sustainPedalDown) {
      this.sustainedNotes.add(clampedMidi);
      return;
    }

    this.releaseVoicesForMidi(clampedMidi, RELEASE_SECONDS_SAMPLED);
  }

  /**
   * Sustain Pedal (MIDI CC64) control.
   */
  public setSustainPedal(isDown: boolean): void {
    const prev = this.sustainPedalDown;
    this.sustainPedalDown = isDown;

    if (prev && !isDown) {
      // Damper falls back on all notes that were released while pedal was held
      this.sustainedNotes.forEach((midi) => {
        if (!this.heldKeys.has(midi)) {
          this.releaseVoicesForMidi(midi, PEDAL_RELEASE_SECONDS);
        }
      });
      this.sustainedNotes.clear();
    }
  }

  private triggerSampledVoice(
    ctx: AudioContext,
    now: number,
    midiNote: number,
    normVel: number,
    buffer: AudioBuffer,
    semitoneDiff: number
  ): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(Math.pow(2, semitoneDiff / 12), now);

    // Velocity-sensitive brightness filter: soft playing sounds warm/mellow, forte sounds bright/crisp
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoffHz = 1100 + Math.pow(normVel, 1.8) * 14900; // 1.1 kHz .. 16 kHz
    filter.frequency.setValueAtTime(cutoffHz, now);
    filter.Q.setValueAtTime(0.7, now);

    // Non-linear expressive velocity curve
    const voiceGain = ctx.createGain();
    const gainLevel = Math.max(0.06, Math.pow(normVel, 1.45) * 1.15);
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(gainLevel, now + 0.004);

    source.connect(filter);
    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain!);

    const voice: ActiveVoice = {
      id: this.nextVoiceId++,
      midiNote,
      startedAt: now,
      gain: voiceGain,
      filter,
      source,
      isReleasing: false,
    };

    source.onended = () => {
      this.cleanupVoice(voice);
    };

    this.activeVoices.push(voice);
    source.start(now);
  }

  private triggerEnhancedSynthVoice(
    ctx: AudioContext,
    now: number,
    midiNote: number,
    normVel: number
  ): void {
    const freq = midiToFrequency(midiNote);
    const naturalDecay = midiNote < 48 ? 3.2 : midiNote < 72 ? 2.2 : 1.3;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const brightFreq = Math.min(12000, freq * (2.5 + normVel * 6));
    filter.frequency.setValueAtTime(brightFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(350, freq * 1.8), now + naturalDecay * 0.7);
    filter.Q.setValueAtTime(0.8, now);

    const voiceGain = ctx.createGain();
    const gainLevel = Math.pow(normVel, 1.4) * 0.55;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(gainLevel, now + 0.006);
    voiceGain.gain.exponentialRampToValueAtTime(gainLevel * 0.35, now + 0.25);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + naturalDecay);

    const harmonics = [
      { mult: 1, amp: 1.0, type: 'sine' as OscillatorType },
      { mult: 2, amp: 0.45, type: 'sine' as OscillatorType },
      { mult: 3, amp: 0.22, type: 'triangle' as OscillatorType },
      { mult: 4, amp: 0.1, type: 'sine' as OscillatorType },
      { mult: 5, amp: 0.04, type: 'sine' as OscillatorType },
    ];

    const oscs: OscillatorNode[] = [];
    harmonics.forEach(({ mult, amp, type }) => {
      const osc = ctx.createOscillator();
      const harmGain = ctx.createGain();
      osc.type = type;
      const detune = (Math.random() - 0.5) * 3.5;
      osc.frequency.setValueAtTime(freq * mult, now);
      osc.detune.setValueAtTime(detune, now);
      harmGain.gain.setValueAtTime(amp, now);

      osc.connect(harmGain);
      harmGain.connect(filter);
      osc.start(now);
      osc.stop(now + naturalDecay + 0.15);
      oscs.push(osc);
    });

    // Subtle felt hammer transient
    try {
      const bufferSize = Math.floor(ctx.sampleRate * 0.025);
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(Math.min(freq * 2.2, 2600), now);
      noiseFilter.Q.setValueAtTime(1.4, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(normVel * 0.12, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(voiceGain);
      noise.start(now);
    } catch {
      // Ignore transient fallback
    }

    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain!);

    const voice: ActiveVoice = {
      id: this.nextVoiceId++,
      midiNote,
      startedAt: now,
      gain: voiceGain,
      filter,
      oscillators: oscs,
      isReleasing: false,
    };

    voice.autoStopTimer = setTimeout(() => {
      this.cleanupVoice(voice);
    }, (naturalDecay + 0.2) * 1000);

    this.activeVoices.push(voice);
  }

  private releaseVoicesForMidi(midiNote: number, releaseSec: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    for (const voice of this.activeVoices) {
      if (voice.midiNote === midiNote && !voice.isReleasing) {
        this.fadeOutAndStopVoice(voice, now, voice.source ? releaseSec : Math.min(releaseSec, RELEASE_SECONDS_SYNTH));
      }
    }
  }

  private enforcePolyphonyLimit(): void {
    if (!this.ctx || this.activeVoices.length < MAX_POLYPHONY) return;
    const now = this.ctx.currentTime;
    // Prefer stealing already-releasing voices first, then oldest voice
    const victim =
      this.activeVoices.find((v) => v.isReleasing) || this.activeVoices[0];
    if (victim) {
      this.fadeOutAndStopVoice(victim, now, 0.03);
    }
  }

  private fadeOutAndStopVoice(voice: ActiveVoice, now: number, releaseSec: number): void {
    voice.isReleasing = true;
    try {
      const currentVal = Math.max(0.0001, voice.gain.gain.value);
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(currentVal, now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);
    } catch {
      // Ignore AudioParam errors
    }

    if (voice.releaseTimer) clearTimeout(voice.releaseTimer);
    voice.releaseTimer = setTimeout(() => {
      this.cleanupVoice(voice);
    }, Math.ceil((releaseSec + 0.03) * 1000));
  }

  private cleanupVoice(voice: ActiveVoice): void {
    if (voice.releaseTimer) {
      clearTimeout(voice.releaseTimer);
      voice.releaseTimer = undefined;
    }
    if (voice.autoStopTimer) {
      clearTimeout(voice.autoStopTimer);
      voice.autoStopTimer = undefined;
    }
    if (voice.source) {
      try {
        voice.source.onended = null;
        voice.source.stop();
        voice.source.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      voice.source = undefined;
    }
    if (voice.oscillators) {
      voice.oscillators.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // Ignore
        }
      });
      voice.oscillators = undefined;
    }
    try {
      voice.filter?.disconnect();
      voice.gain.disconnect();
    } catch {
      // Ignore
    }

    const idx = this.activeVoices.indexOf(voice);
    if (idx !== -1) {
      this.activeVoices.splice(idx, 1);
    }
  }

  /**
   * Backward-compatible one-shot piano note helper (auto-releases after duration seconds).
   */
  public playNote(midiNote: number, velocity = 0.8, duration = 1.2): void {
    this.noteOn(midiNote, velocity);
    const releaseMs = Math.max(80, duration * 1000);
    const targetVoice = this.activeVoices[this.activeVoices.length - 1];
    if (targetVoice && targetVoice.midiNote === Math.max(21, Math.min(108, Math.round(midiNote)))) {
      targetVoice.autoStopTimer = setTimeout(() => {
        if (!targetVoice.isReleasing && this.ctx) {
          this.heldKeys.delete(targetVoice.midiNote);
          if (!this.sustainPedalDown) {
            this.fadeOutAndStopVoice(targetVoice, this.ctx.currentTime, RELEASE_SECONDS_SAMPLED);
          }
        }
      }, releaseMs);
    }
  }

  public stopNote(midiNote: number): void {
    this.noteOff(midiNote);
  }

  /**
   * Metronome click sound
   */
  public playMetronomeTick(isAccent = false): void {
    this.notifySfx(45);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isAccent ? 1200 : 800, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.03);

    gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Victory star fanfare
   */
  public playFanfare(): void {
    this.notifySfx(600);
    const notes = [60, 64, 67, 72, 76]; // C E G C E
    notes.forEach((n, idx) => {
      setTimeout(() => {
        this.playNote(n, 0.72, 1.1);
      }, idx * 110);
    });
  }

  /**
   * Gentle reminder chime when note is near but needs holding
   */
  public playGentlePrompt(): void {
    this.notifySfx(200);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(580, now + 0.15);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  /**
   * Crisp, sparkling hit sound effect when pitch recognition is correct
   */
  public playCorrectHitSound(): void {
    this.notifySfx(180);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;

    const baseFreq = 1318.5; // E6
    const harmFreq = 1975.5; // B6

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.16, now + 0.004);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc1.connect(gain1);
    gain1.connect(this.masterGain!);
    osc1.start(now);
    osc1.stop(now + 0.25);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(harmFreq, now);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(0.08, now + 0.006);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc2.connect(gain2);
    gain2.connect(this.masterGain!);
    osc2.start(now);
    osc2.stop(now + 0.18);
  }

  /**
   * Helper alias for playNote
   */
  public playPianoNote(midiNote: number, velocity = 0.8, duration = 1.2): void {
    this.playNote(midiNote, velocity, duration);
  }

  /**
   * Sparkling celebration chime
   */
  public playCelebrationChime(): void {
    this.playFanfare();
  }

  /**
   * Rhythm Catch timing sound effects
   */
  public playRhythmHit(judgment: 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS'): void {
    this.notifySfx(140);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;

    if (judgment === 'PERFECT') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, now);
      osc.frequency.exponentialRampToValueAtTime(2637, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (judgment === 'GREAT') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1318, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (judgment === 'GOOD') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  }

  /**
   * Sound when user hits 10+ combo entering FEVER mode
   */
  public playComboFeverSound(): void {
    this.notifySfx(250);
    const notes = [64, 67, 71, 76];
    notes.forEach((midi, idx) => {
      setTimeout(() => {
        this.playNote(midi, 0.72, 0.55);
      }, idx * 60);
    });
  }

  /**
   * Note Shooter Laser Shot Sound
   * Plays photon laser zap, with optional Salamander grand piano tone (disabled in mic mode to prevent speaker feedback)
   */
  public playLaserShot(midiNote: number, playPianoTone = true): void {
    this.notifySfx(100);
    if (playPianoTone) {
      this.playNote(midiNote, 0.85, 0.6);
    }

    const ctx = this.getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Note Shooter Explosion Sound (cheerful star burst chime)
   */
  public playNoteExplosion(): void {
    this.notifySfx(80);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1046.5, now);
    osc1.frequency.exponentialRampToValueAtTime(2093, now + 0.09);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc1.connect(gain1);
    gain1.connect(this.masterGain!);
    osc1.start(now);
    osc1.stop(now + 0.24);
  }

  /**
   * Gentle shield warning sound when a note slips past defense line
   */
  public playShieldWarning(): void {
    this.notifySfx(90);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(160, now + 0.18);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  /**
   * Dramatic shield breach & defeat sound when defense collapses
   */
  public playShieldBreached(): void {
    this.notifySfx(250);
    const ctx = this.getAudioContext();
    const now = ctx.currentTime;

    [53, 50, 46].forEach((note, i) => {
      setTimeout(() => {
        this.playNote(note, 0.75, 0.9);
      }, i * 140);
    });

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.55);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.65);
  }
}

export const pianoSynth = new PianoSynthesizer();
