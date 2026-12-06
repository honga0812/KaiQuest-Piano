import { PianoInputAdapter, PianoNoteEvent, CalibrationResult } from '../types/piano';
import { midiToFrequency, midiToNoteName, midiToSolfege, midiToNumbered } from '../utils/musicMath';
import { pianoSynth } from './pianoSynthesizer';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  transport: 'usb' | 'ble';
}

interface MIDIPort {
  id: string;
  name?: string;
  manufacturer?: string;
  state: 'connected' | 'disconnected';
  type: 'input' | 'output';
  onmidimessage?: ((event: { data: Uint8Array; target?: MIDIPort }) => void) | null;
}

interface MIDIAccessLike {
  inputs: Map<string, MIDIPort> | { forEach: (callback: (input: MIDIPort) => void) => void };
  onstatechange?: (() => void) | null;
}

const LOCAL_SYNTH_STORAGE_KEY = 'kai_piano_midi_local_synth';

export class MidiInputAdapter implements PianoInputAdapter {
  public id: 'midi' = 'midi';
  public name = 'USB / 藍牙 MIDI 鍵盤';

  private midiAccess: MIDIAccessLike | null = null;
  private startPromise: Promise<boolean> | null = null;
  private listeners: Set<(event: PianoNoteEvent) => void> = new Set();
  private noteOffListeners: Set<(midiNote: number) => void> = new Set();
  private deviceListeners: Set<(devices: MidiDeviceInfo[]) => void> = new Set();

  private usbDevices: MidiDeviceInfo[] = [];
  private externalDevices: Map<string, MidiDeviceInfo> = new Map();
  private selectedDeviceId: string | null = null; // null = listen to all connected devices
  private localSynthEnabled = true;
  private onsetCounter = 1;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(LOCAL_SYNTH_STORAGE_KEY);
        if (saved !== null) {
          this.localSynthEnabled = saved !== 'false';
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
  }

  public isStarted(): boolean {
    return this.midiAccess !== null;
  }

