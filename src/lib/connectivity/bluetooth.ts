/**
 * WIBLUCHAT Web Bluetooth & Native Android Bridge Abstraction
 *
 * IMPORTANT:
 * - Browsers do NOT allow passive background Bluetooth scanning or classic RFCOMM SPP.
 * - Web Bluetooth requires HTTPS (or localhost), Chromium-based browsers, and an explicit user gesture.
 * - Broader phone-to-phone Bluetooth communication is designed to plug into a future Android
 *   companion bridge implementing BluetoothTransport.
 */

export const WIBLU_BLE_SERVICE_UUID = "9b8f1000-4a1d-4e3b-8a2c-77c8d9e0f100";
export const WIBLU_BLE_TX_CHAR_UUID = "9b8f1001-4a1d-4e3b-8a2c-77c8d9e0f100";
export const WIBLU_BLE_RX_CHAR_UUID = "9b8f1002-4a1d-4e3b-8a2c-77c8d9e0f100";

// Standard community BLE serial/UART profiles for compatible peripherals
export const NORDIC_UART_SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
export const NORDIC_UART_RX_CHAR_UUID = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
export const NORDIC_UART_TX_CHAR_UUID = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

export const FFE0_SERIAL_SERVICE_UUID = 0xffe0;
export const FFE1_SERIAL_CHAR_UUID = 0xffe1;

export interface BluetoothCapabilities {
  supported: boolean;
  secureContext: boolean;
  adapterAvailable: boolean | null;
  nativeAndroidBridgeDetected: boolean;
  reason: string;
}

export interface BluetoothDeviceSummary {
  id: string;
  name: string;
  gattAvailable: boolean;
}

export type BluetoothConnectionState =
  | "idle"
  | "scanning"
  | "awaiting_approval"
  | "connecting"
  | "connected_messaging_ready"
  | "connected_no_messaging_service"
  | "disconnected"
  | "error";

export interface BluetoothMessage {
  id: string;
  direction: "incoming" | "outgoing" | "system";
  text: string;
  timestamp: string;
}

// Minimal Web Bluetooth typings for TypeScript without extra global packages
interface WebBluetoothCharacteristic {
  value?: DataView;
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
    indicate: boolean;
  };
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
  writeValue?(value: BufferSource): Promise<void>;
  startNotifications(): Promise<WebBluetoothCharacteristic>;
  addEventListener(type: string, listener: (ev: Event) => void): void;
}

interface WebBluetoothService {
  getCharacteristic(uuid: string | number): Promise<WebBluetoothCharacteristic>;
}

interface WebBluetoothGattServer {
  connected: boolean;
  connect(): Promise<WebBluetoothGattServer>;
  disconnect(): void;
  getPrimaryService(uuid: string | number): Promise<WebBluetoothService>;
}

interface WebBluetoothDevice {
  id: string;
  name?: string;
  gatt?: WebBluetoothGattServer;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    getAvailability?: () => Promise<boolean>;
    requestDevice(options: {
      filters?: Array<{ services?: Array<string | number> }>;
      optionalServices?: Array<string | number>;
      acceptAllDevices?: boolean;
    }): Promise<WebBluetoothDevice>;
  };
}

declare global {
  interface Window {
    WibluAndroidBridge?: {
      isAvailable: () => boolean;
      version?: string;
    };
  }
}

export async function inspectBluetoothCapabilities(): Promise<BluetoothCapabilities> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      supported: false,
      secureContext: false,
      adapterAvailable: null,
      nativeAndroidBridgeDetected: false,
      reason: "Bluetooth inspection requires a browser environment.",
    };
  }

  const nativeAndroidBridgeDetected = Boolean(
    window.WibluAndroidBridge?.isAvailable?.()
  );
  const secureContext = window.isSecureContext;
  const nav = navigator as NavigatorWithBluetooth;

  if (!secureContext) {
    return {
      supported: false,
      secureContext: false,
      adapterAvailable: null,
      nativeAndroidBridgeDetected,
      reason:
        "Web Bluetooth requires a secure HTTPS context (or localhost during development).",
    };
  }

  if (!nav.bluetooth) {
    return {
      supported: false,
      secureContext: true,
      adapterAvailable: false,
      nativeAndroidBridgeDetected,
      reason:
        "This browser does not implement the Web Bluetooth API (supported on Chrome, Edge, Opera on Desktop/Android; not supported on Firefox or iOS Safari).",
    };
  }

  let adapterAvailable: boolean | null = null;
  try {
    if (typeof nav.bluetooth.getAvailability === "function") {
      adapterAvailable = await nav.bluetooth.getAvailability();
    }
  } catch {
    adapterAvailable = null;
  }

  if (adapterAvailable === false) {
    return {
      supported: true,
      secureContext: true,
      adapterAvailable: false,
      nativeAndroidBridgeDetected,
      reason:
        "No active Bluetooth adapter detected or Bluetooth permission is blocked on this device.",
    };
  }

  return {
    supported: true,
    secureContext: true,
    adapterAvailable,
    nativeAndroidBridgeDetected,
    reason:
      "Web Bluetooth API is available. Click Scan to request explicit device pairing.",
  };
}

