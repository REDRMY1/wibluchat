/**
 * WIBLUCHAT WebRTC Peer-to-Peer DataChannel Engine
 *
 * - Establishes direct RTCPeerConnection + RTCDataChannel connections.
 * - Supports live chat messages, typing indicators, and instant mutual "wipe" packets.
 * - Zero database or disk persistence.
 */

export interface PeerMessage {
  id: string;
  sender: "local" | "peer" | "system";
  senderName?: string;
  text: string;
  replyToText?: string;
  timestamp: string;
}

export function getIceServers(): RTCIceServer[] {
  const raw = process.env.NEXT_PUBLIC_WEBRTC_ICE_SERVERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore malformed env
    }
  }
  return [{ urls: "stun:stun.l.google.com:19302" }];
}

export function generatePairingCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export interface WebRtcCallbacks {
  onStateChange: (state: RTCPeerConnectionState) => void;
  onChannelOpen: () => void;
  onChannelClose: () => void;
  onMessage: (msg: PeerMessage) => void;
  onTyping?: (senderName: string) => void;
  onRemoteWipe?: () => void;
  onIceCandidate?: (candidate: RTCIceCandidateInit) => void;
}

export class WebRtcDirectSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private callbacks: WebRtcCallbacks;

  constructor(callbacks: WebRtcCallbacks) {
    this.callbacks = callbacks;
  }

  private createPeerConnection() {
    this.close();
    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    this.pc = pc;

    pc.onconnectionstatechange = () => {
      this.callbacks.onStateChange(pc.connectionState);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.callbacks.onIceCandidate?.(event.candidate.toJSON());
      }
    };

    pc.ondatachannel = (event) => {
      this.attachDataChannel(event.channel);
    };

    return pc;
  }

  private attachDataChannel(channel: RTCDataChannel) {
    this.dc = channel;
    channel.onopen = () => {
      this.callbacks.onChannelOpen();
    };
    channel.onclose = () => {
      this.callbacks.onChannelClose();
    };
    channel.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data));
        if (parsed.kind === "typing") {
          this.callbacks.onTyping?.(String(parsed.senderName || "Peer"));
          return;
        }
        if (parsed.kind === "wipe") {
          this.callbacks.onRemoteWipe?.();
          return;
        }
        this.callbacks.onMessage({
          id: parsed.id || crypto.randomUUID(),
          sender: "peer",
          senderName: parsed.senderName ? String(parsed.senderName) : undefined,
          text: String(parsed.text ?? ""),
          replyToText: parsed.replyToText
            ? String(parsed.replyToText)
            : undefined,
          timestamp: parsed.timestamp || new Date().toISOString(),
        });
      } catch {
        this.callbacks.onMessage({
          id: crypto.randomUUID(),
          sender: "peer",
          text: String(event.data),
          timestamp: new Date().toISOString(),
        });
      }
    };
  }

  async createOffer(
    waitForIceGathering = false
  ): Promise<RTCSessionDescriptionInit> {
    const pc = this.createPeerConnection();
    const dc = pc.createDataChannel("wibluchat-p2p", { ordered: true });
    this.attachDataChannel(dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    if (waitForIceGathering) {
      await this.waitForIceComplete(pc);
    }

    return pc.localDescription!.toJSON();
  }

  async acceptOfferAndCreateAnswer(
    offer: RTCSessionDescriptionInit,
    waitForIceGathering = false
  ): Promise<RTCSessionDescriptionInit> {
    const pc = this.createPeerConnection();
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    if (waitForIceGathering) {
      await this.waitForIceComplete(pc);
    }

    return pc.localDescription!.toJSON();
  }

  async applyAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.pc) throw new Error("No active peer connection.");
    await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc) return;
    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore stale ICE candidates during teardown
    }
  }

  sendMessage(
    text: string,
    senderName?: string,
    replyToText?: string
  ): PeerMessage {
    if (!this.dc || this.dc.readyState !== "open") {
      throw new Error("Peer-to-peer DataChannel is not open.");
    }
    const payload: PeerMessage = {
      id: crypto.randomUUID(),
      sender: "local",
      senderName,
      text,
      replyToText,
      timestamp: new Date().toISOString(),
    };
    this.dc.send(JSON.stringify({ kind: "chat", ...payload }));
    return payload;
  }

  sendTyping(senderName: string) {
    if (this.dc?.readyState === "open") {
      this.dc.send(JSON.stringify({ kind: "typing", senderName }));
    }
  }

  sendWipe() {
    if (this.dc?.readyState === "open") {
      this.dc.send(JSON.stringify({ kind: "wipe" }));
    }
  }

  isChannelOpen(): boolean {
    return this.dc?.readyState === "open";
  }

  close() {
    try {
      this.dc?.close();
    } catch {
      // ignore
    }
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
    this.dc = null;
    this.pc = null;
  }

  private waitForIceComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === "complete") {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        pc.removeEventListener("icegatheringstatechange", check);
        resolve();
      }, 2500);

      const check = () => {
        if (pc.iceGatheringState === "complete") {
          clearTimeout(timeout);
          pc.removeEventListener("icegatheringstatechange", check);
          resolve();
        }
      };
      pc.addEventListener("icegatheringstatechange", check);
    });
  }
}