  public setLocalSynthEnabled(enabled: boolean): void {
    this.localSynthEnabled = enabled;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_SYNTH_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore
      }
    }
  }

  public getLocalSynthEnabled(): boolean {
    return this.localSynthEnabled;
  }

  public setSelectedDevice(id: string | null): void {
    this.selectedDeviceId = id;
    this.bindInputs();
  }

  public getSelectedDevice(): string | null {
    return this.selectedDeviceId;
  }

  /**
   * Idempotent MIDI initialization. Safe to call on app startup, mode switch, or view mount.
   */
  public async ensureStarted(): Promise<boolean> {
    if (this.midiAccess) {
      this.updateConnectedDevices();
      this.bindInputs();
      return true;
    }

    if (!this.isSupported()) {
      return false;
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = (async () => {
      try {
        await this.start();
        return true;
      } catch (err) {
        console.warn('[MidiAdapter] ensureStarted failed:', err);
        return false;
      } finally {
        this.startPromise = null;
      }
    })();

    return this.startPromise;
  }

  public async start(): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('此瀏覽器不支援 Web MIDI API。建議使用桌面 Chrome / Edge / Android Chrome，或在 iPadOS 上使用麥克風辨音或 WebMIDI Browser。');
    }

    if (this.midiAccess) {
      this.updateConnectedDevices();
      this.bindInputs();
      return;
    }

    try {
      const nav = navigator as unknown as {
        requestMIDIAccess: (options?: { sysex?: boolean }) => Promise<MIDIAccessLike>;
      };
      this.midiAccess = await nav.requestMIDIAccess({ sysex: false });

      this.updateConnectedDevices();

      this.midiAccess.onstatechange = () => {
        this.updateConnectedDevices();
        this.bindInputs();
      };

      this.bindInputs();
    } catch (err) {
      throw new Error(`無法連接 MIDI 設備: ${(err as Error).message}`);
    }
  }

  private updateConnectedDevices(): void {
    if (!this.midiAccess) {
      this.usbDevices = [];
      this.notifyDeviceListeners();
      return;
    }

    const list: MidiDeviceInfo[] = [];
    this.midiAccess.inputs.forEach((input: MIDIPort) => {
      if (input.state === 'connected') {
        const name = input.name || `MIDI Device (${input.id.slice(0, 6)})`;
        const isBleName = /bluetooth|ble/i.test(name) || /bluetooth|ble/i.test(input.manufacturer || '');
        list.push({
          id: input.id,
          name,
          manufacturer: input.manufacturer || '',
          transport: isBleName ? 'ble' : 'usb',
        });
      }
    });

    this.usbDevices = list;

    // Reset selectedDeviceId if the selected device was unplugged
    if (this.selectedDeviceId) {
      const stillPresent = this.getConnectedDevices().some((d) => d.id === this.selectedDeviceId);
      if (!stillPresent) {
        this.selectedDeviceId = null;
      }
    }

    this.notifyDeviceListeners();
  }

  public registerExternalDevice(device: MidiDeviceInfo): void {
    this.externalDevices.set(device.id, device);
    this.notifyDeviceListeners();
  }

  public unregisterExternalDevice(id: string): void {
    this.externalDevices.delete(id);
    if (this.selectedDeviceId === id) {
      this.selectedDeviceId = null;
    }
    this.notifyDeviceListeners();
  }

  public getConnectedDevices(): MidiDeviceInfo[] {
    return [...this.usbDevices, ...Array.from(this.externalDevices.values())];
  }

  public subscribeDevices(cb: (devices: MidiDeviceInfo[]) => void): () => void {
    this.deviceListeners.add(cb);
    cb(this.getConnectedDevices());
    return () => {
      this.deviceListeners.delete(cb);
    };
  }

  private notifyDeviceListeners(): void {
    const snapshot = this.getConnectedDevices();
    this.deviceListeners.forEach((cb) => cb(snapshot));
  }

  private bindInputs(): void {
    if (!this.midiAccess) return;

    this.midiAccess.inputs.forEach((input: MIDIPort) => {
      if (input.state !== 'connected') {
        input.onmidimessage = null;
        return;
      }

      if (this.selectedDeviceId && input.id !== this.selectedDeviceId) {
        input.onmidimessage = null;
        return;
      }

      input.onmidimessage = (event) => {
        if (event.data) {
          this.processMidiMessage(event.data, input.name);
        }
      };
    });
  }

  /**
   * Entry point for external MIDI transports (e.g. Web Bluetooth BLE MIDI or future Native CoreMIDI bridge).
   */
  public injectExternalMidiMessage(data: Uint8Array, deviceName?: string): void {
    if (!data || data.length < 2) return;
    // If user explicitly selected a specific USB device (not BLE), respect selection
    if (this.selectedDeviceId && !this.externalDevices.has(this.selectedDeviceId)) {
      return;
    }
    this.processMidiMessage(data, deviceName);
  }

  private processMidiMessage(data: Uint8Array, _deviceName?: string): void {
    if (!data || data.length < 2) return;

    const status = data[0];
    const command = status & 0xf0;
    const data1 = data[1] & 0x7f;
    const data2 = data.length >= 3 ? data[2] & 0x7f : 0;

    // Note On (0x90 with velocity > 0)
    if (command === 0x90 && data2 > 0) {
      const midiNote = data1;
      const velocity = data2;

      // Track 1: Instant realistic grand piano audio monitor
      if (this.localSynthEnabled) {
        pianoSynth.noteOn(midiNote, velocity / 127);
      }

      // Track 2: Broadcast PianoNoteEvent to all subscribed lessons/games/views
      const now = Date.now();
      const event: PianoNoteEvent = {
        midiNote,
        noteName: midiToNoteName(midiNote),
        solfege: midiToSolfege(midiNote),
        numbered: midiToNumbered(midiNote),
        frequencyHz: midiToFrequency(midiNote),
        centsOff: 0,
        startedAtMs: now,
        velocity,
        confidence: 1.0,
        source: 'midi',
        onsetId: this.onsetCounter++,
      };

      this.listeners.forEach((listener) => listener(event));
      return;
    }

    // Note Off (0x80, or 0x90 with velocity === 0)
    if (command === 0x80 || (command === 0x90 && data2 === 0)) {
      const midiNote = data1;
      if (this.localSynthEnabled) {
        pianoSynth.noteOff(midiNote);
      }
      this.noteOffListeners.forEach((listener) => listener(midiNote));
      return;
    }

    // Control Change (0xB0): Sustain Pedal CC64
    if (command === 0xb0 && data1 === 64) {
      const isDown = data2 >= 64;
      if (this.localSynthEnabled) {
        pianoSynth.setSustainPedal(isDown);
      }
    }
  }

  public stop(): void {
    if (this.midiAccess) {
      this.midiAccess.inputs.forEach((input: MIDIPort) => {
        input.onmidimessage = null;
      });
      this.midiAccess.onstatechange = null;
      this.midiAccess = null;
    }
    this.usbDevices = [];
    this.notifyDeviceListeners();
  }

  public subscribe(listener: (event: PianoNoteEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeNoteOff(listener: (midiNote: number) => void): () => void {
    this.noteOffListeners.add(listener);
    return () => {
      this.noteOffListeners.delete(listener);
    };
  }

  public async calibrate(): Promise<CalibrationResult> {
    return {
      ambientNoiseFloorDb: -60,
      micSensitivity: 1.0,
      pitchToleranceCents: 15,
      middleCFrequency: 261.63,
      isCalibrated: true,
      calibratedAt: Date.now(),
    };
  }
}

export const midiAdapter = new MidiInputAdapter();
