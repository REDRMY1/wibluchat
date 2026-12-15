"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  Bluetooth,
  Check,
  Copy,
  Eraser,
  Globe,
  Loader2,
  PowerOff,
  QrCode,
  Radio,
  Reply,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smile,
  UserPlus,
  Wifi,
  X,
} from "lucide-react";
import { WibluLogo } from "@/components/brand/WibluLogo";
import {
  generatePairingCode,
  WebRtcDirectSession,
  type PeerMessage,
} from "@/lib/connectivity/webrtc";
import {
  inspectBluetoothCapabilities,
  WebBluetoothSession,
  type BluetoothCapabilities,
  type BluetoothConnectionState,
  type BluetoothDeviceSummary,
} from "@/lib/connectivity/bluetooth";
import {
  LocalWifiRelayClient,
  type LocalRelayStatus,
} from "@/lib/connectivity/local-wifi";

type TransportMode = "webrtc" | "wifi_lan" | "bluetooth";

interface LobbyPeer {
  peerId: string;
  nickname: string;
  mode: string;
}

interface IncomingSignal {
  fromPeerId: string;
  fromNickname: string;
  signalType:
    | "connect_request"
    | "connect_accept"
    | "connect_reject"
    | "offer"
    | "answer"
    | "ice"
    | "disconnect"
    | "wipe";
  roomCode?: string;
  payload?: unknown;
}

const EMOJIS = ["👍", "👋", "🔥", "💙", "😂", "🚀", "🔒", "📡", "🤝", "✅"];

function randomGuestHandle() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `User-${num}`;
}

