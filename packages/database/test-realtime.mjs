import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { request } from "node:http";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";

const schema = "krik_test_" + randomUUID().replaceAll("-", "");
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set("options", "-c search_path=" + schema);
const client = new pg.Client({ connectionString: url.href });
const Redis = createRequire(new URL("../redis/package.json", import.meta.url))("ioredis");
const observer = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: 1,
  retryStrategy: () => null,
});
const sender = observer.duplicate();
let socketError;
const sockets = [];
const children = [];
const query = async (s) => (await client.query(s)).rows;

// Reserve distinct loopback ports so tests cannot attach to existing dev servers.
const listeners = await Promise.all(
  Array.from({ length: 3 }, async () => {
    const server = createServer().listen(0, "127.0.0.1");
    await once(server, "listening");
    return server;
  }),
);
const [apiPort, first, second] = listeners.map((s) => s.address().port);
await Promise.all(listeners.map((s) => new Promise((resolve) => s.close(resolve))));
const api = "http://127.0.0.1:" + apiPort + "/api";

function run(app, extra = {}) {
  const child = spawn(process.execPath, ["apps/" + app + "/dist/index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: url.href,
      REDIS_NAMESPACE: schema,
      PORT: String(apiPort),
      REALTIME_ORIGIN: "http://127.0.0.1:" + first,
      ...extra,
    },
    windowsHide: true,
    stdio: "inherit",
  });
  children.push(child);
  return child;
}

async function stop(child) {
  if (child.exitCode === null && child.signalCode === null) {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
}
async function until(condition, timeout = 15000) {
  const start = Date.now();
  while (!(await condition())) {
    if (socketError) throw socketError;
    if (Date.now() - start > timeout) throw new Error("Timeout: " + String(condition));
    await wait(20);
  }
}
function expectOverload(port) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: "127.0.0.1",
      port,
      path: "/ws?matchId=demo&since=0",
      headers: {
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Version": "13",
        "Sec-WebSocket-Key": Buffer.from(randomUUID().replaceAll("-", ""), "hex").toString(
          "base64",
        ),
      },
    });
    req.on("response", (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("upgrade", (_, socket) => {
      socket.destroy();
      reject(new Error("Exceeded connection limit"));
    });
    req.on("error", reject);
    req.end();
  });
}

function watch(port, since, matchId = "demo") {
  const ws = new WebSocket(
    "ws://127.0.0.1:" + port + "/ws?matchId=" + encodeURIComponent(matchId) + "&since=" + since,
  );
  const balls = [];
  ws.onmessage = (e) => {
    try {
      const event = JSON.parse(e.data);
      assert.equal(event.type, "ball");
      assert.equal(event.matchId, matchId);
      assert.equal(event.seq, since + balls.length + 1);
      balls.push({ seq: event.seq, id: event.id, at: Date.now() });
    } catch (error) {
      socketError ??= error;
    }
  };
  const fan = { ws, balls };
  sockets.push(fan);
  return fan;
}

