import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import db, { and, asc, balls, eq, gt, inArray, lte, matches } from "@repo/database";
import { connectRedis, namespace } from "@repo/redis";
import { ballEvent, channel, eventSchema } from "@repo/realtime";

const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.REALTIME_PORT ?? 8001);
const subscriber = connectRedis("subscriber");
const topic = (id: string) => namespace + ":" + channel(id);
const rooms = new Map<string, Set<Peer>>();
const server = createServer((req, res) => {
  const known = req.url === "/health" || req.url === "/ready";
  const ok = req.url !== "/ready" || subscriber.status === "ready";
  res.writeHead(!known ? 404 : ok ? 200 : 503, { "content-type": "application/json" });
  res.end(JSON.stringify({ status: !known ? "unknown" : ok ? "ok" : "starting" }));
});
const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });

// Coalesce concurrent catch-ups at the same cursor. Each socket still has its own
// progress and backpressure, and no history is retained after the query resolves.
const pendingPages = new Map<string, Promise<{ seq: number; wire: string }[]>>();
function replayPage(matchId: string, after: number, through: number) {
  const end = Math.min(through, after + 256);
  const key = [matchId, after, end].join(":");
  const pending = pendingPages.get(key);
  if (pending) return pending;
  const page = db
    .select()
    .from(balls)
    .where(and(eq(balls.matchId, matchId), gt(balls.seq, after), lte(balls.seq, end)))
    .orderBy(asc(balls.seq))
    .limit(256)
    .then((rows) => rows.map((row) => ({ seq: row.seq, wire: JSON.stringify(ballEvent(row)) })))
    .finally(() => pendingPages.delete(key));
  pendingPages.set(key, page);
  return page;
}

class Peer {
  alive = true;
  private syncing = false;
  private through = 0;
  constructor(
    readonly ws: WebSocket,
    readonly matchId: string,
    private cursor: number,
  ) {}
  send(message: string) {
    if (this.ws.readyState !== WebSocket.OPEN) return;
    if (this.ws.bufferedAmount > 2 ** 20) return this.ws.terminate();
    this.ws.send(message);
  }
  // A moving high-water mark bounds memory during replay. PostgreSQL is the buffer.
  advance(seq: number, live?: string) {
    if (seq <= this.cursor) return;
    this.through = Math.max(seq, this.through);
    if (this.syncing) return;
    if (live && seq === this.cursor + 1) {
      this.send(live);
      this.cursor = seq;
      return;
    }
    this.syncing = true;
    void this.replay().catch(() => this.ws.close(1011, "Replay interrupted"));
  }
  private async replay() {
    while (this.cursor < this.through && this.ws.readyState === WebSocket.OPEN) {
      const rows = await replayPage(this.matchId, this.cursor, this.through);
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
    const peers = rooms.get(event.matchId);
    if (!peers) return;
    const wire = JSON.stringify(event);
    for (const peer of peers) peer.advance(event.seq, wire);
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
    const ids = [...rooms.keys()];
    for (let i = 0; i < ids.length; i += 500) {
      const heads = await db
        .select({ id: matches.id, seq: matches.currentSeq })
        .from(matches)
        .where(inArray(matches.id, ids.slice(i, i + 500)));
      for (const { id, seq } of heads) for (const peer of rooms.get(id) ?? []) peer.advance(seq);
    }
  } catch {
    console.error("Replay reconciliation failed");
  } finally {
    checking = false;
  }
}
subscriber.on("ready", () => void reconcile());
const repair = setInterval(reconcile, 750);
const heartbeat = setInterval(() => {
  for (const peers of rooms.values())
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
    return db
      .select({ seq: matches.currentSeq })
      .from(matches)
      .where(eq(matches.id, id))
      .then(([row]) => row?.seq);
  });
  heads.set(id, snapshot);
  return snapshot;
}

server.on("upgrade", (req, socket, head) => {
  if (!req.url?.startsWith("/ws")) return socket.destroy();
  const url = new URL(req.url ?? "/", "http://localhost");
  const id = url.searchParams.get("matchId");
  const raw = url.searchParams.get("since") ?? "0";
  if (
    url.pathname !== "/ws" ||
    !id ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id) ||
    !/^\d+$/.test(raw) ||
    Number(raw) > 2147483647
  ) {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    return;
  }
  sockets.handleUpgrade(req, socket, head, (ws) => {
    const peer = new Peer(ws, id, Number(raw));
    const peers = rooms.get(id) ?? new Set<Peer>();
    if (!peers.size) {
      rooms.set(id, peers);
      // Check again after Redis confirms subscription in case a publish raced the first read.
      void subscriber
        .subscribe(topic(id))
        .then(() => reconcile())
        .catch(() => console.warn("Redis subscription failed"));
    }
    peers.add(peer);
    ws.on("pong", () => {
      peer.alive = true;
    });
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      peers.delete(peer);
      if (!peers.size) {
        rooms.delete(id);
        void subscriber.unsubscribe(topic(id)).catch(() => {});
      }
    });
    // Register before the snapshot. A publication during replay raises the upper bound.
    void readHead(id)
      .then((seq) => {
        if (seq === undefined) return ws.close(1008, "Unknown match");
        if (Number(raw) > seq) return ws.close(1008, "Cursor ahead of match");
        peer.advance(seq);
      })
      .catch(() => ws.close(1011, "Match unavailable"));
  });
});
server.listen(port, () => console.log("Realtime listening", port));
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
