import { midiToFrequency } from '../utils/musicMath';
import { pianoSynth } from './pianoSynthesizer';
import { pianoSampleLoader } from './pianoSampleLoader';

export interface BGMNote {
  midi: number;
  duration: number; // duration in beats
  /** Optional left-hand broken chord / arpeggio MIDI notes played softly beneath this melody note */
  leftHand?: number[];
  /** Optional expressive phrasing multiplier (0.75..1.15) */
  expression?: number;
}

export interface BGMTrack {
  id: string;
  name: string;
  composer: string;
  tempo: number; // in BPM
  notes: BGMNote[];
}

export const BGM_PLAYLIST: BGMTrack[] = [
  {
    id: 'twinkle',
    name: '小星星・柔美鋼琴獨奏',
    composer: '莫札特主題',
    tempo: 68,
    notes: [
      // Phrase 1: C C G G | A A G -
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.95 },
      { midi: 69, duration: 1, leftHand: [41, 53], expression: 1.06 },
      { midi: 69, duration: 1, leftHand: [57], expression: 0.96 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.9 },
      // Phrase 2: F F E E | D D C -
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.96 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [43, 55], expression: 0.9 },
      { midi: 62, duration: 1, leftHand: [53], expression: 0.85 },
      { midi: 60, duration: 2, leftHand: [48, 52, 55], expression: 0.84 },
      // Phrase 3: G G F F | E E D -
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.0 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.92 },
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.95 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 2, leftHand: [43, 50, 55], expression: 0.86 },
      // Phrase 4: G G F F | E E D -
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 0.98 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.94 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.88 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.85 },
      { midi: 62, duration: 2, leftHand: [43, 50, 53], expression: 0.82 },
      // Phrase 5: C C G G | A A G -
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 67, duration: 1, leftHand: [52], expression: 0.94 },
      { midi: 69, duration: 1, leftHand: [41, 53], expression: 1.04 },
      { midi: 69, duration: 1, leftHand: [57], expression: 0.94 },
      { midi: 67, duration: 2, leftHand: [48, 52, 55], expression: 0.9 },
      // Phrase 6: F F E E | D D C ---
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.94 },
      { midi: 65, duration: 1, leftHand: [57], expression: 0.88 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.9 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.86 },
      { midi: 62, duration: 1, leftHand: [43, 50], expression: 0.86 },
      { midi: 62, duration: 1, leftHand: [53], expression: 0.82 },
      { midi: 60, duration: 3, leftHand: [36, 48, 52, 55], expression: 0.8 },
    ],
  },
  {
    id: 'ode_to_joy',
    name: '快樂頌・溫暖鋼琴小品',
    composer: '貝多芬',
    tempo: 76,
    notes: [
      // Bar 1-4
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.95 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 65, duration: 1, leftHand: [48, 55], expression: 0.96 },
      { midi: 67, duration: 1, leftHand: [52], expression: 1.04 },
      { midi: 67, duration: 1, leftHand: [43, 55], expression: 1.02 },
      { midi: 65, duration: 1, leftHand: [50], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [45, 52], expression: 0.92 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.88 },
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [43, 50], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [55], expression: 0.98 },
      { midi: 64, duration: 1.5, leftHand: [48, 52, 55], expression: 0.94 },
      { midi: 62, duration: 0.5, expression: 0.86 },
      { midi: 62, duration: 2, leftHand: [43, 50, 55], expression: 0.84 },
      // Bar 5-8
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.96 },
      { midi: 64, duration: 1, leftHand: [52], expression: 0.9 },
      { midi: 65, duration: 1, leftHand: [41, 53], expression: 0.98 },
      { midi: 67, duration: 1, leftHand: [57], expression: 1.06 },
      { midi: 67, duration: 1, leftHand: [48, 55], expression: 1.02 },
      { midi: 65, duration: 1, leftHand: [52], expression: 0.94 },
      { midi: 64, duration: 1, leftHand: [45, 52], expression: 0.92 },
      { midi: 62, duration: 1, leftHand: [50], expression: 0.88 },
      { midi: 60, duration: 1, leftHand: [48, 55], expression: 0.92 },
      { midi: 60, duration: 1, leftHand: [52], expression: 0.88 },
      { midi: 62, duration: 1, leftHand: [43, 50], expression: 0.92 },
      { midi: 64, duration: 1, leftHand: [53], expression: 0.94 },
      { midi: 62, duration: 1.5, leftHand: [43, 50, 55], expression: 0.9 },
      { midi: 60, duration: 0.5, expression: 0.84 },
      { midi: 60, duration: 2.5, leftHand: [36, 48, 52, 55], expression: 0.82 },
    ],
  },
  {
    id: 'mary_lamb',
    name: '瑪莉有隻小羊・森林鋼琴',
    composer: '童謠輕曲',
    tempo: 74,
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
    id: 'brahms_lullaby',
    name: '布拉姆斯搖籃曲・晚安鋼琴',
    composer: '布拉姆斯',
    tempo: 64,
    notes: [
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.88 },
      { midi: 64, duration: 1.5, leftHand: [52, 55], expression: 0.92 },
      { midi: 67, duration: 0.5, expression: 0.98 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.9 },
      { midi: 64, duration: 1.5, leftHand: [52, 55], expression: 0.92 },
      { midi: 67, duration: 0.5, expression: 0.98 },
      { midi: 64, duration: 1, leftHand: [48, 55], expression: 0.94 },
      { midi: 67, duration: 1, leftHand: [52], expression: 1.0 },
      { midi: 72, duration: 2, leftHand: [41, 53, 57], expression: 1.05 },
      { midi: 71, duration: 1.5, leftHand: [43, 55], expression: 0.96 },
      { midi: 69, duration: 0.5, expression: 0.9 },
      { midi: 69, duration: 1, leftHand: [43, 50, 53], expression: 0.88 },
      { midi: 67, duration: 2.5, leftHand: [48, 52, 55], expression: 0.82 },
    ],
  },
];

