/**
 * Gentle Acoustic Grand Piano Background Music (BGM) Engine for Kai's Musical World
 *
 * Uses the real preloaded Salamander Grand Piano (Yamaha C5) samples via an isolated
 * BGM Audio Bus so volume/pause/mute controls never interfere with live piano playing,
 * arranged with expressive two-hand pianist phrasing and warm left-hand arpeggios.
 *
 * Automatically pauses during lesson practice and resumes when returning to maps!
 */

import { pianoSynth } from './pianoSynthesizer';
import { pianoSampleLoader } from './pianoSampleLoader';

export interface BgmNote {
  midi: number;
  duration: number; // duration in beats
  leftHand?: number[];
  expression?: number;
}

export interface BgmTrack {
  id: string;
  name: string;
  composer: string;
  bpm: number;
  notes: BgmNote[];
}

export const BGM_PLAYLIST: BgmTrack[] = [
  {
    id: 'twinkle',
    name: '小星星 (平台鋼琴獨奏)',
    composer: '莫札特主題',
    bpm: 66,
    notes: [
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.95 },
      { midi: 69, duration: 1, leftHand: [41, 53], expression: 1.05 },
      { midi: 69, duration: 1, leftHand: [57], expression: 0.96 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.9 },

      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.96 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [43, 55], expression: 0.9 },
      { midi: 62, duration: 1, leftHand: [53], expression: 0.85 },
      { midi: 60, duration: 2, leftHand: [48, 52, 55], expression: 0.84 },

      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.0 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.95 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 2, leftHand: [43, 50, 55], expression: 0.86 },

      { midi: 67, duration: 1, leftHand: [48, 55], expression: 0.98 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.94 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.88 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.85 },
      { midi: 62, duration: 2, leftHand: [43, 50, 53], expression: 0.82 },

      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.94 },
      { midi: 69, duration: 1, leftHand: [41, 53], expression: 1.04 },
      { midi: 69, duration: 1, leftHand: [57], expression: 0.94 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.9 },

      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.94 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.88 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.86 },
      { midi: 62, duration: 1, leftHand: [43, 50], expression: 0.86 },
      { midi: 62, duration: 1, leftHand: [53], expression: 0.82 },
      { midi: 60, duration: 2.5, leftHand: [36, 48, 52, 55], expression: 0.8 },
    ],
  },
  {
    id: 'mary',
    name: '瑪莉有隻小羊 (柔美鋼琴小品)',
    composer: '傳統兒歌',
    bpm: 72,
    notes: [
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.96 },
      { midi: 62, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 60, duration: 1, leftHand: [55], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.98 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 2, leftHand: [48, 52, 55], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [43, 55], expression: 0.94 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.88 },
      { midi: 62, duration: 2, leftHand: [43, 50, 53], expression: 0.86 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.98 },
      { midi: 67, duration: 1, leftHand: [52], expression: 1.05 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.96 },
      { midi: 62, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 60, duration: 1, leftHand: [55], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.96 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 62, duration: 1, leftHand: [43, 50], expression: 0.92 },
      { midi: 62, duration: 1, leftHand: [53], expression: 0.88 },
      { midi: 64, duration: 1, leftHand: [43, 55], expression: 0.94 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.86 },
      { midi: 60, duration: 3, leftHand: [36, 48, 52, 55], expression: 0.82 },
    ],
  },
  {
    id: 'bee',
    name: '小蜜蜂 (森林微風鋼琴)',
    composer: '波希米亞民謠',
    bpm: 74,
    notes: [
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.0 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 2, leftHand: [48, 52, 55], expression: 0.88 },
      { midi: 65, duration: 1, leftHand: [43, 55], expression: 0.96 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.9 },
      { midi: 62, duration: 2, leftHand: [43, 50, 53], expression: 0.86 },
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.96 },
      { midi: 65, duration: 1, leftHand: [53], expression: 0.98 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.96 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.92 },

      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.0 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 64, duration: 2, leftHand: [48, 52, 55], expression: 0.88 },
      { midi: 65, duration: 1, leftHand: [43, 55], expression: 0.95 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.88 },
      { midi: 62, duration: 2, leftHand: [43, 50, 53], expression: 0.85 },
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.96 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.0 },
      { midi: 67, duration: 1, leftHand: [50], expression: 0.94 },
      { midi: 60, duration: 3, leftHand: [36, 48, 52, 55], expression: 0.82 },
    ],
  },
];

interface ActiveVoice {
  gain: GainNode;
  source?: AudioBufferSourceNode;
  oscillators?: OscillatorNode[];
  cleanupTimer?: ReturnType<typeof setTimeout>;
}

class BackgroundMusicEngine {
  private bgmBusGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmBusCtx: AudioContext | null = null;
  private activeVoices: Set<ActiveVoice> = new Set();
  private pendingSubTimers: Set<ReturnType<typeof setTimeout>> = new Set();

