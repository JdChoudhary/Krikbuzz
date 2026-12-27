import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import db, {
  and,
  asc,
  balls,
  chatMessages,
  user,
  eq,
  gt,
  inArray,
  lte,
  matches,
} from "@repo/database";
import { connectRedis, namespace } from "@repo/redis";
import { ballEvent, channel, eventSchema } from "@repo/realtime";
import { createAdmission } from "@repo/realtime/admission";
import { Busy, ReadBudget } from "./budget";

const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.REALTIME_PORT ?? 8001);
const subscriber = connectRedis("subscriber");
const topic = (id: string) => namespace + ":" + channel(id);
const admit = createAdmission();
const reads = new ReadBudget(
  z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .default(128)
    .parse(process.env.REALTIME_READS_PER_SECOND),
);
const chatReads = new ReadBudget(64, 2, 64);
const MAX_ROOMS = 500;
const rooms = new Map<string, Room>();
const server = createServer((req, res) => {
  const known = req.url === "/health" || req.url === "/ready";
  const ok = req.url !== "/ready" || subscriber.status === "ready";
  res.writeHead(!known ? 404 : ok ? 200 : 503, { "content-type": "application/json" });
  res.end(JSON.stringify({ status: !known ? "unknown" : ok ? "ok" : "starting" }));
});
const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });

// A new room must never reuse reads started before a local fixture replacement.
class Room {
  readonly peers = new Set<Peer>();
  private readonly pages = new Map<string, Promise<{ seq: number; wire: string }[]>>();

  readonly chatPeers = new Set<Peer>();
  readonly subscribed: Promise<void>;
  constructor(readonly id: string) {
    this.subscribed = subscriber
      .subscribe(topic(id))
      .then(() => {})
      .catch(() => console.warn("Redis subscription failed"));
  }

  async notifyChat(messageId: string) {
    if (!this.chatPeers.size) return;
    // Resolve the visible row once per room. A delayed signal from a replaced
    // fixture or deleted account cannot reintroduce the old text.
    const [message] = await chatReads.run(async () =>
      db
        .select({
          id: chatMessages.id,
          matchId: chatMessages.matchId,
          text: chatMessages.text,
          name: user.name,
          createdAt: chatMessages.createdAt,
        })
        .from(chatMessages)
        .innerJoin(user, eq(user.id, chatMessages.userId))
        .where(
          and(
            eq(chatMessages.id, messageId),
            eq(chatMessages.matchId, this.id),
            eq(chatMessages.status, "visible"),
          ),
        ),
    );
    if (!message) return;
    const wire = JSON.stringify({ type: "chat.message", matchId: this.id, message });
    for (const peer of this.chatPeers) peer.send(wire);
  }

  page(after: number, through: number) {
    const end = Math.min(through, after + 256);
    const key = after + ":" + end;
    const pending = this.pages.get(key);
    if (pending) return pending;
    const page = reads
      .run(async () => {
        if (!this.peers.size) return [];
        const rows = await db
          .select()
          .from(balls)
          .where(and(eq(balls.matchId, this.id), gt(balls.seq, after), lte(balls.seq, end)))
          .orderBy(asc(balls.seq))
          .limit(256);
        return rows.map((row) => ({ seq: row.seq, wire: JSON.stringify(ballEvent(row)) }));
      })
      .finally(() => this.pages.delete(key));
    this.pages.set(key, page);
    return page;
  }

  async notify(seq: number) {
    // A delayed publisher may still refer to the previous seed. Only fan out the
    // committed delivery at this position, and ignore signals ahead of history.
    const [current] = await this.page(seq - 1, seq);
    if (current) for (const peer of this.peers) peer.advance(seq, current.wire);
  }
}

function failRead(ws: WebSocket, error: unknown) {
  if (error instanceof Busy) ws.close(1013, "Gateway busy, retry later");
  else ws.close(1011, "Replay interrupted");
}

class Peer {
  alive = true;
  private syncing = false;
  private through = 0;
  constructor(
    readonly ws: WebSocket,
    readonly room: Room,
    private cursor: number,
    readonly chat: boolean,
  ) {}
  send(message: string) {
    if (this.ws.readyState !== WebSocket.OPEN) return;
    if (this.ws.bufferedAmount > 2 ** 20) return this.ws.terminate();
    this.ws.send(message);
  }
  // A moving high-water mark bounds memory during replay. PostgreSQL is the buffer.
  advance(seq: number, live?: string) {
    if (this.chat || seq <= this.cursor) return;
    this.through = Math.max(seq, this.through);
    if (this.syncing) return;
    if (live && seq === this.cursor + 1) {
      this.send(live);
      this.cursor = seq;
      return;
    }
    this.syncing = true;
    void this.replay().catch((error) => failRead(this.ws, error));
  }
  private async replay() {
    while (this.cursor < this.through && this.ws.readyState === WebSocket.OPEN) {
      const rows = await this.room.page(this.cursor, this.through);
      if (!rows.length) throw new Error("Missing replay range");
      for (const row of rows) {
        if (row.seq !== this.cursor + 1) throw new Error("Non-contiguous history");
        while (this.ws.bufferedAmount > 256 * 1024 && this.ws.readyState === WebSocket.OPEN)
          await delay(10);
        if (this.ws.readyState !== WebSocket.OPEN) return;
        this.send(row.wire);
        this.cursor = row.seq;
      }
    }
    this.syncing = false;
  }
}
subscriber.on("message", (name, raw) => {
  try {
    const event = eventSchema.parse(JSON.parse(raw));
    if (name !== topic(event.matchId)) return;
    if(event.type==="score"){
      const room=rooms.get(event.matchId);
      if(!room || event.scoreboard.matchId!==event.matchId)return;
      const wire=JSON.stringify(event);
      for(const peer of room.peers) peer.send(wire);
      return;
    }
    if (event.type === "chat.message") {
      void rooms
        .get(event.matchId)
        ?.notifyChat(event.messageId)
        .catch(() => console.warn("Chat update deferred to history"));
      return;
    }
    void rooms
      .get(event.matchId)
      ?.notify(event.seq)
      .catch(() => {
        // Periodic head repair also covers a failed or overloaded verification read.
        console.warn("Live verification deferred");
      });
  } catch {
    console.warn("Discarded invalid realtime event");
  }
});

