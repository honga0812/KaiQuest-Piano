import { midiAdapter } from './midiAdapter';

/**
 * Standard Bluetooth Low Energy MIDI Service & Characteristic UUIDs
 * Defined by Apple / MIDI Manufacturers Association (MMA).
 */
export const BLE_MIDI_SERVICE_UUID = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
export const BLE_MIDI_CHARACTERISTIC_UUID = '7772e5db-3868-4112-a1a9-f2669d106bf3';

export interface BleMidiState {
  isSupported: boolean;
  isConnecting: boolean;
  isConnected: boolean;
  deviceName: string | null;
  error: string | null;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<BluetoothRemoteGATTServerLike>;
    disconnect: () => void;
  };
  addEventListener: (event: string, cb: () => void) => void;
  removeEventListener: (event: string, cb: () => void) => void;
}

interface BluetoothRemoteGATTServerLike {
  getPrimaryService: (uuid: string) => Promise<{
    getCharacteristic: (uuid: string) => Promise<BluetoothRemoteGATTCharacteristicLike>;
  }>;
}

interface BluetoothRemoteGATTCharacteristicLike {
  startNotifications: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
  stopNotifications: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
  addEventListener: (
    event: string,
    cb: (e: { target?: { value?: DataView } }) => void
  ) => void;
  removeEventListener: (
    event: string,
    cb: (e: { target?: { value?: DataView } }) => void
  ) => void;
}

class BleMidiAdapter {
  private device: BluetoothDeviceLike | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristicLike | null = null;
  private state: BleMidiState = {
    isSupported: this.checkSupported(),
    isConnecting: false,
    isConnected: false,
    deviceName: null,
    error: null,
  };
  private listeners: Set<(state: BleMidiState) => void> = new Set();

  private checkSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  public isSupported(): boolean {
    return this.checkSupported();
  }

  public getState(): BleMidiState {
    return { ...this.state };
  }

  public subscribeState(cb: (state: BleMidiState) => void): () => void {
    this.listeners.add(cb);
    cb(this.getState());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setState(partial: Partial<BleMidiState>): void {
    this.state = { ...this.state, ...partial };
    const snapshot = this.getState();
    this.listeners.forEach((cb) => cb(snapshot));
  }

  public async connect(): Promise<boolean> {
    if (!this.isSupported()) {
      this.setState({
        error: '此瀏覽器不支援 Web Bluetooth（iPadOS Safari 請使用 Bluefy / WebMIDI Browser，或使用麥克風辨音）。',
      });
      return false;
    }

    if (this.state.isConnecting) return false;

    this.setState({ isConnecting: true, error: null });

    try {
      const nav = navigator as unknown as {
        bluetooth: {
          requestDevice: (options: {
            filters: Array<{ services: string[] }>;
          }) => Promise<BluetoothDeviceLike>;
        };
      };

      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: [BLE_MIDI_SERVICE_UUID] }],
      });

      this.disconnect();

      this.device = device;
      this.device.addEventListener('gattserverdisconnected', this.handleDisconnect);

      if (!device.gatt) {
        throw new Error('藍牙裝置不支援 GATT 連線');
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_MIDI_SERVICE_UUID);
      const characteristic = await service.getCharacteristic(BLE_MIDI_CHARACTERISTIC_UUID);

      this.characteristic = characteristic;
      this.characteristic.addEventListener(
        'characteristicvaluechanged',
        this.handleCharacteristicValueChanged
      );
      await this.characteristic.startNotifications();

      const deviceName = device.name || 'Bluetooth MIDI Piano';
      midiAdapter.registerExternalDevice({
        id: `ble:${device.id}`,
        name: deviceName,
        manufacturer: 'Bluetooth LE MIDI',
        transport: 'ble',
      });

      this.setState({
        isConnecting: false,
        isConnected: true,
        deviceName,
        error: null,
      });

      return true;
    } catch (err) {
      const message = (err as Error)?.message || '藍牙連線已取消或失敗';
      // User cancelling the browser chooser isn't a fatal error
      const isCancelled = /cancel|abort/i.test(message);
      this.setState({
        isConnecting: false,
        isConnected: false,
        deviceName: null,
        error: isCancelled ? null : `藍牙 MIDI 連線失敗：${message}`,
      });
      return false;
    }
  }

  public disconnect(): void {
    if (this.characteristic) {
      try {
        this.characteristic.removeEventListener(
          'characteristicvaluechanged',
          this.handleCharacteristicValueChanged
        );
        this.characteristic.stopNotifications().catch(() => {});
      } catch {
        // Ignore
      }
      this.characteristic = null;
    }

    if (this.device) {
      const devId = `ble:${this.device.id}`;
      try {
        this.device.removeEventListener('gattserverdisconnected', this.handleDisconnect);
        if (this.device.gatt?.connected) {
          this.device.gatt.disconnect();
        }
      } catch {
        // Ignore
      }
      midiAdapter.unregisterExternalDevice(devId);
      this.device = null;
    }

    this.setState({
      isConnecting: false,
      isConnected: false,
      deviceName: null,
    });
  }

  private handleDisconnect = (): void => {
    if (this.device) {
      midiAdapter.unregisterExternalDevice(`ble:${this.device.id}`);
    }
    this.characteristic = null;
    this.device = null;
    this.setState({
      isConnecting: false,
      isConnected: false,
      deviceName: null,
    });
  };

  private handleCharacteristicValueChanged = (event: {
    target?: { value?: DataView };
  }): void => {
    const dataView = event.target?.value;
    if (!dataView || dataView.byteLength < 3) return;

    const bytes = new Uint8Array(
      dataView.buffer,
      dataView.byteOffset,
      dataView.byteLength
    );
    const messages = decodeBleMidiPacket(bytes);
    const name = this.device?.name || 'Bluetooth MIDI Piano';

    for (const msg of messages) {
      midiAdapter.injectExternalMidiMessage(msg, name);
    }
  };
}