  private isPlaying = false;
  private isMuted = false;
  private volume = 0.16; // Soft gentle background volume (16%)
  private currentTrackIdx = 0;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  private noteIdx = 0;
  private isPausedByLesson = false;
  private listeners: Set<() => void> = new Set();

  private ensureBgmBus(): { ctx: AudioContext; bus: BiquadFilterNode } {
    const ctx = pianoSynth.getAudioContext();
    if (!this.bgmBusGain || this.bgmBusCtx !== ctx) {
      this.bgmBusCtx = ctx;

      this.bgmFilter = ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.setValueAtTime(3800, ctx.currentTime);
      this.bgmFilter.Q.setValueAtTime(0.6, ctx.currentTime);

      this.bgmBusGain = ctx.createGain();
      this.bgmBusGain.gain.setValueAtTime(this.effectiveBusGain(), ctx.currentTime);

      this.bgmFilter.connect(this.bgmBusGain);
      this.bgmBusGain.connect(ctx.destination);
    }
    return { ctx, bus: this.bgmFilter! };
  }

  private effectiveBusGain(): number {
    if (this.isMuted || !this.isPlaying) return 0.0001;
    return Math.max(0.0001, Math.min(0.9, this.volume * 2.2));
  }

  private updateBusVolume(rampSec = 0.08): void {
    if (!this.bgmBusGain || !this.bgmBusCtx) return;
    const now = this.bgmBusCtx.currentTime;
    try {
      this.bgmBusGain.gain.cancelScheduledValues(now);
      this.bgmBusGain.gain.setValueAtTime(Math.max(0.0001, this.bgmBusGain.gain.value), now);
      this.bgmBusGain.gain.linearRampToValueAtTime(this.effectiveBusGain(), now + rampSec);
    } catch {
      // Ignore
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playPianoNote(
    midi: number,
    velocity: number,
    durationSec: number,
    isLeftHand = false
  ): void {
    if (this.isMuted || !this.isPlaying) return;

    try {
      const { ctx, bus } = this.ensureBgmBus();
      const now = ctx.currentTime;
      const clampedMidi = Math.max(24, Math.min(108, Math.round(midi)));

      const humanVel = Math.max(
        0.14,
        Math.min(0.55, velocity * (0.94 + Math.random() * 0.12))
      );
      const tailDuration = Math.max(1.1, Math.min(3.6, durationSec * (isLeftHand ? 1.85 : 1.55)));

      const nearest = pianoSampleLoader.findNearestSample(clampedMidi, 6);

      if (nearest) {
        const source = ctx.createBufferSource();
        source.buffer = nearest.buffer;
        source.playbackRate.setValueAtTime(Math.pow(2, nearest.semitoneDiff / 12), now);

        const noteFilter = ctx.createBiquadFilter();
        noteFilter.type = 'lowpass';
        noteFilter.frequency.setValueAtTime(
          isLeftHand ? 1500 + humanVel * 2200 : 2200 + humanVel * 4800,
          now
        );
        noteFilter.Q.setValueAtTime(0.65, now);

        const noteGain = ctx.createGain();
        const peakGain = Math.pow(humanVel, 1.35) * (isLeftHand ? 0.82 : 1.05);
        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
        noteGain.gain.setValueAtTime(peakGain, now + Math.max(0.08, tailDuration * 0.55));
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + tailDuration);

        source.connect(noteFilter);
        noteFilter.connect(noteGain);
        noteGain.connect(bus);

        const voice: ActiveVoice = { gain: noteGain, source };
        this.activeVoices.add(voice);

        source.onended = () => {
          this.cleanupVoice(voice);
        };
        voice.cleanupTimer = setTimeout(() => {
          this.cleanupVoice(voice);
        }, Math.ceil((tailDuration + 0.15) * 1000));

        source.start(now);
        source.stop(now + tailDuration + 0.08);
      } else {
        // Warm felt-piano fallback before Salamander samples finish loading
        const freq = this.midiToFreq(clampedMidi);
        const noteFilter = ctx.createBiquadFilter();
        noteFilter.type = 'lowpass';
        noteFilter.frequency.setValueAtTime(isLeftHand ? 1100 : 1800, now);

        const noteGain = ctx.createGain();
        const peakGain = humanVel * (isLeftHand ? 0.28 : 0.38);
        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(peakGain, now + 0.016);
        noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.35, now + 0.35);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + tailDuration);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, now);
        osc2.detune.setValueAtTime(1.5, now);
        g2.gain.setValueAtTime(0.28, now);

        osc1.connect(noteFilter);
        osc2.connect(g2);
        g2.connect(noteFilter);
        noteFilter.connect(noteGain);
        noteGain.connect(bus);

        const voice: ActiveVoice = { gain: noteGain, oscillators: [osc1, osc2] };
        this.activeVoices.add(voice);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + tailDuration + 0.08);
        osc2.stop(now + tailDuration + 0.08);

