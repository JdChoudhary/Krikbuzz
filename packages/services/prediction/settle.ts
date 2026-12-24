import db, {
  and,
  balls,
  eq,
  innings,
  matches,
  matchUserStats,
  predictions,
  sql,
} from "@repo/database";
import { bucketForRuns, pointsForPrediction } from "./model";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type Over = Pick<
  typeof balls.$inferSelect,
  "matchId" | "cycleStart" | "inningsNumber" | "overNumber"
>;
export async function settleOver(tx: Tx, ball: Over) {
  const { matchId, inningsNumber, overNumber, cycleStart } = ball;
  const overBalls = await tx
    .select({ runs: balls.runs })
    .from(balls)
    .where(
      and(
        eq(balls.matchId, matchId),
        eq(balls.cycleStart, cycleStart),
        eq(balls.inningsNumber, inningsNumber),
        eq(balls.overNumber, overNumber),
      ),
    );
  const runs = overBalls.reduce((sum, ball) => sum + ball.runs, 0);
  const actual = bucketForRuns(runs);

  // Only rows claimed by this UPDATE contribute to totals, even on concurrent retries.
  // Keep a consistent user order when two overs touch the same leaderboard.
  await tx.execute(sql`
      WITH awarded AS (
        UPDATE ${predictions}
        SET scored = true, scored_at = now(), points = CASE bucket
          WHEN '0-5' THEN ${pointsForPrediction("0-5", actual)}::integer
          WHEN '6-10' THEN ${pointsForPrediction("6-10", actual)}::integer
          WHEN '11+' THEN ${pointsForPrediction("11+", actual)}::integer
        END
        WHERE match_id = ${matchId} AND cycle_start = ${cycleStart} AND innings = ${inningsNumber}
          AND "over" = ${overNumber} AND scored = false
        RETURNING match_id, cycle_start, user_id, points
      )
      INSERT INTO ${matchUserStats} AS stats
        (match_id, cycle_start, user_id, total_points, predictions_count, correct_predictions)
      SELECT match_id, cycle_start, user_id, points, 1, (points = 10)::integer
      FROM awarded ORDER BY user_id
      ON CONFLICT (match_id, cycle_start, user_id) DO UPDATE SET
        total_points = stats.total_points + excluded.total_points,
        predictions_count = stats.predictions_count + 1,
        correct_predictions = stats.correct_predictions + excluded.correct_predictions,
        updated_at = now()
    `);
}

// Legacy writers can commit the closing delivery without awarding picks.
// A consistent snapshot prevents a local fixture replacement from changing
// the history between detection and settlement.
export async function recoverClosedOvers() {
  await db.transaction(
    async (tx) => {
      const {
        rows: [lock],
      } = await tx.execute<{ acquired: boolean }>(
        sql`SELECT pg_try_advisory_xact_lock(71433, 1) AS acquired`,
      );
      if (!lock?.acquired) return;
      const closed = await tx.execute<Over>(sql`
      WITH pending AS (
        SELECT DISTINCT match_id, cycle_start, innings, "over"
        FROM ${predictions} WHERE scored = false
      )
      SELECT p.match_id AS "matchId", p.cycle_start AS "cycleStart",
        p.innings AS "inningsNumber", p."over" AS "overNumber"
      FROM pending p
      JOIN ${innings} i ON i.match_id=p.match_id AND i.cycle_start=p.cycle_start
        AND i.innings_number=p.innings
      JOIN ${matches} m ON m.id=p.match_id
      WHERE (i.legal_balls >= (p."over"+1)*6 OR i.status='completed'
        OR (m.cycle_start=p.cycle_start AND m.status='completed'))
        AND EXISTS (SELECT 1 FROM ${balls} b WHERE b.innings_id=i.id AND b.over_number=p."over")
      ORDER BY p.match_id, p.cycle_start, p.innings, p."over"
      LIMIT 25
    `);
      for (const over of closed.rows) await settleOver(tx, over);
    },
    { isolationLevel: "repeatable read" },
  );
}
