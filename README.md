# WIBLUCHAT

**Connect Nearby. Chat Freely.**

Zero-history, zero-database peer-to-peer messaging platform built with **Next.js 16**, **TypeScript**, **Tailwind CSS**, **WebRTC**, and **Web Bluetooth**.

## Key Features

- **Zero Accounts / Zero Profiles**: Open `/chat` directly with a temporary session name—no registration, no login, no Supabase or database setup required.
- **Zero Chat History & Instant Wipe**: Messages stay purely in browser memory (RAM). Click **Wipe Chat** to erase messages on both peers simultaneously, or close/refresh the tab to leave zero trace.
- **Direct WebRTC Peer-to-Peer**: Connect via live visible user list, 6-character pairing code / QR code, or zero-server manual Offer/Answer tokens.
- **Local Wi-Fi LAN Relay**: Optional self-hosted WebSocket relay client (`ws://192.168.x.x:port`).
- **Bluetooth Mode**: Honest Web Bluetooth API GATT scanning, user approval, and text messaging where supported by your browser.

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Start Connecting** (or open [http://localhost:3000/chat](http://localhost:3000/chat) in two browser tabs or two devices on the same Wi-Fi network).

## Production Build

```bash
npm run lint
npm run build
npm start
```
