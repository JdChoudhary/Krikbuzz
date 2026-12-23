import { schema } from "./isolate";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { auth } from "@repo/auth";
import { db, eq, user } from "@repo/database";
import { BallService, DemoService, MatchService, matchModel } from "@repo/services";
import { app } from "../src/server";

const matches = new MatchService();
const balls = new BallService();
const dots = new DemoService(() => 0);
const fixture = { title: "Test match", homeTeam: "India", awayTeam: "Australia" };
const pool = db.$client;
let created = false;

before(async () => {
  await pool.query("CREATE SCHEMA " + schema);
  created = true;
  const result = await pool.query("SELECT current_schema() AS name");
  assert.equal(result.rows[0].name, schema);
  const migrations = resolve(__dirname, "../../../packages/database/drizzle");
  for (const directory of readdirSync(migrations, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()) {
    await pool.query(readFileSync(resolve(migrations, directory, "migration.sql"), "utf8"));
  }
  const tables = await pool.query("SELECT to_regclass('balls') AS balls");
  assert.ok(
    tables.rows[0].balls,
    "Generate cricket migrations first with pnpm --filter @repo/database db:generate",
  );
});

after(async () => {
  try {
    if (created) await pool.query("DROP SCHEMA " + schema + " CASCADE");
  } finally {
    await pool.end();
  }
});

test("overs and rate use six legal balls per over", () => {
  assert.equal(matchModel.formatOvers(22), "3.4");
  assert.equal(matchModel.calculateRunRate(1, 0), 0);
  assert.equal(matchModel.calculateRunRate(30, 22), 8.18);
  assert.equal(matchModel.calculateRunRate(1, 48), 0.13);
});

test("only live matches accept deliveries and completed matches stay closed", async () => {
  const id = "fixture";
  await matches.createMatch({ ...fixture, id });
  assert.equal((await matches.getScoreboard(id)).current, null);
  await assert.rejects(matches.createMatch({ ...fixture, id }), { statusCode: 409 });
  await assert.rejects(dots.simulateMatchBall(id), { statusCode: 409 });
  await matches.updateStatus(id, "live");
  await dots.simulateMatchBall(id);
  await matches.updateStatus(id, "completed");
  await assert.rejects(matches.updateStatus(id, "live"), { statusCode: 409 });
  await assert.rejects(balls.appendBall({ matchId: id, runs: 1 }), { statusCode: 409 });
  assert.equal((await matches.requireMatch(id)).currentSeq, 1);
});

test("extras, wickets and the run rate agree with every delivery", async () => {
  const matchId = "extras";
  await new DemoService(() => 0.88).simulateMatchBall(await liveMatch(matchId));
  const first = await matches.getScoreboard(matchId);
  assert.equal(first.current?.overs, "0.0");
  assert.equal(first.current?.runRate, 0);
  assert.equal(first.current?.totalRuns, 1);
  const deliveries = [
    { deliveryType: "no_ball", runs: 5, batterRuns: 4 },
    { deliveryType: "bye", runs: 2 },
    { deliveryType: "leg_bye", runs: 1 },
    { runs: 0, isWicket: true, wicketType: "bowled" },
    { runs: 4 },
    { runs: 0 },
    { runs: 1 },
    { runs: 2 },
  ] as const;
  const expected = [
    [6, 0, 0, "0.0", 0, 2],
    [8, 0, 1, "0.1", 48, 4],
    [9, 0, 2, "0.2", 27, 5],
    [9, 1, 3, "0.3", 18, 5],
    [13, 1, 4, "0.4", 19.5, 5],
    [13, 1, 5, "0.5", 15.6, 5],
    [14, 1, 6, "1.0", 14, 5],
    [16, 1, 7, "1.1", 13.71, 5],
  ];
  for (const [i, delivery] of deliveries.entries()) {
    await balls.appendBall({ matchId, ...delivery });
    const board = await matches.getScoreboard(matchId);
    assert.equal(board.currentSeq, i + 2);
    const score = board.current;
    assert.ok(score);
    assert.deepEqual(
      [
        score.totalRuns,
        score.totalWickets,
        score.legalBalls,
        score.overs,
        score.runRate,
        score.extras,
      ],
      expected[i],
    );
  }
  await assert.rejects(balls.appendBall({ matchId, runs: 0, deliveryType: "wide" }), {
    statusCode: 400,
  });
});

async function liveMatch(id: string) {
  await matches.createMatch({ ...fixture, id, status: "live" });
  return id;
}

test("a failed transaction leaves no gaps or stale totals under concurrent writes", async () => {
  const matchId = await liveMatch("concurrent");
  await dots.simulateMatchBall(matchId);
  await assert.rejects(
    db.transaction(async (tx) => {
      await balls.appendBall({ matchId, runs: 6 }, tx);
      throw new Error("rollback");
    }),
    /rollback/,
  );
  await Promise.all(Array.from({ length: 18 }, () => balls.appendBall({ matchId, runs: 1 })));
  const board = await matches.getScoreboard(matchId);
  assert.equal(board.currentSeq, 19);
  assert.equal(board.current?.totalRuns, 18);
  assert.equal(board.current?.overs, "3.1");
  const replay = await balls.listSince(matchId, { since: 1 });
  assert.deepEqual(
    replay.map((b) => b.seq),
    Array.from({ length: 18 }, (_, i) => i + 2),
  );
  assert.equal(
    replay.reduce((sum, b) => sum + b.runs, 0),
    18,
  );
});

test("ten wickets end the innings and set a chase target", async () => {
  const matchId = await liveMatch("all-out");
  const wickets = new DemoService(() => 0.99);
  for (let n = 1; n <= 10; n++) {
    const ball = await wickets.simulateMatchBall(matchId);
    assert.equal(ball.totalWickets, n);
    assert.equal(ball.inningsCompleted, n === 10);
  }
  const board = await matches.getScoreboard(matchId);
  assert.equal(board.currentInnings, 2);
  assert.equal(board.current?.targetRuns, 1);
});

test("demo restarts preserve replay across the over limit and a successful chase", async () => {
  await matches.createMatch({ ...fixture, id: "demo", status: "live", oversPerInnings: 1 });
  for (let n = 0; n < 6; n++) await dots.simulateMatchBall("demo");
  const chase = await matches.getScoreboard("demo");
  assert.equal(chase.currentInnings, 2);
  assert.equal(chase.current?.targetRuns, 1);
  const winner = await new DemoService(() => 0.4).simulateMatchBall("demo");
  assert.equal(winner.matchCompleted, true);
  assert.equal((await matches.requireMatch("demo")).status, "completed");
  await dots.simulateMatchBall("demo");
  const board = await matches.getScoreboard("demo");
  assert.equal(board.cycleStart, 7);
  assert.equal(board.currentSeq, 8);
  assert.equal(board.innings.length, 1);
  assert.equal(board.current?.legalBalls, 1);
  assert.deepEqual(
    (await balls.listSince("demo", { since: 5 })).map((b) => b.seq),
    [6, 7, 8],
  );
});

test("HTTP replay, scoreboard and bearer permissions for simulation", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(
    () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  );
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const api = "http://127.0.0.1:" + address.port + "/api";
  const match = api + "/matches/" + (await liveMatch("http"));
  const simulate = (token?: string) =>
    fetch(match + "/simulate", {
      method: "POST",
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
  assert.equal((await simulate()).status, 401);
  // Issue a real session for the fixture. All match calls go through HTTP.
  const fan = await auth.api.signUpEmail({
    body: { name: "Test Fan", email: randomUUID() + "@example.com", password: randomUUID() },
  });
  assert.ok(fan.token);
  assert.equal((await simulate(fan.token)).status, 403);
  assert.deepEqual(await (await fetch(match + "/balls?since=0")).json(), { balls: [] });
  await db.update(user).set({ role: "admin" }).where(eq(user.id, fan.user.id));
  for (let seq = 1; seq <= 3; seq++) {
    const response = await simulate(fan.token);
    assert.equal(response.status, 200);
    assert.equal(((await response.json()) as { seq: number }).seq, seq);
  }
  const list = (await (await fetch(api + "/matches")).json()) as { id: string }[];
  assert.ok(list.some((m) => m.id === "http"));
  const replay = (await (await fetch(match + "/balls?since=1")).json()) as {
    balls: { seq: number }[];
  };
  assert.deepEqual(
    replay.balls.map((b) => b.seq),
    [2, 3],
  );
  assert.deepEqual(await (await fetch(match + "/balls?since=3")).json(), { balls: [] });
  const board = matchModel.scoreboardSchema.parse(
    await (await fetch(match + "/scoreboard")).json(),
  );
  assert.equal(board.currentSeq, 3);
  const stored = await balls.listSince("http");
  assert.equal(
    board.current?.totalRuns,
    stored.reduce((n, b) => n + b.runs, 0),
  );
  assert.equal(board.current?.legalBalls, stored.filter((b) => b.isLegal).length);
  assert.equal((await fetch(match + "/balls?since=-1")).status, 400);
  assert.equal((await fetch(api + "/matches/missing/scoreboard")).status, 404);
});