/**
 * Decodes a standard BLE MIDI packet into one or more standard MIDI messages.
 * Format: [Header (10xxxxxx)] ([Timestamp (1xxxxxxx)] [Status (1xxxxxxx)?] [Data...])+
 * Handles multi-event packets and MIDI Running Status.
 */
export function decodeBleMidiPacket(packet: Uint8Array): Uint8Array[] {
  const results: Uint8Array[] = [];
  if (packet.length < 3) return results;

  // Byte 0 must have MSB set (Header byte)
  if ((packet[0] & 0x80) === 0) return results;

  let i = 1;
  let runningStatus = 0;

  while (i < packet.length) {
    // Timestamp byte (MSB = 1)
    if ((packet[i] & 0x80) !== 0) {
      i++;
      if (i >= packet.length) break;
    }

    // Check if next byte is a MIDI Status byte (MSB = 1)
    if ((packet[i] & 0x80) !== 0) {
      const status = packet[i];
      // Skip SysEx (0xF0..0xF7) or System Realtime (0xF8..0xFF)
      if (status >= 0xf8) {
        i++;
        continue;
      }
      if (status === 0xf0) {
        i++;
        while (i < packet.length && packet[i] !== 0xf7) i++;
        i++;
        continue;
      }
      runningStatus = status;
      i++;
    }

    if (runningStatus === 0) break;

    const cmd = runningStatus & 0xf0;
    const expectedDataLen = cmd === 0xc0 || cmd === 0xd0 ? 1 : 2;

    if (i + expectedDataLen > packet.length) break;

    // Ensure data bytes have MSB = 0
    if ((packet[i] & 0x80) !== 0) {
      continue;
    }

    if (expectedDataLen === 2) {
      if ((packet[i + 1] & 0x80) !== 0) {
        i++;
        continue;
      }
      results.push(new Uint8Array([runningStatus, packet[i], packet[i + 1]]));
      i += 2;
    } else {
      results.push(new Uint8Array([runningStatus, packet[i]]));
      i += 1;
    }
  }

  return results;
}

export const bleMidiAdapter = new BleMidiAdapter();
