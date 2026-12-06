export interface PianoSampleEntry {
  midi: number;
  note: string;
  file: string;
}

export interface SampleLoadProgress {
  status: 'idle' | 'loading' | 'ready' | 'error';
  loadedCount: number;
  totalCount: number;
  coreReady: boolean;
}

const BASE_PATH = `${import.meta.env.BASE_URL}samples/piano/`;

export const PIANO_SAMPLE_ENTRIES: PianoSampleEntry[] = [
  { midi: 21, note: 'A0', file: 'A0.mp3' },
  { midi: 24, note: 'C1', file: 'C1.mp3' },
  { midi: 27, note: 'D#1', file: 'Ds1.mp3' },
  { midi: 30, note: 'F#1', file: 'Fs1.mp3' },
  { midi: 33, note: 'A1', file: 'A1.mp3' },
  { midi: 36, note: 'C2', file: 'C2.mp3' },
  { midi: 39, note: 'D#2', file: 'Ds2.mp3' },
  { midi: 42, note: 'F#2', file: 'Fs2.mp3' },
  { midi: 45, note: 'A2', file: 'A2.mp3' },
  { midi: 48, note: 'C3', file: 'C3.mp3' },
  { midi: 51, note: 'D#3', file: 'Ds3.mp3' },
  { midi: 54, note: 'F#3', file: 'Fs3.mp3' },
  { midi: 57, note: 'A3', file: 'A3.mp3' },
  { midi: 60, note: 'C4', file: 'C4.mp3' },
  { midi: 63, note: 'D#4', file: 'Ds4.mp3' },
  { midi: 66, note: 'F#4', file: 'Fs4.mp3' },
  { midi: 69, note: 'A4', file: 'A4.mp3' },
  { midi: 72, note: 'C5', file: 'C5.mp3' },
  { midi: 75, note: 'D#5', file: 'Ds5.mp3' },
  { midi: 78, note: 'F#5', file: 'Fs5.mp3' },
  { midi: 81, note: 'A5', file: 'A5.mp3' },
  { midi: 84, note: 'C6', file: 'C6.mp3' },
  { midi: 87, note: 'D#6', file: 'Ds6.mp3' },
  { midi: 90, note: 'F#6', file: 'Fs6.mp3' },
  { midi: 93, note: 'A6', file: 'A6.mp3' },
  { midi: 96, note: 'C7', file: 'C7.mp3' },
  { midi: 99, note: 'D#7', file: 'Ds7.mp3' },
  { midi: 102, note: 'F#7', file: 'Fs7.mp3' },
  { midi: 105, note: 'A7', file: 'A7.mp3' },
  { midi: 108, note: 'C8', file: 'C8.mp3' },
];

const CORE_MIN_MIDI = 48; // C3
const CORE_MAX_MIDI = 72; // C5

/**
 * Two-stage progressive Salamander Grand Piano sample loader.
 * Stage 1 loads core octaves (C3–C5) first so children hear real grand piano within <0.5s.
 * Stage 2 streams remaining low/high octaves in the background with bounded concurrency.
 */
export class PianoSampleLoader {
  private buffers: Map<number, AudioBuffer> = new Map();
  private inFlightPromise: Promise<void> | null = null;
  private status: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  private coreReady = false;
  private listeners: Set<(progress: SampleLoadProgress) => void> = new Set();

  public getProgress(): SampleLoadProgress {
    return {
      status: this.status,
      loadedCount: this.buffers.size,
      totalCount: PIANO_SAMPLE_ENTRIES.length,
      coreReady: this.coreReady,
    };
  }

  public subscribe(listener: (progress: SampleLoadProgress) => void): () => void {
    this.listeners.add(listener);
    listener(this.getProgress());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getProgress();
    this.listeners.forEach((cb) => cb(snapshot));
  }

  public hasAnySamples(): boolean {
    return this.buffers.size > 0;
  }

