import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Ephemeral, zero-history, RAM-only signaling & peer presence hub.
 * - Never stores messages or chat history on disk or in any database.
 * - Peers only appear in the active lobby if they explicitly opt in as discoverable.
 * - Direct chat payloads travel over WebRTC RTCDataChannel (or ephemeral SSE fallback
 *   when explicitly bridged) and are wiped immediately on disconnect/wipe.
 */

interface PeerSession {
  peerId: string;
  nickname: string;
  discoverable: boolean;
  mode: "wifi_webrtc" | "online_webrtc";
  lastSeen: number;
  controller: ReadableStreamDefaultController<Uint8Array> | null;
}

interface RoomMembership {
  code: string;
  peers: Set<string>;
}

const peers = new Map<string, PeerSession>();
const rooms = new Map<string, RoomMembership>();
const encoder = new TextEncoder();

function pruneStalePeers() {
  const cutoff = Date.now() - 45_000;
  for (const [id, peer] of peers.entries()) {
    if (peer.lastSeen < cutoff && !peer.controller) {
      peers.delete(id);
      for (const room of rooms.values()) {
        room.peers.delete(id);
      }
    }
  }
  for (const [code, room] of rooms.entries()) {
    if (room.peers.size === 0) {
      rooms.delete(code);
    }
  }
}

function sendSseEvent(
  controller: ReadableStreamDefaultController<Uint8Array> | null,
  event: string,
  data: unknown
) {
  if (!controller) return;
  try {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    controller.enqueue(encoder.encode(payload));
  } catch {
    // Stream closed
  }
}

function getDiscoverableLobby() {
  pruneStalePeers();
  const list: Array<{
    peerId: string;
    nickname: string;
    mode: string;
  }> = [];
  for (const p of peers.values()) {
    if (p.discoverable && p.controller) {
      list.push({
        peerId: p.peerId,
        nickname: p.nickname,
        mode: p.mode,
      });
    }
  }
  return list;
}

function broadcastLobby() {
  const lobby = getDiscoverableLobby();
  for (const p of peers.values()) {
    if (p.controller) {
      sendSseEvent(p.controller, "lobby", { peers: lobby });
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const peerId = (searchParams.get("peerId") ?? "").trim();
  const nickname = (searchParams.get("nickname") ?? "Guest")
    .trim()
    .slice(0, 28);
  const discoverable = searchParams.get("discoverable") === "true";
  const mode =
    searchParams.get("mode") === "wifi_webrtc"
      ? "wifi_webrtc"
      : "online_webrtc";

  if (!peerId || peerId.length < 6 || peerId.length > 64) {
    return NextResponse.json({ error: "Invalid peerId" }, { status: 400 });
  }

  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      peers.set(peerId, {
        peerId,
        nickname: nickname || "Guest",
        discoverable,
        mode,
        lastSeen: Date.now(),
        controller,
      });

      sendSseEvent(controller, "connected", {
        peerId,
        peers: getDiscoverableLobby(),
      });
      broadcastLobby();

      heartbeat = setInterval(() => {
        const existing = peers.get(peerId);
        if (existing) {
          existing.lastSeen = Date.now();
          sendSseEvent(controller, "ping", { t: Date.now() });
        }
      }, 15_000);
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      peers.delete(peerId);
      for (const room of rooms.values()) {
        if (room.peers.delete(peerId)) {
          for (const otherId of room.peers) {
            const other = peers.get(otherId);
            sendSseEvent(other?.controller ?? null, "room_peer_left", {
              peerId,
              roomCode: room.code,
            });
          }
        }
      }
      broadcastLobby();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_presence"),
    peerId: z.string().min(6).max(64),
    nickname: z.string().trim().min(1).max(28),
    discoverable: z.boolean(),
    mode: z.enum(["wifi_webrtc", "online_webrtc"]),
  }),
  z.object({
    action: z.literal("join_room"),
    peerId: z.string().min(6).max(64),
    roomCode: z.string().trim().min(4).max(16),
  }),
  z.object({
    action: z.literal("leave_room"),
    peerId: z.string().min(6).max(64),
    roomCode: z.string().trim().min(4).max(16),
  }),
  z.object({
    action: z.literal("signal"),
    fromPeerId: z.string().min(6).max(64),
    toPeerId: z.string().min(6).max(64).optional(),
    roomCode: z.string().trim().min(4).max(16).optional(),
    signalType: z.enum([
      "connect_request",
      "connect_accept",
      "connect_reject",
      "offer",
      "answer",
      "ice",
      "disconnect",
      "wipe",
    ]),
    payload: z.unknown().optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const msg = parsed.data;

    if (msg.action === "update_presence") {
      const existing = peers.get(msg.peerId);
      if (existing) {
        existing.nickname = msg.nickname;
        existing.discoverable = msg.discoverable;
        existing.mode = msg.mode;
        existing.lastSeen = Date.now();
      }
      broadcastLobby();
      return NextResponse.json({ ok: true, peers: getDiscoverableLobby() });
    }

    if (msg.action === "join_room") {
      const code = msg.roomCode.toUpperCase();
      const room = rooms.get(code) ?? { code, peers: new Set<string>() };
      room.peers.add(msg.peerId);
      rooms.set(code, room);

      const joiner = peers.get(msg.peerId);
      for (const otherId of room.peers) {
        if (otherId !== msg.peerId) {
          const other = peers.get(otherId);
          sendSseEvent(other?.controller ?? null, "room_peer_joined", {
            roomCode: code,
            peerId: msg.peerId,
            nickname: joiner?.nickname ?? "Peer",
          });
        }
      }

      return NextResponse.json({
        ok: true,
        roomCode: code,
        members: Array.from(room.peers)
          .filter((id) => id !== msg.peerId)
          .map((id) => ({
            peerId: id,
            nickname: peers.get(id)?.nickname ?? "Peer",
          })),
      });
    }

    if (msg.action === "leave_room") {
      const code = msg.roomCode.toUpperCase();
      const room = rooms.get(code);
      if (room) {
        room.peers.delete(msg.peerId);
        for (const otherId of room.peers) {
          const other = peers.get(otherId);
          sendSseEvent(other?.controller ?? null, "room_peer_left", {
            roomCode: code,
            peerId: msg.peerId,
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    // Signal routing (ephemeral, never stored)
    const sender = peers.get(msg.fromPeerId);
    const envelope = {
      fromPeerId: msg.fromPeerId,
      fromNickname: sender?.nickname ?? "Peer",
      signalType: msg.signalType,
      roomCode: msg.roomCode,
      payload: msg.payload ?? null,
    };

    if (msg.toPeerId) {
      const target = peers.get(msg.toPeerId);
      if (!target || !target.controller) {
        return NextResponse.json(
          { error: "Target peer is no longer connected." },
          { status: 404 }
        );
      }
      sendSseEvent(target.controller, "signal", envelope);
      return NextResponse.json({ ok: true });
    }

    if (msg.roomCode) {
      const room = rooms.get(msg.roomCode.toUpperCase());
      if (room) {
        for (const memberId of room.peers) {
          if (memberId !== msg.fromPeerId) {
            const target = peers.get(memberId);
            sendSseEvent(target?.controller ?? null, "signal", envelope);
          }
        }
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Provide toPeerId or roomCode" },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signaling error" },
      { status: 500 }
    );
  }
}