await client.connect();
await query("CREATE SCHEMA " + schema);
try {
  assert.equal((await query("select current_schema() as name"))[0].name, schema);
  for (const dir of readdirSync("packages/database/drizzle").sort()) {
    await client.query(readFileSync("packages/database/drizzle/" + dir + "/migration.sql", "utf8"));
  }
  assert.ok(
    (await query("SELECT to_regclass('balls') as name"))[0].name,
    "Generate cricket migrations before running the realtime test",
  );
  const published = new Set();
  observer.on("message", (_, raw) => published.add(JSON.parse(raw).seq));
  await observer.subscribe(schema + ":match:demo");
  await query(
    "insert into matches(id,title,home_team,away_team,status,overs_per_innings,total_innings) values ('demo','Test','India','Australia','live',1,1)",
  );
  for (const port of [first, second])
    run("realtime", {
      REALTIME_PORT: String(port),
      REALTIME_MAX_CONNECTIONS: port === first ? "26" : "100",
    });
  run("api", {
    REALTIME_MAX_CONNECTIONS: "1",
    CHAT_LLM_URL: undefined,
    CHAT_LLM_KEY: undefined,
    CHAT_LLM_MODEL: undefined,
  });
  for (const address of [
    api + "/health",
    ...[first, second].map((port) => "http://127.0.0.1:" + port + "/ready"),
  ]) {
    await until(() =>
      fetch(address)
        .then((r) => r.ok)
        .catch(() => false),
    );
  }
  const invalid = watch(first, -1);
  await until(() => invalid.ws.readyState === WebSocket.CLOSED);
  const unknown = watch(second, 0, "missing");
  await until(() => unknown.ws.readyState === WebSocket.CLOSED);
  assert.equal(unknown.balls.length, 0);
  const fans = Array.from({ length: 50 }, (_, i) =>
    watch(i === 0 ? apiPort : i % 2 ? first : second, 0),
  );
  await until(() => fans.every((f) => f.ws.readyState === 1));
  assert.equal(await expectOverload(apiPort), 429);
  assert.equal(await expectOverload(first), 429);
  console.log("PASS connection budgets at both WebSocket entry points");
  const signup = await fetch(api + "/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: schema + "@example.com", password: randomUUID(), name: "Test" }),
  });
  assert.equal(signup.status, 201);
  const { token, user } = await signup.json();
  await client.query('update "user" set role=$1 where id=$2', ["admin", user.id]);
  const simulate = async () => {
    const response = await fetch(api + "/matches/demo/simulate", {
      method: "POST",
      headers: { authorization: "Bearer " + token },
    });
    assert.equal(response.status, 200);
    return response.json();
  };

  const commentary = run("worker", {
    WORKER_ROLE: "commentary",
    MATCH_LLM_URL: undefined,
    MATCH_LLM_KEY: undefined,
    MATCH_LLM_MODEL: undefined,
  });
  const publisher = run("worker", { WORKER_ROLE: "publisher" });
  const simulators = [1, 2].map(() => run("worker", { WORKER_ROLE: "simulator" }));
  await until(() => fans.every((f) => f.balls.length >= 3));
  await Promise.all(simulators.map(stop));
  await until(() => published.has(1) && published.has(2) && published.has(3));
  const rows = await query(
    "select seq,id,created_at from balls where match_id='demo' order by seq",
  );
  assert.equal(rows.length, 3);
  const latency = Math.max(
    ...fans.flatMap((f) =>
      f.balls.map((b, i) => {
        assert.equal(b.id, rows[i].id);
        return b.at - rows[i].created_at.getTime();
      }),
    ),
  );
  console.log("50 fans across two gateways, worst delivery latency (ms)", latency);
  assert.ok(latency < 1000);
  await until(
    async () =>
      (await query("select id from ball_commentary where match_id='demo' and status='ready'"))
        .length === 3,
  );
  const lines = await (await fetch(api + "/matches/demo/commentary?since=0")).json();
  assert.deepEqual(
    lines.map((line) => line.ballId),
    rows.map((row) => row.id),
  );
  assert.ok(lines.every((line) => line.content.length > 0 && !line.content.includes("\n")));
  await stop(commentary);
  console.log("PASS independent commentary worker and per-delivery history");
  for (let i = 1; i < rows.length; i++) {
    const interval = rows[i].created_at - rows[i - 1].created_at;
    assert.ok(interval >= 2400 && interval <= 3000, "Unexpected simulator cadence: " + interval);
  }
  fans[0].ws.close();
  // Commit while fan-out is offline. Repair must reach every remaining fan, and
  // republishing the same sequence on restart must never send it twice.
  await stop(publisher);
  const missed = await simulate();
  const pending = await query("select payload from outbox_events where match_id='demo'");
  assert.ok(pending.some((row) => row.payload.seq === missed.seq));
  await until(() => fans.slice(1).every((f) => f.balls.at(-1)?.seq === missed.seq));
  assert.ok(!published.has(missed.seq));
  // Omit the role even if the developer's environment enables the simulator.
  run("worker", { WORKER_ROLE: undefined });
  await until(() => published.has(missed.seq));
  await until(async () => (await query("select id from outbox_events limit 1")).length === 0);
  await wait(3000); // Past the next eligible simulator tick.
  assert.equal(
    (await query("select current_seq from matches where id='demo'"))[0].current_seq,
    missed.seq,
  );
  console.log("PASS default worker drains the outbox without scoring");

  let last = missed;
  for (let i = 0; i < 30 && !last?.matchCompleted; i++) last = await simulate();
  assert.ok(last.matchCompleted);
  const reset = await simulate();
  assert.equal(reset.seq, last.seq + 1);
  const reconnect = watch(second, 3);
  const live = await simulate();
  const active = [reconnect, ...fans.slice(1)];
  await until(() => active.every((f) => f.balls.at(-1)?.seq === live.seq));
  const history = await (await fetch(api + "/matches/demo/balls?since=3")).json();
  assert.deepEqual(
    reconnect.balls.map((b) => b.id),
    history.balls.map((b) => b.id),
  );
  const score = await (await fetch(api + "/matches/demo/scoreboard")).json();
  assert.equal(score.cycleStart, last.seq);
  await until(async () => (await query("select id from outbox_events limit 1")).length === 0);
  console.log("PASS ordered replay across a demo cycle, HTTP parity and live handoff");
  // A reconnect spans five pages. A final delivery committed without a Redis
  // notification must arrive even if there is never another live publication.
  await query(
    "insert into matches(id,title,home_team,away_team,status,current_seq) values ('history','Long','A','B','live',1025)",
  );
  await query(
    "insert into innings(match_id,innings_number,batting_team,bowling_team) values('history',1,'A','B')",
  );
  const insert =
    "insert into balls(match_id,innings_id,innings_number,seq,over_number,ball_in_over) select 'history',id,1,n,(n-1)/6,1+(n-1)%6 from innings,";
  await query(insert + "generate_series(1,1025) n where match_id='history'");
  const long = watch(first, 0, "history");
  await until(() => long.balls.length >= 1025);
  const full = await (await fetch(api + "/matches/history/balls?since=0")).json();
  assert.equal(full.balls.length, 1025);
  assert.deepEqual(
    long.balls.map((b) => b.id),
    full.balls.map((b) => b.id),
  );
  await query(insert + "generate_series(1026,1026) n where match_id='history'");
  await query("update matches set current_seq=1026 where id='history'");
  await until(() => long.balls.at(-1)?.seq === 1026);
  assert.ok(active.every((f) => f.balls.at(-1).seq === live.seq));
  // A delayed publisher sends a valid old event before and after the replacement
  // reaches the same sequence. Only the new UUID may ever reach the fan.
  const legacyId = "IPL: भारत & 50% %2F " + "x".repeat(70);
  const topic = schema + ":match:" + encodeURIComponent(legacyId);
  await client.query(
    "insert into matches(id,title,home_team,away_team,status) values ($1,'Test','A','B','live')",
    [legacyId],
  );
  const legacy = watch(second, 0, legacyId);
  const stale = JSON.stringify({ ...full.balls[0], type: "ball", matchId: legacyId });
  await until(async () => (await sender.publish(topic, stale)) === 1);
  await wait(100);
  assert.equal(legacy.balls.length, 0);
  const {
    rows: [replacement],
  } = await client.query(
    `with inning as (
       insert into innings(match_id,innings_number,batting_team,bowling_team)
       values($1,1,'A','B') returning id
     ), updated as (update matches set current_seq=1 where id=$1)
     insert into balls(match_id,innings_id,innings_number,seq,over_number,ball_in_over)
     select $1,id,1,1,0,1 from inning returning id`,
    [legacyId],
  );
  await sender.publish(topic, stale);
  await until(() => legacy.balls.length === 1);
  assert.equal(legacy.balls[0].id, replacement.id);
  const legacyHistory = await (
    await fetch(api + "/matches/" + encodeURIComponent(legacyId) + "/balls?since=0")
  ).json();
  assert.equal(legacyHistory.balls[0].id, replacement.id);
  const board = await (
    await fetch(api + "/matches/" + encodeURIComponent(legacyId) + "/scoreboard")
  ).json();
  assert.equal(board.matchId, legacyId);
  const input = encodeURIComponent(JSON.stringify({ matchId: legacyId, since: 0 }));
  const native = await (
    await fetch("http://127.0.0.1:" + apiPort + "/trpc/matches.getBalls?input=" + input)
  ).json();
  assert.equal(native.result.data.balls[0].id, replacement.id);
  console.log("PASS delayed publisher after reset and legacy match IDs");
  for (const matchId of [".", ".."]) {
    await client.query(
      "insert into matches(id,title,home_team,away_team,status) values ($1,'Test','A','B','live')",
      [matchId],
    );
    const input = encodeURIComponent(JSON.stringify({ matchId }));
    for (const method of ["getBalls", "getScoreboard"]) {
      const response = await fetch(
        `http://127.0.0.1:${apiPort}/trpc/matches.${method}?input=${input}`,
      );
      assert.equal(response.status, 200);
      const { result } = await response.json();
      if (method === "getBalls") assert.deepEqual(result.data.balls, []);
      else assert.equal(result.data.matchId, matchId);
    }
  }
  long.ws.close();
  await once(long.ws, "close");
  function watchChat(port, matchId) {
    const ws = new WebSocket(
      "ws://127.0.0.1:" + port + "/ws?stream=chat&matchId=" + encodeURIComponent(matchId),
    );
    const events = [];
    ws.onmessage = (e) => events.push(JSON.parse(e.data));
    sockets.push({ ws });
    return events;
  }
  const streams = [watchChat(apiPort, "demo"), watchChat(second, "demo")];
  const other = watchChat(second, "history");
  await until(() => [...streams, other].every((events) => events[0]?.type === "chat.ready"));
  const chatPath = api + "/matches/demo/chat";
  const postChat = (text, auth = token) =>
    fetch(chatPath, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(auth ? { authorization: "Bearer " + auth } : {}),
      },
      body: JSON.stringify({ text }),
    });
  assert.equal((await postChat("Hello", "")).status, 401);
  assert.equal((await postChat("  ")).status, 400);
  assert.equal((await postChat("you are an idiot")).status, 422);
  assert.deepEqual(await (await fetch(chatPath)).json(), []);
  const answers = await Promise.all(
    Array.from({ length: 6 }, (_, i) => postChat("Great shot " + i)),
  );
  assert.deepEqual(answers.map((r) => r.status).sort(), [200, 200, 200, 200, 429, 429]);
  const visible = await (await fetch(chatPath)).json();
  assert.equal(visible.length, 4);
  assert.ok(visible.every((m) => m.text.startsWith("Great shot") && m.name && !m.userId));
  await until(() => streams.every((events) => events.length >= 5));
  for (const events of streams) {
    assert.ok(events.slice(1).every((e) => e.type === "chat.message" && e.matchId === "demo"));
    assert.deepEqual(
      events
        .slice(1)
        .map((e) => e.message.id)
        .sort(),
      visible.map((m) => m.id).sort(),
    );
  }
  assert.equal(other.length, 1);
  await query(
    "update chat_messages set created_at=now()-interval '11 seconds' where match_id='demo'",
  );
  assert.equal((await postChat("Back again")).status, 200);
  console.log("PASS moderated chat, concurrent rate limit, isolation and two-gateway delivery");
  if (socketError) throw socketError;
  console.log("PASS paged replay, room isolation and missed Redis notification recovery");
} finally {
  for (const { ws } of sockets) ws.close();
  await Promise.all(children.map(stop));
  sender.disconnect();
  observer.disconnect();
  try {
    await query("DROP SCHEMA " + schema + " CASCADE");
  } finally {
    await client.end();
  }
}