export function EphemeralChatApp() {
  const searchParams = useSearchParams();
  const urlRoomCode = searchParams.get("code")?.trim().toUpperCase() || "";

  // Purely in-memory session state — zero persistence, zero DB, zero history
  const [peerId] = useState<string>(() => crypto.randomUUID());
  const [nickname, setNickname] = useState<string>(() => randomGuestHandle());
  const [discoverable, setDiscoverable] = useState<boolean>(true);
  const [mode, setMode] = useState<TransportMode>("webrtc");

  // Ephemeral lobby & SSE signaling state
  const [sseConnected, setSseConnected] = useState(false);
  const [lobbyPeers, setLobbyPeers] = useState<LobbyPeer[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<{
    fromPeerId: string;
    fromNickname: string;
    roomCode?: string;
  } | null>(null);

  // WebRTC P2P state
  const rtcRef = useRef<WebRtcDirectSession | null>(null);
  const remotePeerRef = useRef<{
    peerId: string;
    nickname: string;
  } | null>(null);
  const [connectedPeerName, setConnectedPeerName] = useState<string | null>(
    null
  );
  const [rtcState, setRtcState] = useState<RTCPeerConnectionState>("new");
  const [channelOpen, setChannelOpen] = useState(false);
  const [pairingCode, setPairingCode] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState(urlRoomCode);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Manual offline SDP tokens
  const [showManualSdp, setShowManualSdp] = useState(false);
  const [offlineOffer, setOfflineOffer] = useState("");
  const [offlineRemoteOffer, setOfflineRemoteOffer] = useState("");
  const [offlineAnswer, setOfflineAnswer] = useState("");
  const [offlineRemoteAnswer, setOfflineRemoteAnswer] = useState("");

  // Local Wi-Fi LAN WebSocket Relay
  const lanRef = useRef<LocalWifiRelayClient | null>(null);
  const [lanUrl, setLanUrl] = useState("ws://192.168.1.100:8787");
  const [lanRoom, setLanRoom] = useState("local-chat");
  const [lanStatus, setLanStatus] = useState<LocalRelayStatus>("disconnected");
  const [lanDetail, setLanDetail] = useState(
    "Enter a self-hosted local WebSocket relay URL (ws://...) on your Wi-Fi."
  );

  // Web Bluetooth GATT
  const btRef = useRef<WebBluetoothSession | null>(null);
  const [btCaps, setBtCaps] = useState<BluetoothCapabilities | null>(null);
  const [btState, setBtState] = useState<BluetoothConnectionState>("idle");
  const [btDevice, setBtDevice] = useState<BluetoothDeviceSummary | null>(null);
  const [btServiceName, setBtServiceName] = useState<string | null>(null);

  // Ephemeral chat thread (RAM only)
  const [messages, setMessages] = useState<PeerMessage[]>([]);
  const [composerText, setComposerText] = useState("");
  const [replyTo, setReplyTo] = useState<PeerMessage | null>(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const [peerTyping, setPeerTyping] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<"connect" | "chat">(
    "connect"
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  // Inspect Bluetooth capability on mount
  useEffect(() => {
    inspectBluetoothCapabilities().then(setBtCaps);
    return () => {
      rtcRef.current?.close();
      btRef.current?.disconnect();
      lanRef.current?.disconnect();
    };
  }, []);

  // Auto-scroll messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function pushSystemMessage(text: string) {
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        sender: "system",
        text,
        timestamp: new Date().toISOString(),
      },
    ]);
  }

  function wipeChatLocalOnly(notice?: string) {
    setMessages([]);
    setReplyTo(null);
    setComposerText("");
    setPeerTyping(null);
    if (notice) {
      setStatusNotice(notice);
    }
  }

  function createRtcInstance(targetPeerId?: string) {
    const rtc = new WebRtcDirectSession({
      onStateChange: (state) => {
        setRtcState(state);
        if (state === "disconnected" || state === "failed" || state === "closed") {
          setChannelOpen(false);
          setConnectedPeerName(null);
        }
      },
      onChannelOpen: () => {
        setChannelOpen(true);
        setMobilePanel("chat");
        setStatusNotice(null);
        pushSystemMessage(
          "Direct peer-to-peer connection active. Messages exist in memory only and can be wiped anytime."
        );
      },
      onChannelClose: () => {
        setChannelOpen(false);
        setConnectedPeerName(null);
        wipeChatLocalOnly("Peer disconnected. Chat wiped with no history.");
      },
      onMessage: (msg) => {
        setMessages((prev) => [...prev, msg]);
        setPeerTyping(null);
      },
      onTyping: (name) => {
        setPeerTyping(name);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => setPeerTyping(null), 2400);
      },
      onRemoteWipe: () => {
        wipeChatLocalOnly("Peer wiped the conversation. Zero history saved.");
      },
      onIceCandidate: (candidate) => {
        const dest = targetPeerId ?? remotePeerRef.current?.peerId;
        if (!dest) return;
        void fetch("/api/ephemeral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "signal",
            fromPeerId: peerId,
            toPeerId: dest,
            signalType: "ice",
            payload: candidate,
          }),
        });
      },
    });
    rtcRef.current = rtc;
    return rtc;
  }

  // Subscribe to ephemeral SSE signaling hub
  useEffect(() => {
    const url = `/api/ephemeral?peerId=${encodeURIComponent(
      peerId
    )}&nickname=${encodeURIComponent(
      nickname
    )}&discoverable=${discoverable}&mode=online_webrtc`;

    const es = new EventSource(url);

    es.addEventListener("connected", (ev) => {
      setSseConnected(true);
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        setLobbyPeers(
          (data.peers ?? []).filter((p: LobbyPeer) => p.peerId !== peerId)
        );
      } catch {
        // ignore
      }
    });

    es.addEventListener("lobby", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        setLobbyPeers(
          (data.peers ?? []).filter((p: LobbyPeer) => p.peerId !== peerId)
        );
      } catch {
        // ignore
      }
    });

    es.addEventListener("room_peer_joined", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          roomCode: string;
          peerId: string;
          nickname: string;
        };
        setPendingIncoming({
          fromPeerId: data.peerId,
          fromNickname: data.nickname,
          roomCode: data.roomCode,
        });
      } catch {
        // ignore
      }
    });

    es.addEventListener("signal", async (ev) => {
      try {
        const sig = JSON.parse((ev as MessageEvent).data) as IncomingSignal;

        if (sig.signalType === "connect_request") {
          setPendingIncoming({
            fromPeerId: sig.fromPeerId,
            fromNickname: sig.fromNickname,
          });
          return;
        }

        if (sig.signalType === "connect_reject") {
          setStatusNotice(`${sig.fromNickname} declined the connection.`);
          remotePeerRef.current = null;
          return;
        }

        if (sig.signalType === "connect_accept") {
          remotePeerRef.current = {
            peerId: sig.fromPeerId,
            nickname: sig.fromNickname,
          };
          setConnectedPeerName(sig.fromNickname);
          const rtc = createRtcInstance(sig.fromPeerId);
          const offer = await rtc.createOffer(false);
          await fetch("/api/ephemeral", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "signal",
              fromPeerId: peerId,
              toPeerId: sig.fromPeerId,
              signalType: "offer",
              payload: offer,
            }),
          });
          return;
        }

        if (sig.signalType === "offer") {
          remotePeerRef.current = {
            peerId: sig.fromPeerId,
            nickname: sig.fromNickname,
          };
          setConnectedPeerName(sig.fromNickname);
          const rtc = createRtcInstance(sig.fromPeerId);
          const answer = await rtc.acceptOfferAndCreateAnswer(
            sig.payload as RTCSessionDescriptionInit,
            false
          );
          await fetch("/api/ephemeral", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "signal",
              fromPeerId: peerId,
              toPeerId: sig.fromPeerId,
              signalType: "answer",
              payload: answer,
            }),
          });
          return;
        }

        if (sig.signalType === "answer") {
          await rtcRef.current?.applyAnswer(
            sig.payload as RTCSessionDescriptionInit
          );
          return;
        }

        if (sig.signalType === "ice") {
          await rtcRef.current?.addIceCandidate(
            sig.payload as RTCIceCandidateInit
          );
          return;
        }

        if (sig.signalType === "wipe") {
          wipeChatLocalOnly("Peer wiped the conversation. Zero history saved.");
          return;
        }

        if (sig.signalType === "disconnect") {
          rtcRef.current?.close();
          remotePeerRef.current = null;
          setChannelOpen(false);
          setConnectedPeerName(null);
          wipeChatLocalOnly("Peer ended the session. Chat wiped.");
        }
      } catch {
        // ignore malformed signal
      }
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
    };
    // Intentionally connect SSE once per peerId; presence updates go via POST
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerId]);

  // Sync nickname / discoverable changes without resetting SSE
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetch("/api/ephemeral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_presence",
          peerId,
          nickname: nickname.trim() || "Guest",
          discoverable,
          mode: "online_webrtc",
        }),
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [peerId, nickname, discoverable]);

  async function requestPeerConnection(target: LobbyPeer) {
    setStatusNotice(`Waiting for ${target.nickname} to approve...`);
    remotePeerRef.current = {
      peerId: target.peerId,
      nickname: target.nickname,
    };
    await fetch("/api/ephemeral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signal",
        fromPeerId: peerId,
        toPeerId: target.peerId,
        signalType: "connect_request",
      }),
    });
  }

  async function approveIncomingPeer() {
    if (!pendingIncoming) return;
    const { fromPeerId, fromNickname } = pendingIncoming;
    setPendingIncoming(null);
    remotePeerRef.current = { peerId: fromPeerId, nickname: fromNickname };
    setConnectedPeerName(fromNickname);

    await fetch("/api/ephemeral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signal",
        fromPeerId: peerId,
        toPeerId: fromPeerId,
        signalType: "connect_accept",
      }),
    });
  }

  async function rejectIncomingPeer() {
    if (!pendingIncoming) return;
    const { fromPeerId } = pendingIncoming;
    setPendingIncoming(null);
    await fetch("/api/ephemeral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signal",
        fromPeerId: peerId,
        toPeerId: fromPeerId,
        signalType: "connect_reject",
      }),
    });
  }

  async function handleGeneratePairingCode() {
    const code = generatePairingCode();
    setPairingCode(code);
    setStatusNotice(`Pairing room ${code} open. Share code or QR to connect.`);

    const shareUrl = `${window.location.origin}/chat?code=${code}`;
    QRCode.toDataURL(shareUrl, {
      width: 180,
      margin: 2,
      color: { dark: "#e2e8f0", light: "#050b1d" },
    })
      .then(setQrDataUrl)
      .catch(() => {});

    await fetch("/api/ephemeral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "join_room",
        peerId,
        roomCode: code,
      }),
    });
  }

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length < 4) return;
    setStatusNotice(`Requesting pairing in room ${code}...`);
    const res = await fetch("/api/ephemeral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "join_room",
        peerId,
        roomCode: code,
      }),
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.members) && data.members.length === 0) {
      setStatusNotice(
        `Joined code ${code}. Waiting for another user to open this code.`
      );
    }
  }

  // Manual Offline SDP handlers
  async function handleCreateOfflineOffer() {
    const rtc = createRtcInstance();
    const offer = await rtc.createOffer(true);
    setOfflineOffer(btoa(JSON.stringify(offer)));
    setConnectedPeerName("Offline P2P Peer");
  }

  async function handleCreateOfflineAnswer() {
    try {
      const offer = JSON.parse(atob(offlineRemoteOffer.trim()));
      const rtc = createRtcInstance();
      const answer = await rtc.acceptOfferAndCreateAnswer(offer, true);
      setOfflineAnswer(btoa(JSON.stringify(answer)));
      setConnectedPeerName("Offline P2P Peer");
    } catch {
      setStatusNotice("Invalid Offer token.");
    }
  }

  async function handleApplyOfflineAnswer() {
    try {
      const answer = JSON.parse(atob(offlineRemoteAnswer.trim()));
      await rtcRef.current?.applyAnswer(answer);
    } catch {
      setStatusNotice("Invalid Answer token.");
    }
  }

  // Local LAN WebSocket Relay
  function handleConnectLan(e: React.FormEvent) {
    e.preventDefault();
    if (!lanRef.current) lanRef.current = new LocalWifiRelayClient();
    lanRef.current.connect(
      lanUrl,
      { username: nickname, roomCode: lanRoom },
      {
        onStatus: (st, detail) => {
          setLanStatus(st);
          if (detail) setLanDetail(detail);
          if (st === "connected") {
            setConnectedPeerName(`LAN Room: ${lanRoom}`);
            setMobilePanel("chat");
            pushSystemMessage("Connected to Local LAN relay (no history saved).");
          }
        },
        onMessage: (msg) => {
          setMessages((prev) => [
            ...prev,
            {
              id: msg.id,
              sender: msg.from === nickname ? "local" : "peer",
              senderName: msg.from,
              text: msg.text,
              timestamp: msg.timestamp,
            },
          ]);
        },
      }
    );
  }

  // Bluetooth GATT handlers
  async function handleBluetoothScan() {
    setStatusNotice(null);
    setBtState("scanning");
    try {
      const session = new WebBluetoothSession();
      btRef.current = session;
      const summary = await session.requestCompatibleDevice(
        "all_with_optional_services"
      );
      setBtDevice(summary);
      setBtState("awaiting_approval");
    } catch (err) {
      setBtState("idle");
      setStatusNotice(
        err instanceof Error
          ? err.message
          : "Bluetooth scan cancelled or unsupported."
      );
    }
  }

  async function handleApproveBluetooth() {
    if (!btRef.current) return;
    setBtState("connecting");
    try {
      const res = await btRef.current.connectWithApproval(
        (text) => {
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              sender: "peer",
              senderName: btDevice?.name || "BLE Device",
              text,
              timestamp: new Date().toISOString(),
            },
          ]);
        },
        () => {
          setBtState("disconnected");
          setConnectedPeerName(null);
          wipeChatLocalOnly("Bluetooth device disconnected. Chat wiped.");
        }
      );

      if (res.messagingReady) {
        setBtServiceName(res.serviceName);
        setBtState("connected_messaging_ready");
        setConnectedPeerName(btDevice?.name || "BLE Device");
        setMobilePanel("chat");
        pushSystemMessage(
          `Connected via ${res.serviceName}. Ephemeral BLE chat ready.`
        );
      } else {
        setBtState("connected_no_messaging_service");
        setStatusNotice(
          `Connected to ${btDevice?.name}, but no compatible GATT messaging service was found.`
        );
      }
    } catch (err) {
      setBtState("error");
      setStatusNotice(
        err instanceof Error ? err.message : "Bluetooth GATT connection failed."
      );
    }
  }

  // Unified Chat Actions
  const isAnyTransportReady =
    (mode === "webrtc" && channelOpen) ||
    (mode === "wifi_lan" && lanStatus === "connected") ||
    (mode === "bluetooth" && btState === "connected_messaging_ready");

  function handleTyping() {
    if (mode !== "webrtc" || !rtcRef.current?.isChannelOpen()) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1400) return;
    lastTypingSentRef.current = now;
    rtcRef.current.sendTyping(nickname);
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const clean = composerText.trim();
    if (!clean || !isAnyTransportReady) return;

    setComposerText("");
    setShowEmojis(false);

    try {
      if (mode === "webrtc") {
        const sent = rtcRef.current!.sendMessage(
          clean,
          nickname,
          replyTo?.text
        );
        setMessages((prev) => [...prev, sent]);
      } else if (mode === "wifi_lan") {
        const sent = lanRef.current!.sendMessage(nickname, lanRoom, clean);
        setMessages((prev) => [
          ...prev,
          {
            id: sent.id,
            sender: "local",
            senderName: nickname,
            text: sent.text,
            timestamp: sent.timestamp,
          },
        ]);
      } else if (mode === "bluetooth") {
        await btRef.current!.sendText(clean);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            sender: "local",
            senderName: nickname,
            text: clean,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
      setReplyTo(null);
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : "Failed to send message."
      );
      setComposerText(clean);
    }
  }

  function handleWipeChat() {
    if (mode === "webrtc" && rtcRef.current?.isChannelOpen()) {
      rtcRef.current.sendWipe();
    } else if (mode === "webrtc" && remotePeerRef.current) {
      void fetch("/api/ephemeral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signal",
          fromPeerId: peerId,
          toPeerId: remotePeerRef.current.peerId,
          signalType: "wipe",
        }),
      });
    }
    wipeChatLocalOnly("Chat wiped for both peers. Zero history saved.");
  }

  function handleDisconnectAndWipe() {
    if (mode === "webrtc") {
      if (remotePeerRef.current) {
        void fetch("/api/ephemeral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "signal",
            fromPeerId: peerId,
            toPeerId: remotePeerRef.current.peerId,
            signalType: "disconnect",
          }),
        });
      }
      rtcRef.current?.close();
      remotePeerRef.current = null;
      setChannelOpen(false);
    } else if (mode === "wifi_lan") {
      lanRef.current?.disconnect();
      setLanStatus("disconnected");
    } else if (mode === "bluetooth") {
      btRef.current?.disconnect();
      setBtState("disconnected");
    }

    setConnectedPeerName(null);
    wipeChatLocalOnly("Disconnected and wiped all messages.");
    setMobilePanel("connect");
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#040816] text-slate-100">
      {/* TOP BAR */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 bg-[#060c20]/90 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/">
            <WibluLogo size="sm" />
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero History • RAM Only
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile Connect / Chat toggle */}
          <div className="flex rounded-xl border border-white/10 bg-[#050b1d] p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobilePanel("connect")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                mobilePanel === "connect"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400"
              }`}
            >
              Connect
            </button>
            <button
              type="button"
              onClick={() => setMobilePanel("chat")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                mobilePanel === "chat"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400"
              }`}
            >
              Chat
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              isAnyTransportReady
                ? "bg-emerald-500/15 text-emerald-300"
                : sseConnected
                  ? "bg-blue-500/15 text-blue-300"
                  : "bg-slate-800 text-slate-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isAnyTransportReady
                  ? "bg-emerald-400"
                  : sseConnected
                    ? "bg-blue-400"
                    : "bg-slate-500"
              }`}
            />
            {isAnyTransportReady
              ? "Peer Connected"
              : sseConnected
                ? "Ready to Pair"
                : "Offline"}
          </span>
        </div>
      </header>

      {/* INCOMING CONNECTION CONSENT BANNER */}
      {pendingIncoming && (
        <div className="border-b border-cyan-500/35 bg-cyan-500/10 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-white">
              <Radio className="h-4 w-4 text-cyan-300" />
              <span>
                <strong>{pendingIncoming.fromNickname}</strong> wants to start
                an ephemeral direct chat
                {pendingIncoming.roomCode
                  ? ` (Room ${pendingIncoming.roomCode})`
                  : ""}
                .
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={approveIncomingPeer}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Check className="h-3.5 w-3.5" />
                Accept &amp; Connect
              </button>
              <button
                type="button"
                onClick={rejectIncomingPeer}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: INSTANT CONNECT */}
        <aside
          className={`w-full shrink-0 flex-col border-r border-white/10 bg-[#050b1d] overflow-y-auto p-4 space-y-5 lg:flex lg:w-96 ${
            mobilePanel === "connect" ? "flex" : "hidden"
          }`}
        >
          {/* Ephemeral Handle (no signup/profile) */}
          <div className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="temp-name"
                className="text-xs font-semibold text-slate-300 uppercase tracking-wider"
              >
                Your Temporary Name
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-cyan-300">
                <input
                  type="checkbox"
                  checked={discoverable}
                  onChange={(e) => setDiscoverable(e.target.checked)}
                  className="accent-cyan-400"
                />
                Visible
              </label>
            </div>
            <input
              id="temp-name"
              type="text"
              maxLength={28}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter temporary name..."
              className="w-full rounded-xl border border-white/10 bg-[#040816] px-3.5 py-2 text-sm font-medium text-white focus:border-blue-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400">
              No account or profile saved. Closing this tab erases everything.
            </p>
          </div>

          {/* Connection Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#070e24] p-1">
            {(
              [
                { id: "webrtc", label: "P2P / Code", icon: Globe },
                { id: "wifi_lan", label: "Wi-Fi LAN", icon: Wifi },
                { id: "bluetooth", label: "Bluetooth", icon: Bluetooth },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* MODE 1: WEBRTC P2P (DISCOVERABLE PEERS + CODE/QR + MANUAL) */}
          {mode === "webrtc" && (
            <div className="space-y-4">
              {/* Active Discoverable Peers */}
              <div className="glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                    Active Users ({lobbyPeers.length})
                  </h3>
                  <span className="text-[10px] text-cyan-300">
                    Live WebRTC P2P
                  </span>
                </div>

                {lobbyPeers.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No other visible users right now. Open another browser tab
                    or share a pairing code below.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {lobbyPeers.map((p) => (
                      <div
                        key={p.peerId}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-[#040816] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {p.nickname}
                          </p>
                          <p className="text-[10px] text-emerald-400">
                            Ready to pair
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => requestPeerConnection(p)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500"
                        >
                          <UserPlus className="h-3 w-3" />
                          Connect
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pairing Code & QR */}
              <div className="glass-card rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                  Pair via Code or QR
                </h3>
                <button
                  type="button"
                  onClick={handleGeneratePairingCode}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <QrCode className="h-4 w-4" />
                  Generate Pairing Code
                </button>

                {pairingCode && (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-[#040816] p-3 text-center">
                    {qrDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt="Pairing QR"
                        className="h-32 w-32 rounded-lg"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold tracking-widest text-cyan-300">
                        {pairingCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `${window.location.origin}/chat?code=${pairingCode}`
                          );
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10"
                        title="Copy invite link"
                      >
                        {copiedCode ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleJoinByCode} className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) =>
                      setJoinCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="Enter 6-char code"
                    maxLength={8}
                    className="flex-1 rounded-xl border border-white/10 bg-[#040816] px-3 py-2 font-mono text-xs uppercase text-white focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    Join
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setShowManualSdp((v) => !v)}
                  className="text-[11px] text-slate-400 hover:text-cyan-300 underline"
                >
                  {showManualSdp
                    ? "Hide Zero-Server Manual Token Mode"
                    : "Use Zero-Server Manual Offer/Answer Tokens"}
                </button>

                {showManualSdp && (
                  <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
                    <button
                      type="button"
                      onClick={handleCreateOfflineOffer}
                      className="w-full rounded-lg border border-white/15 bg-white/5 py-1.5 text-white hover:bg-white/10"
                    >
                      Create Offer Token
                    </button>
                    {offlineOffer && (
                      <textarea
                        readOnly
                        rows={2}
                        value={offlineOffer}
                        className="w-full rounded-lg bg-black/40 p-2 font-mono text-[10px] text-cyan-200"
                      />
                    )}
                    <input
                      type="text"
                      value={offlineRemoteAnswer}
                      onChange={(e) => setOfflineRemoteAnswer(e.target.value)}
                      placeholder="Paste peer Answer token..."
                      className="w-full rounded-lg border border-white/10 bg-[#040816] px-2.5 py-1.5 text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={handleApplyOfflineAnswer}
                      className="w-full rounded-lg bg-blue-600 py-1.5 text-white"
                    >
                      Apply Answer
                    </button>
                    <hr className="border-white/10" />
                    <input
                      type="text"
                      value={offlineRemoteOffer}
                      onChange={(e) => setOfflineRemoteOffer(e.target.value)}
                      placeholder="Or paste host Offer token..."
                      className="w-full rounded-lg border border-white/10 bg-[#040816] px-2.5 py-1.5 text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={handleCreateOfflineAnswer}
                      className="w-full rounded-lg bg-cyan-600 py-1.5 text-white"
                    >
                      Generate Answer Token
                    </button>
                    {offlineAnswer && (
                      <textarea
                        readOnly
                        rows={2}
                        value={offlineAnswer}
                        className="w-full rounded-lg bg-black/40 p-2 font-mono text-[10px] text-emerald-200"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODE 2: WI-FI LOCAL LAN RELAY */}
          {mode === "wifi_lan" && (
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                Local Wi-Fi LAN WebSocket Relay
              </h3>
              <p className="text-xs text-slate-400">{lanDetail}</p>
              <form onSubmit={handleConnectLan} className="space-y-2.5">
                <input
                  type="text"
                  value={lanUrl}
                  onChange={(e) => setLanUrl(e.target.value)}
                  placeholder="ws://192.168.1.50:8787"
                  className="w-full rounded-xl border border-white/10 bg-[#040816] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={lanRoom}
                  onChange={(e) => setLanRoom(e.target.value)}
                  placeholder="Room code"
                  className="w-full rounded-xl border border-white/10 bg-[#040816] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Connect to LAN Relay
                </button>
              </form>
            </div>
          )}

          {/* MODE 3: BLUETOOTH GATT */}
          {mode === "bluetooth" && (
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                Bluetooth (Web Bluetooth GATT)
              </h3>
              {btCaps && (
                <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#040816] p-3 text-xs text-slate-300">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{btCaps.reason}</span>
                </div>
              )}

              <button
                type="button"
                disabled={!btCaps?.supported || btState === "scanning"}
                onClick={handleBluetoothScan}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {btState === "scanning" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bluetooth className="h-4 w-4" />
                )}
                Scan Compatible BLE Devices
              </button>

              {btDevice && btState === "awaiting_approval" && (
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 space-y-2">
                  <p className="text-xs text-white">
                    Approve connection to <strong>{btDevice.name}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleApproveBluetooth}
                      className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBtDevice(null);
                        setBtState("idle");
                      }}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {btServiceName && (
                <p className="text-xs text-emerald-300">
                  Active BLE service: {btServiceName}
                </p>
              )}
            </div>
          )}
        </aside>

        {/* RIGHT PANEL: EPHEMERAL CHAT + WIPE CONTROLS */}
        <main
          className={`min-w-0 flex-1 flex-col bg-[#040816] ${
            mobilePanel === "chat" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Chat Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#070e24]/85 px-4 py-3">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">
                {connectedPeerName
                  ? `Connected: ${connectedPeerName}`
                  : "No Active Peer Connected"}
              </h2>
              <p className="text-xs text-cyan-300/80">
                {peerTyping
                  ? `${peerTyping} is typing...`
                  : isAnyTransportReady
                    ? `Ephemeral session (${mode.toUpperCase()}) • Zero history`
                    : "Select or pair with a user on the left to start chatting"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleWipeChat}
                disabled={messages.length === 0 && !isAnyTransportReady}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-40"
                title="Wipe all messages immediately on both sides"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Wipe Chat</span>
              </button>

              {isAnyTransportReady && (
                <button
                  type="button"
                  onClick={handleDisconnectAndWipe}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>End &amp; Wipe</span>
                </button>
              )}
            </div>
          </div>

          {statusNotice && (
            <div className="border-b border-blue-500/20 bg-blue-500/10 px-4 py-2 text-xs text-cyan-200">
              {statusNotice}
            </div>
          )}

          {/* Ephemeral Message Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center p-6">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                  <Eraser className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">
                  Zero-History Ephemeral Chat
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
                  {isAnyTransportReady
                    ? "Connection is live. Send a message below—nothing is stored in any database, and clicking Wipe Chat erases everything instantly."
                    : `Connect to an active user, scan a pairing QR, or enter a pairing code (${rtcState}) to begin.`}
                </p>
              </div>
            ) : (
              messages.map((m) => {
                if (m.sender === "system") {
                  return (
                    <div key={m.id} className="flex justify-center">
                      <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-slate-400">
                        {m.text}
                      </span>
                    </div>
                  );
                }

                const isOwn = m.sender === "local";
                return (
                  <div
                    key={m.id}
                    className={`group flex flex-col ${
                      isOwn ? "items-end" : "items-start"
                    }`}
                  >
                    {!isOwn && m.senderName && (
                      <span className="mb-1 ml-1 text-[11px] font-medium text-cyan-300">
                        {m.senderName}
                      </span>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm sm:max-w-[68%] ${
                        isOwn
                          ? "rounded-br-sm bg-blue-600 text-white"
                          : "rounded-bl-sm border border-white/10 bg-[#0d1836] text-slate-100"
                      }`}
                    >
                      {m.replyToText && (
                        <div className="mb-1.5 rounded-lg border-l-2 border-cyan-400 bg-black/25 px-2 py-1 text-xs opacity-85">
                          {m.replyToText}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-words">
                        {m.text}
                      </p>
                      <p className="mt-1 text-right text-[10px] opacity-70">
                        {new Date(m.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(m)}
                      className="mt-0.5 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-white group-hover:opacity-100"
                      title="Reply"
                    >
                      <Reply className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-white/10 bg-[#070e24]/90 p-3">
            {replyTo && (
              <div className="mb-2 flex items-center justify-between rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3 py-1.5 text-xs">
                <span className="truncate text-cyan-200">
                  Replying: {replyTo.text}
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="ml-2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {showEmojis && (
              <div className="mb-2 flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0b142e] p-2">
                {EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setComposerText((p) => p + em)}
                    className="rounded-lg p-1.5 text-base hover:bg-white/10"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEmojis((v) => !v)}
                className="rounded-xl p-2.5 text-slate-400 hover:bg-white/10 hover:text-cyan-300"
                title="Emoji"
              >
                <Smile className="h-5 w-5" />
              </button>

              <input
                type="text"
                disabled={!isAnyTransportReady}
                value={composerText}
                onChange={(e) => {
                  setComposerText(e.target.value);
                  handleTyping();
                }}
                placeholder={
                  isAnyTransportReady
                    ? "Send ephemeral message..."
                    : "Connect to a peer first..."
                }
                className="flex-1 rounded-xl border border-white/10 bg-[#040816] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!isAnyTransportReady || !composerText.trim()}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
