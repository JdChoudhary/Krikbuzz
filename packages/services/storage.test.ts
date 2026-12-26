import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { recoverClosedOvers } from "./prediction/settle";
import db, { eq, inArray, innings, matches, outbox, user } from "@repo/database";
import { PredictionService } from "./prediction";
import { BallService } from "./ball";
import { ChatService } from "./chat";

export async function checkConcurrentFans(schema: string) {
  if (
    !/^feed_[a-f0-9]{32}$/.test(schema) ||
    (await db.$client.query("select current_schema() as name")).rows[0].name !== schema
  ) {
    throw new Error("Use the isolated feed test runner");
  }
  const matchId = randomUUID();
  const fans = Array.from({ length: 60 }, () => randomUUID());
  const predictions = new PredictionService();
  const deliveries = new BallService();
  const chat = new ChatService(async () => false);
  await db
    .insert(matches)
    .values({ id: matchId, title: "Test", homeTeam: "A", awayTeam: "B", status: "live" });
  try {
    await db
      .insert(user)
      .values(fans.map((id) => ({ id, name: "Test", email: id + "@example.invalid" })));
    const [inning] = await db
      .insert(innings)
      .values({ matchId, inningsNumber: 1, battingTeam: "A", bowlingTeam: "B" })
      .returning();
    const predict = (userId: string, i: number) =>
      predictions.submitPrediction({
        matchId,
        userId,
        innings: 1,
        over: 0,
        bucket: (["0-5", "6-10", "11+"] as const)[i % 3]!,
      });
    await Promise.all(fans.map(predict));
    await assert.rejects(predict(fans[0]!, 0), { code: "PREDICTION_EXISTS" });
    for (let i = 0; i < 6; i++) await deliveries.appendBall({ matchId, runs: 0 });
    await assert.rejects(predict(fans[0]!, 0), { code: "PREDICTION_LOCKED" });
    assert.equal((await deliveries.latestDelivery(inning!.id, matchId, 1))?.seq, 6);
    assert.deepEqual(
      (await deliveries.listSince(matchId, { since: 4 })).map((b) => b.seq),
      [5, 6],
    );
    await Promise.all([recoverClosedOvers(),recoverClosedOvers()]);
    const board = await predictions.getLeaderboard(matchId, 100);
    assert.equal(board.length, fans.length);
    board.forEach((entry, i) => {
      assert.equal(entry.predictionsCount, 1);
      assert.equal(entry.totalPoints, i < 20 ? 10 : i < 40 ? 3 : 0);
    });
    await predictions.submitPrediction({
      matchId,
      userId: fans[0]!,
      innings: 1,
      over: 1,
      bucket: "6-10",
    });
    for (let i = 0; i < 6; i++) await deliveries.appendBall({ matchId, runs: 1 });
    await recoverClosedOvers();
    const [winner] = await predictions.getLeaderboard(matchId, 1);
    assert.equal(winner?.totalPoints, 20);
    assert.equal(winner?.correctPredictions, 2);
    assert.equal(winner?.predictionsCount, 2);
    const attempts = await Promise.allSettled(
      Array.from({ length: 12 }, () => chat.postMessage({ matchId, userId: fans[0]!, text: "Hi" })),
    );
    assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 5);
    for (const a of attempts)
      if (a.status === "rejected") assert.equal(a.reason.code, "CHAT_RATE_LIMITED");
    await chat.postMessage({ matchId, userId: fans[1]!, text: "Hello" });
    assert.equal((await chat.listRecent(matchId)).length, 6);
  } finally {
    // Cancel only the synthetic events produced by this test fixture.
    await db.delete(outbox).where(eq(outbox.matchId, matchId));
    await db.delete(matches).where(eq(matches.id, matchId));
    await db.delete(user).where(inArray(user.id, fans));
  }
}