interface ActiveBgmVoice {
  gain: GainNode;
  source?: AudioBufferSourceNode;
  oscillators?: OscillatorNode[];
  cleanupTimer?: ReturnType<typeof setTimeout>;
}

class BGMManager {
  private bgmBusGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmBusCtx: AudioContext | null = null;
  private activeVoices: Set<ActiveBgmVoice> = new Set();
  private pendingSubTimers: Set<ReturnType<typeof setTimeout>> = new Set();

  private isPlaying = false;
  private isLessonMuted = false;
  private currentTrackIndex = 0;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  private currentNoteIndex = 0;
  private userEnabled = false;
  private volume = 0.14; // Gentle background acoustic piano level
  private listeners: Set<() => void> = new Set();

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kai_bgm_enabled');
      if (saved !== null) {
        this.userEnabled = saved === 'true';
      }
    }
  }

  /**
   * Shares the main AudioContext with pianoSynth (for zero-copy access to decoded Salamander samples)
   * while routing all BGM audio through an independent warm-filtered GainNode bus.
   */
  private ensureBgmBus(): { ctx: AudioContext; bus: AudioNode } {
    const ctx = pianoSynth.getAudioContext();
    if (!this.bgmBusGain || this.bgmBusCtx !== ctx) {
      this.bgmBusCtx = ctx;

      // Soft warm hall filter so BGM sits comfortably behind the foreground experience
      this.bgmFilter = ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.setValueAtTime(3800, ctx.currentTime);
      this.bgmFilter.Q.setValueAtTime(0.6, ctx.currentTime);

      this.bgmBusGain = ctx.createGain();
      // Scale volume comfortably (UI passes 0..0.3, we map softly to real sampled piano loudness)
      this.bgmBusGain.gain.setValueAtTime(this.effectiveBusGain(), ctx.currentTime);

      this.bgmFilter.connect(this.bgmBusGain);
      this.bgmBusGain.connect(ctx.destination);
    }
    return { ctx, bus: this.bgmFilter! };
  }

  private effectiveBusGain(): number {
    if (this.isLessonMuted || !this.userEnabled || !this.isPlaying) return 0.0001;
    // Salamander samples have natural dynamic range; 0.14 -> ~0.35 bus gain sounds soft & warm
    return Math.max(0.0001, Math.min(0.85, this.volume * 2.5));
  }

  private updateBusVolume(rampSec = 0.08): void {
    if (!this.bgmBusGain || !this.bgmBusCtx) return;
    const now = this.bgmBusCtx.currentTime;
    try {
      this.bgmBusGain.gain.cancelScheduledValues(now);
      this.bgmBusGain.gain.setValueAtTime(Math.max(0.0001, this.bgmBusGain.gain.value), now);
      this.bgmBusGain.gain.linearRampToValueAtTime(this.effectiveBusGain(), now + rampSec);
    } catch {
      // Ignore AudioParam edge cases
    }
  }

  /**
   * Plays a single acoustic grand piano note on the isolated BGM bus using Salamander Grand Piano samples
   * (with a warm felt-piano fallback if samples are still decoding).
   */
  private playAcousticPianoNote(
    midi: number,
    velocity: number,
    sustainSec: number,
    isLeftHand = false
  ): void {
    if (!this.isPlaying || this.isLessonMuted || !this.userEnabled) return;

    try {
      const { ctx, bus } = this.ensureBgmBus();
      const now = ctx.currentTime;
      const clampedMidi = Math.max(24, Math.min(108, Math.round(midi)));

      // Subtle pianist velocity humanization (±6%)
      const humanVel = Math.max(
        0.14,
        Math.min(0.55, velocity * (0.94 + Math.random() * 0.12))
      );

      // Gentle sustain pedal tail (real pianist holds sympathetic resonance slightly past the beat)
      const tailDuration = Math.max(1.1, Math.min(3.8, sustainSec * (isLeftHand ? 1.85 : 1.55)));

      const nearest = pianoSampleLoader.findNearestSample(clampedMidi, 6);

      if (nearest) {
        const source = ctx.createBufferSource();
        source.buffer = nearest.buffer;
        source.playbackRate.setValueAtTime(Math.pow(2, nearest.semitoneDiff / 12), now);

        const noteFilter = ctx.createBiquadFilter();
        noteFilter.type = 'lowpass';
        // Left hand slightly warmer/softer than right-hand singing melody
        const cutoff = isLeftHand
          ? 1500 + humanVel * 2200
          : 2200 + humanVel * 4800;
        noteFilter.frequency.setValueAtTime(cutoff, now);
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

        const voice: ActiveBgmVoice = { gain: noteGain, source };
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
        // Soft warm felt-piano fallback while Salamander MP3s finish initial preload
        const freq = midiToFrequency(clampedMidi);
        const noteGain = ctx.createGain();
        const noteFilter = ctx.createBiquadFilter();
        noteFilter.type = 'lowpass';
        noteFilter.frequency.setValueAtTime(isLeftHand ? 1100 : 1800, now);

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

        const voice: ActiveBgmVoice = { gain: noteGain, oscillators: [osc1, osc2] };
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
      // AudioContext may be suspended or awaiting user gesture
    }
  }

  private cleanupVoice(voice: ActiveBgmVoice): void {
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
    if (!this.isPlaying || this.isLessonMuted || !this.userEnabled) return;

    const track = BGM_PLAYLIST[this.currentTrackIndex];
    if (!track) return;

    const note = track.notes[this.currentNoteIndex];
    const beatSec = 60 / track.tempo;
    const noteDurationSec = note.duration * beatSec;
    const noteDurationMs = noteDurationSec * 1000;

    // Gentle expressive velocity curve (0.28..0.44)
    const expr = note.expression ?? 0.94;
    const melodyVel = 0.38 * expr;

    // Play right-hand singing melody
    this.playAcousticPianoNote(note.midi, melodyVel, noteDurationSec, false);

    // Play left-hand rolled / arpeggiated accompaniment softly (like a real pianist's gentle left hand)
    if (note.leftHand && note.leftHand.length > 0) {
      const lhNotes = note.leftHand;
      const spreadMs = lhNotes.length >= 3 ? 42 : 28; // Soft rolled chord feel
      lhNotes.forEach((lhMidi, idx) => {
        const delayMs = idx * spreadMs + Math.round(Math.random() * 8);
        const lhVel = (idx === 0 ? 0.27 : 0.22) * expr;
        if (delayMs === 0) {
          this.playAcousticPianoNote(lhMidi, lhVel, noteDurationSec * 1.4, true);
        } else {
          const t = setTimeout(() => {
            this.pendingSubTimers.delete(t);
            this.playAcousticPianoNote(lhMidi, lhVel, noteDurationSec * 1.4, true);
          }, delayMs);
          this.pendingSubTimers.add(t);
        }
      });
    }

    this.currentNoteIndex++;
    let nextDelayMs = noteDurationMs;

    if (this.currentNoteIndex >= track.notes.length) {
      this.currentNoteIndex = 0;
      this.currentTrackIndex = (this.currentTrackIndex + 1) % BGM_PLAYLIST.length;
      nextDelayMs += 1400; // Gentle breath between pieces
      this.notify();
    } else {
      // Subtle human rubato (±10ms)
      nextDelayMs += Math.round((Math.random() - 0.5) * 20);
    }

    this.noteTimer = setTimeout(() => {
      this.scheduleNextNote();
    }, Math.max(80, nextDelayMs));
  }

  public start(): void {
    if (this.isPlaying) return;
    this.userEnabled = true;
    this.isPlaying = true;
    if (typeof window !== 'undefined') {
      localStorage.setItem('kai_bgm_enabled', 'true');
    }
    pianoSynth.resume().catch(() => {});
    pianoSynth.preloadSamples().catch(() => {});
    this.ensureBgmBus();
    this.updateBusVolume(0.12);
    if (!this.isLessonMuted) {
      this.scheduleNextNote();
    }
    this.notify();
  }

  public stop(): void {
    this.isPlaying = false;
    this.userEnabled = false;
    if (typeof window !== 'undefined') {
      localStorage.setItem('kai_bgm_enabled', 'false');
    }
    if (this.noteTimer !== null) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    this.fadeOutAllActiveVoices();
    this.updateBusVolume(0.1);
    this.notify();
  }

  public toggle(): void {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
  }

  /**
   * Automatically pauses when child enters a lesson so practice and mic detection are 100% clean
   */
  public pauseForLesson(): void {
    this.isLessonMuted = true;
    if (this.noteTimer !== null) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    this.fadeOutAllActiveVoices();
    this.updateBusVolume(0.12);
    this.notify();
  }

  /**
   * Automatically resumes softly when child leaves the lesson
   */
  public resumeFromLesson(): void {
    this.isLessonMuted = false;
    if (this.userEnabled && !this.isPlaying) {
      this.start();
    } else if (this.userEnabled && this.isPlaying && this.noteTimer === null) {
      this.updateBusVolume(0.15);
      this.scheduleNextNote();
    }
    this.notify();
  }

  public nextTrack(): void {
    if (this.noteTimer !== null) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    this.fadeOutAllActiveVoices();
    this.currentTrackIndex = (this.currentTrackIndex + 1) % BGM_PLAYLIST.length;
    this.currentNoteIndex = 0;
    if (this.isPlaying && !this.isLessonMuted) {
      this.scheduleNextNote();
    }
    this.notify();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(0.3, vol));
    this.updateBusVolume(0.06);
    this.notify();
  }

  public getState() {
    return {
      isPlaying: this.isPlaying && !this.isLessonMuted && this.userEnabled,
      userEnabled: this.userEnabled,
      isLessonMuted: this.isLessonMuted,
      currentTrack: BGM_PLAYLIST[this.currentTrackIndex],
      volume: this.volume,
    };
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private notify(): void {
    this.listeners.forEach((cb) => cb());
  }
}

export const bgmManager = new BGMManager();