        voice.cleanupTimer = setTimeout(() => {
          this.cleanupVoice(voice);
        }, Math.ceil((tailDuration + 0.15) * 1000));
      }
    } catch {
      // Ignore if AudioContext suspended
    }
  }

  private cleanupVoice(voice: ActiveVoice): void {
    if (voice.cleanupTimer) {
      clearTimeout(voice.cleanupTimer);
      voice.cleanupTimer = undefined;
    }
    if (voice.source) {
      try {
        voice.source.onended = null;
        voice.source.stop();
        voice.source.disconnect();
      } catch {
        // Ignore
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
      voice.gain.disconnect();
    } catch {
      // Ignore
    }
    this.activeVoices.delete(voice);
  }

  private fadeOutAllActiveVoices(): void {
    const ctx = this.bgmBusCtx;
    const now = ctx ? ctx.currentTime : 0;

    this.pendingSubTimers.forEach((t) => clearTimeout(t));
    this.pendingSubTimers.clear();

    this.activeVoices.forEach((voice) => {
      if (ctx) {
        try {
          const cur = Math.max(0.0001, voice.gain.gain.value);
          voice.gain.gain.cancelScheduledValues(now);
          voice.gain.gain.setValueAtTime(cur, now);
          voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        } catch {
          // Ignore
        }
      }
      if (voice.cleanupTimer) clearTimeout(voice.cleanupTimer);
      voice.cleanupTimer = setTimeout(() => {
        this.cleanupVoice(voice);
      }, 170);
    });
  }

  private scheduleNextNote(): void {
    if (!this.isPlaying) return;
    const track = BGM_PLAYLIST[this.currentTrackIdx];
    if (!track) return;

    if (this.noteIdx >= track.notes.length) {
      this.noteIdx = 0;
      this.noteTimer = setTimeout(() => {
        this.scheduleNextNote();
      }, 1500);
      return;
    }

    const n = track.notes[this.noteIdx];
    const beatSec = 60 / track.bpm;
    const durationSec = n.duration * beatSec;
    const durationMs = durationSec * 1000;
    const expr = n.expression ?? 0.94;

    // Singing right-hand melody
    this.playPianoNote(n.midi, 0.38 * expr, durationSec, false);

    // Warm rolled left-hand accompaniment
    if (n.leftHand && n.leftHand.length > 0) {
      const spreadMs = n.leftHand.length >= 3 ? 42 : 28;
      n.leftHand.forEach((lhMidi, idx) => {
        const delayMs = idx * spreadMs + Math.round(Math.random() * 8);
        const lhVel = (idx === 0 ? 0.27 : 0.22) * expr;
        if (delayMs === 0) {
          this.playPianoNote(lhMidi, lhVel, durationSec * 1.4, true);
        } else {
          const t = setTimeout(() => {
            this.pendingSubTimers.delete(t);
            this.playPianoNote(lhMidi, lhVel, durationSec * 1.4, true);
          }, delayMs);
          this.pendingSubTimers.add(t);
        }
      });
    }

    this.noteIdx++;
    const rubatoMs = Math.round((Math.random() - 0.5) * 20);

    this.noteTimer = setTimeout(() => {
      this.scheduleNextNote();
    }, Math.max(80, durationMs + rubatoMs));
  }

  public start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.isPausedByLesson = false;
    pianoSynth.resume().catch(() => {});
    pianoSynth.preloadSamples().catch(() => {});
    this.ensureBgmBus();
    this.updateBusVolume(0.12);
    this.scheduleNextNote();
    this.notify();
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.noteTimer) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    this.fadeOutAllActiveVoices();
    this.updateBusVolume(0.1);
    this.notify();
  }

  public togglePlay(): void {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.start();
    }
  }

  public toggleMute(): void {
    this.isMuted = !this.isMuted;
    this.updateBusVolume(0.08);
    this.notify();
  }

  public nextTrack(): void {
    this.currentTrackIdx = (this.currentTrackIdx + 1) % BGM_PLAYLIST.length;
    this.noteIdx = 0;
    if (this.noteTimer) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    this.fadeOutAllActiveVoices();
    if (this.isPlaying) {
      this.scheduleNextNote();
    }
    this.notify();
  }

  /**
   * Called automatically when entering a lesson practice view
   */
  public autoPauseForLesson(): void {
    if (this.isPlaying) {
      this.isPausedByLesson = true;
      this.pause();
    }
  }

  /**
   * Called automatically when leaving a lesson view back to maps
   */
  public autoResumeFromLesson(): void {
    if (this.isPausedByLesson) {
      this.isPausedByLesson = false;
      this.start();
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1.0, v));
    this.updateBusVolume(0.06);
    this.notify();
  }

  public getState() {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      currentTrack: BGM_PLAYLIST[this.currentTrackIdx],
      currentTrackIdx: this.currentTrackIdx,
    };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }
}

export const bgmEngine = new BackgroundMusicEngine();
