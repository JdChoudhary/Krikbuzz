import db, { and, balls, eq, matchUserStats, predictions, sql } from "@repo/database";
import { bucketForRuns, pointsForPrediction } from "./model";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Called only by the delivery transaction that closes an over or innings.
export async function settleOver(tx: Tx, ball: typeof balls.$inferSelect) {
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