  /**
   * Finds the nearest loaded sample buffer for pitch-shifted interpolation.
   * Returns null if no sample is within maxSemitoneDistance (default 6 semitones).
   */
  public findNearestSample(
    targetMidi: number,
    maxSemitoneDistance = 6
  ): { sampleMidi: number; buffer: AudioBuffer; semitoneDiff: number } | null {
    if (this.buffers.size === 0) return null;

    let bestMidi = -1;
    let bestDist = Infinity;

    this.buffers.forEach((_buf, sampleMidi) => {
      const dist = Math.abs(targetMidi - sampleMidi);
      if (dist < bestDist) {
        bestDist = dist;
        bestMidi = sampleMidi;
      }
    });

    if (bestMidi === -1 || bestDist > maxSemitoneDistance) {
      return null;
    }

    const buffer = this.buffers.get(bestMidi);
    if (!buffer) return null;

    return {
      sampleMidi: bestMidi,
      buffer,
      semitoneDiff: targetMidi - bestMidi,
    };
  }

  public preload(getAudioContext: () => AudioContext): Promise<void> {
    if (this.status === 'ready') {
      return Promise.resolve();
    }
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    this.status = 'loading';
    this.emit();

    const coreEntries = PIANO_SAMPLE_ENTRIES.filter(
      (e) => e.midi >= CORE_MIN_MIDI && e.midi <= CORE_MAX_MIDI
    );
    const outerEntries = PIANO_SAMPLE_ENTRIES.filter(
      (e) => e.midi < CORE_MIN_MIDI || e.midi > CORE_MAX_MIDI
    );

    this.inFlightPromise = (async () => {
      try {
        // Stage 1: Core octaves (C3–C5) with concurrency 4
        await this.loadBatch(coreEntries, getAudioContext, 4);
        if (this.buffers.size > 0) {
          this.coreReady = true;
          this.emit();
        }

        // Stage 2: Remaining octaves in background with concurrency 4
        await this.loadBatch(outerEntries, getAudioContext, 4);

        if (this.buffers.size > 0) {
          this.status = 'ready';
        } else {
          this.status = 'error';
        }
        this.emit();
      } catch (err) {
        console.warn('[PianoSampleLoader] Preload error:', err);
        this.status = this.buffers.size > 0 ? 'ready' : 'error';
        this.emit();
      } finally {
        this.inFlightPromise = null;
      }
    })();

    return this.inFlightPromise;
  }

  private async loadBatch(
    entries: PianoSampleEntry[],
    getAudioContext: () => AudioContext,
    concurrency: number
  ): Promise<void> {
    const queue = entries.filter((e) => !this.buffers.has(e.midi));
    if (queue.length === 0) return;

    let cursor = 0;

    const worker = async () => {
      while (cursor < queue.length) {
        const entry = queue[cursor++];
        if (!entry) break;
        await this.loadSingleSample(entry, getAudioContext);
      }
    };

    const workers = Array.from(
      { length: Math.min(concurrency, queue.length) },
      () => worker()
    );
    await Promise.all(workers);
  }

  private async loadSingleSample(
    entry: PianoSampleEntry,
    getAudioContext: () => AudioContext
  ): Promise<void> {
    try {
      const url = `${BASE_PATH}${entry.file}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      const arrayBuffer = await res.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await decodeAudioBufferCompat(ctx, arrayBuffer);
      this.buffers.set(entry.midi, decoded);
      this.emit();
    } catch (err) {
      console.warn(`[PianoSampleLoader] Failed to load ${entry.file}:`, err);
    }
  }
}

/**
 * Safari/WebKit compatibility wrapper for decodeAudioData (supports both Promise and callback forms).
 */
function decodeAudioBufferCompat(
  ctx: AudioContext,
  arrayBuffer: ArrayBuffer
): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    const maybePromise = ctx.decodeAudioData(
      arrayBuffer,
      (decoded) => resolve(decoded),
      (err) => reject(err ?? new Error('decodeAudioData failed'))
    );
    if (maybePromise && typeof (maybePromise as Promise<AudioBuffer>).then === 'function') {
      (maybePromise as Promise<AudioBuffer>).then(resolve, reject);
    }
  });
}

export const pianoSampleLoader = new PianoSampleLoader();