// Repair a lost final publication too, even when there is no subsequent ball.
let checking = false;
async function reconcile() {
  if (checking || !rooms.size) return;
  checking = true;
  try {
    // A disconnected room can be replaced under the same ID during the query.
    const snapshot = new Map(rooms);
    const heads = await db
      .select({ id: matches.id, seq: matches.currentSeq })
      .from(matches)
      .where(inArray(matches.id, [...snapshot.keys()]));
    for (const { id, seq } of heads)
      for (const peer of snapshot.get(id)?.peers ?? []) peer.advance(seq);
  } catch {
    console.error("Replay reconciliation failed");
  } finally {
    checking = false;
  }
}
subscriber.on("ready", () => void reconcile());
const repair = setInterval(reconcile, 750);
const heartbeat = setInterval(() => {
  for (const { peers } of rooms.values())
    for (const peer of peers) {
      if (peer.ws.readyState !== WebSocket.OPEN) continue;
      if (!peer.alive) {
        peer.ws.terminate();
        continue;
      }
      peer.alive = false;
      peer.ws.ping();
    }
}, 25000);

// Batch same-turn joins and detach the batch before taking its snapshot.
const heads = new Map<string, Promise<number | undefined>>();
function readHead(id: string) {
  const pending = heads.get(id);
  if (pending) return pending;
  const snapshot = delay(0).then(() => {
    heads.delete(id);
    return reads.run(() =>
      db
        .select({ seq: matches.currentSeq })
        .from(matches)
        .where(eq(matches.id, id))
        .then(([row]) => row?.seq),
    );
  });
  heads.set(id, snapshot);
  return snapshot;
}

async function join(ws: WebSocket, id: string, cursor: number, chat: boolean) {
  const seq = await readHead(id);
  if (ws.readyState !== WebSocket.OPEN) return;
  if (seq === undefined) return ws.close(1008, "Unknown match");
  if (cursor > seq) return ws.close(1008, "Cursor ahead of match");
  const existing = rooms.get(id);
  if (!existing && rooms.size >= MAX_ROOMS) throw new Busy();

  const room = existing ?? new Room(id);
  const peer = new Peer(ws, room, cursor, chat);
  room.peers.add(peer);
  if (chat) room.chatPeers.add(peer);
  ws.on("pong", () => {
    peer.alive = true;
  });
  ws.on("close", () => {
    room.peers.delete(peer);
    room.chatPeers.delete(peer);
    if (!room.peers.size) {
      rooms.delete(id);
      void subscriber.unsubscribe(topic(id)).catch(() => {});
    }
  });
  if (!existing) rooms.set(id, room);
  if (chat) {
    await room.subscribed;
    peer.send(JSON.stringify({ type: "chat.ready", matchId: id }));
    return;
  }
  peer.advance(seq);
  // Cover commits between admission and joining an existing or new subscription.
  const latest = await readHead(id);
  if (latest !== undefined && ws.readyState === WebSocket.OPEN) peer.advance(latest);
}

server.on("upgrade", (req, socket, head) => {
  if (!req.url?.startsWith("/ws")) return socket.destroy();
  const url = new URL(req.url, "http://localhost");
  const id = url.searchParams.get("matchId");
  const raw = url.searchParams.get("since") ?? "0";
  if (
    url.pathname !== "/ws" ||
    !id ||
    id.includes("\0") ||
    !/^\d+$/.test(raw) ||
    Number(raw) > 2147483647
  ) {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    return;
  }
  if (!admit(socket)) return;
  sockets.handleUpgrade(req, socket, head, (ws) => {
    ws.on("error", () => ws.terminate());
    void join(ws, id, Number(raw), url.searchParams.get("stream") === "chat").catch((error) =>
      failRead(ws, error),
    );
  });
});
// A colocated API can forward /ws to loopback. Standalone gateways keep their default bind.
server.listen({ port, host: process.env.REALTIME_HOST }, () => console.log("Realtime listening", port));
function shutdown() {
  clearInterval(repair);
  clearInterval(heartbeat);
  server.close();
  for (const ws of sockets.clients) ws.close(1001, "Restarting");
  subscriber.disconnect();
  void db.$client.end();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
