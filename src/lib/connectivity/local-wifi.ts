/**
 * WIBLUCHAT Local Wi-Fi Relay Client
 *
 * Websites cannot silently scan devices on a router's LAN without a local daemon
 * (e.g., an mDNS/WebSocket relay service running on the local network).
 * This module provides an explicit, consent-gated WebSocket client that connects
 * ONLY to a local/LAN endpoint specified by the user.
 */

export type LocalRelayStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

export interface LocalRelayMessage {
  id: string;
  from: string;
  text: string;
  timestamp: string;
}

export function validateLocalRelayUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol !== "ws:" && url.protocol !== "wss:") {
      return "Local relay URL must start with ws:// or wss://";
    }
    return null;
  } catch {
    return "Enter a valid WebSocket URL (for example: ws://192.168.1.50:8787).";
  }
}

export class LocalWifiRelayClient {
  private ws: WebSocket | null = null;

  connect(
    url: string,
    identity: { username: string; roomCode: string },
    handlers: {
      onStatus: (status: LocalRelayStatus, detail?: string) => void;
      onMessage: (msg: LocalRelayMessage) => void;
    }
  ) {
    this.disconnect();
    const err = validateLocalRelayUrl(url);
    if (err) {
      handlers.onStatus("error", err);
      return;
    }

    handlers.onStatus("connecting", `Connecting to ${url}...`);
    try {
      const ws = new WebSocket(url.trim());
      this.ws = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "join",
            username: identity.username,
            roomCode: identity.roomCode,
          })
        );
        handlers.onStatus("connected", `Connected to local relay (${url})`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          if (data.type === "message" && typeof data.text === "string") {
            handlers.onMessage({
              id: data.id || crypto.randomUUID(),
              from: data.from || "lan-peer",
              text: data.text,
              timestamp: data.timestamp || new Date().toISOString(),
            });
          }
        } catch {
          // Ignore malformed frames
        }
      };

      ws.onerror = () => {
        handlers.onStatus(
          "error",
          "Could not reach local WebSocket relay. Verify the LAN service is running and reachable."
        );
      };

      ws.onclose = () => {
        handlers.onStatus("disconnected", "Disconnected from local relay.");
      };
    } catch (e) {
      handlers.onStatus(
        "error",
        e instanceof Error ? e.message : "Failed to open local WebSocket."
      );
    }
  }

  sendMessage(username: string, roomCode: string, text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error("Local Wi-Fi relay is not connected.");
    }
    const payload = {
      type: "message",
      id: crypto.randomUUID(),
      from: username,
      roomCode,
      text,
      timestamp: new Date().toISOString(),
    };
    this.ws.send(JSON.stringify(payload));
    return payload;
  }

  disconnect() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
