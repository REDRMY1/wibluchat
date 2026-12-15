# WIBLUCHAT Native Android & Local LAN Relay Architecture

WIBLUCHAT never fabricates local Bluetooth or Wi-Fi router discovery inside a standard web browser. Instead, browser-compatible modes run directly (Web Bluetooth GATT, WebRTC P2P, Supabase Online Realtime), while broader hardware capabilities plug into well-defined extension points.

## 1. Future Android Companion Bridge (`window.WibluAndroidBridge`)

Standard web browsers cannot open classic Bluetooth RFCOMM/SPP sockets or advertise a BLE GATT peripheral for phone-to-phone Bluetooth chat. To enable full offline phone-to-phone Bluetooth discovery and messaging in a future Android WebView/Capacitor app:

1. Expose a `@JavascriptInterface` named `WibluAndroidBridge` inside the Android WebView hosting WIBLUCHAT.
2. Implement the following bridge methods on Android (using `BluetoothAdapter`, `BluetoothLeAdvertiser`, and `BluetoothSocket` with `BLUETOOTH_SCAN` / `BLUETOOTH_CONNECT` runtime permissions):
   - `isAvailable(): boolean`
   - `startDiscovery(): void` (emits explicit nearby WIBLUCHAT-capable devices to a JS callback)
   - `requestPairing(deviceAddress: string): void`
   - `sendMessage(deviceAddress: string, utf8Payload: string): void`
   - `disconnect(deviceAddress: string): void`
3. Update `src/lib/connectivity/bluetooth.ts` to delegate to `window.WibluAndroidBridge` whenever `inspectBluetoothCapabilities().nativeAndroidBridgeDetected === true`.

## 2. Optional Self-Hosted Local Wi-Fi LAN Relay

Websites cannot scan a Wi-Fi router's ARP table or open raw UDP multicast/mDNS sockets from browser JS. When users want purely local same-router group or 1:1 messaging without internet access:

1. Run a lightweight Node.js / Go WebSocket + mDNS (`_wibluchat._tcp.local`) relay service on a local laptop, Raspberry Pi, or router container (e.g., listening on `ws://192.168.1.50:8787`).
2. Expected JSON wire protocol used by `LocalWifiRelayClient` (`src/lib/connectivity/local-wifi.ts`):
   - Client -> Server on connect:
     ```json
     { "type": "join", "username": "alice", "roomCode": "local-room" }
     ```
   - Client -> Server / Server -> Room Peers on message:
     ```json
     {
       "type": "message",
       "id": "uuid",
       "from": "alice",
       "roomCode": "local-room",
       "text": "Hello over local Wi-Fi!",
       "timestamp": "2026-12-15T16:30:00.000Z"
     }
     ```
3. Users explicitly enter their LAN relay URL in **Connection Modes -> Wi-Fi Local -> Local LAN Relay** and approve the connection.