export class WebBluetoothSession {
  private device: WebBluetoothDevice | null = null;
  private writeChar: WebBluetoothCharacteristic | null = null;
  private notifyChar: WebBluetoothCharacteristic | null = null;
  private onDisconnectCb?: () => void;
  private onMessageCb?: (text: string) => void;

  async requestCompatibleDevice(
    filterMode: "messaging_only" | "all_with_optional_services"
  ): Promise<BluetoothDeviceSummary> {
    const nav = navigator as NavigatorWithBluetooth;
    if (!nav.bluetooth) {
      throw new Error("Web Bluetooth API is not supported in this browser.");
    }

    const optionalServices = [
      WIBLU_BLE_SERVICE_UUID,
      NORDIC_UART_SERVICE_UUID,
      FFE0_SERIAL_SERVICE_UUID,
    ];

    const device = await nav.bluetooth.requestDevice(
      filterMode === "messaging_only"
        ? {
            filters: [
              { services: [WIBLU_BLE_SERVICE_UUID] },
              { services: [NORDIC_UART_SERVICE_UUID] },
              { services: [FFE0_SERIAL_SERVICE_UUID] },
            ],
            optionalServices,
          }
        : {
            acceptAllDevices: true,
            optionalServices,
          }
    );

    this.device = device;
    return {
      id: device.id,
      name: device.name?.trim() || "Unnamed BLE Device",
      gattAvailable: Boolean(device.gatt),
    };
  }

  async connectWithApproval(
    onMessage: (text: string) => void,
    onDisconnect: () => void
  ): Promise<{ messagingReady: boolean; serviceName: string | null }> {
    if (!this.device || !this.device.gatt) {
      throw new Error("Selected device does not expose a GATT server.");
    }

    this.onMessageCb = onMessage;
    this.onDisconnectCb = onDisconnect;

    this.device.addEventListener("gattserverdisconnected", this.handleDisconnect);

    const server = await this.device.gatt.connect();
    if (!server.connected) {
      throw new Error("GATT connection failed to stay open.");
    }

    // Attempt compatible messaging services in priority order
    const candidates: Array<{
      name: string;
      service: string | number;
      tx: string | number;
      rx: string | number;
    }> = [
      {
        name: "WIBLUCHAT GATT v1",
        service: WIBLU_BLE_SERVICE_UUID,
        tx: WIBLU_BLE_TX_CHAR_UUID,
        rx: WIBLU_BLE_RX_CHAR_UUID,
      },
      {
        name: "Nordic UART Service (NUS)",
        service: NORDIC_UART_SERVICE_UUID,
        tx: NORDIC_UART_RX_CHAR_UUID,
        rx: NORDIC_UART_TX_CHAR_UUID,
      },
      {
        name: "BLE Serial (FFE0/FFE1)",
        service: FFE0_SERIAL_SERVICE_UUID,
        tx: FFE1_SERIAL_CHAR_UUID,
        rx: FFE1_SERIAL_CHAR_UUID,
      },
    ];

    for (const candidate of candidates) {
      try {
        const svc = await server.getPrimaryService(candidate.service);
        const writeChar = await svc.getCharacteristic(candidate.tx);
        const notifyChar =
          candidate.tx === candidate.rx
            ? writeChar
            : await svc.getCharacteristic(candidate.rx);

        this.writeChar = writeChar;
        this.notifyChar = notifyChar;

        if (notifyChar.properties.notify || notifyChar.properties.indicate) {
          await notifyChar.startNotifications();
          notifyChar.addEventListener(
            "characteristicvaluechanged",
            this.handleIncomingValue
          );
        }

        return { messagingReady: true, serviceName: candidate.name };
      } catch {
        // Service not present on this peripheral; try next candidate
      }
    }

    return { messagingReady: false, serviceName: null };
  }

  async sendText(text: string): Promise<void> {
    if (!this.device?.gatt?.connected || !this.writeChar) {
      throw new Error("No active Bluetooth messaging characteristic connected.");
    }
    const encoder = new TextEncoder();
    const bytes = encoder.encode(text);

    if (
      this.writeChar.properties.writeWithoutResponse &&
      this.writeChar.writeValueWithoutResponse
    ) {
      await this.writeChar.writeValueWithoutResponse(bytes);
    } else if (this.writeChar.writeValueWithResponse) {
      await this.writeChar.writeValueWithResponse(bytes);
    } else if (this.writeChar.writeValue) {
      await this.writeChar.writeValue(bytes);
    } else {
      throw new Error("Connected characteristic does not support writing.");
    }
  }

  disconnect(): void {
    if (this.device) {
      this.device.removeEventListener(
        "gattserverdisconnected",
        this.handleDisconnect
      );
      if (this.device.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    }
    this.writeChar = null;
    this.notifyChar = null;
    this.device = null;
  }

  private handleDisconnect = () => {
    this.writeChar = null;
    this.notifyChar = null;
    this.onDisconnectCb?.();
  };

  private handleIncomingValue = (ev: Event) => {
    const target = ev.target as unknown as WebBluetoothCharacteristic;
    if (!target?.value) return;
    const decoder = new TextDecoder();
    const text = decoder.decode(target.value);
    if (text) {
      this.onMessageCb?.(text);
    }
  };
}
