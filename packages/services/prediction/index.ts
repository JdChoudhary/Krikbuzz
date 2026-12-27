import { and, asc, desc, eq, sql } from "@repo/database";
import db, { balls, innings, matchUserStats, matches, predictions, user } from "@repo/database";

import { ServiceError } from "../errors";
import {
  isPredictionBucket,
  leaderboardName,
  type LeaderboardEntry,
  type SubmitPredictionInput,
} from "./model";
import { summarizePerformance, type FanPerformance } from "./gamification";

type Prediction = typeof predictions.$inferSelect;

export class PredictionService {
  // One snapshot keeps the target and the signed-in fan's pick in the same cycle.
  async getWindow(matchId: string, userId: string) {
    const over = sql<number>`coalesce(${balls.overNumber} + 1, 0)`;
    const [row] = await db
      .select({
        title: matches.title,
        inningsId: innings.id,
        status: matches.status,
        innings: matches.currentInnings,
        cycleStart: matches.cycleStart,
        over,
        limit: matches.oversPerInnings,
        saved: predictions.bucket,
      })
      .from(matches)
      .leftJoin(
        innings,
        and(
          eq(innings.matchId, matches.id),
          eq(innings.cycleStart, matches.cycleStart),
          eq(innings.inningsNumber, matches.currentInnings),
        ),
      )
      .leftJoin(
        balls,
        and(
          eq(balls.matchId, matches.id),
          eq(balls.seq, matches.currentSeq),
          eq(balls.cycleStart, matches.cycleStart),
          eq(balls.inningsNumber, matches.currentInnings),
        ),
      )
      .leftJoin(
        predictions,
        and(
          eq(predictions.matchId, matches.id),
          eq(predictions.userId, userId),
          eq(predictions.cycleStart, matches.cycleStart),
          eq(predictions.innings, matches.currentInnings),
          eq(predictions.overNumber, over),
        ),
      )
      .where(eq(matches.id, matchId));
    if (!row) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
    return row;
  }

  /**
   * Stores a prediction only if the target over has not started yet.
   * Shares the match lock with other fans so the simulator cannot start the over mid-insert.
   */
  async submitPrediction(input: SubmitPredictionInput): Promise<Prediction> {
    if (/^sm-\d+$/.test(input.matchId)) throw new ServiceError("Over predictions require delivery data.",409,"PREDICTIONS_UNAVAILABLE");
    if (!isPredictionBucket(input.bucket)) {
      throw new ServiceError(`Invalid bucket: ${input.bucket}`, 400, "INVALID_BUCKET");
    }
    if (!Number.isInteger(input.innings) || input.innings < 1) {
      throw new ServiceError("innings must be a positive integer", 400, "INVALID_INNINGS");
    }
    if (!Number.isInteger(input.over) || input.over < 0) {
      throw new ServiceError("over must be a non-negative integer", 400, "INVALID_OVER");
    }

    return db.transaction(async (tx) => {
      const [match] = await tx
        .select()
        .from(matches)
        .where(eq(matches.id, input.matchId))
        .for("share")
        .limit(1);
      if (!match) {
        throw new ServiceError(`Match ${input.matchId} not found`, 404, "MATCH_NOT_FOUND");
      }
      if (match.status !== "live") {
        throw new ServiceError("Match is not live", 409, "MATCH_NOT_LIVE");
      }
      if (input.over >= match.oversPerInnings) {
        throw new ServiceError("Over is out of range", 400, "INVALID_OVER");
      }

      if (input.cycleStart !== undefined && input.cycleStart !== match.cycleStart) {
        throw new ServiceError("This match has restarted", 409, "CYCLE_CHANGED");
      }
      if (input.innings !== match.currentInnings) {
        throw new ServiceError("Innings is not active", 409, "INNINGS_NOT_ACTIVE");
      }
      // Older window clients only sent cycleStart, which a seed reset reuses.
      if (input.inningsId || (match.seedOwned && input.cycleStart !== undefined)) {
        const [current] = await tx
          .select({ id: innings.id })
          .from(innings)
          .where(
            and(
              eq(innings.matchId, match.id),
              eq(innings.cycleStart, match.cycleStart),
              eq(innings.inningsNumber, input.innings),
            ),
          );
        if (!input.inningsId || current?.id !== input.inningsId)
          throw new ServiceError(
            "This fixture has changed. Refresh the prediction window.",
            409,
            "FIXTURE_CHANGED",
          );
      }
      // Even a wide on the first delivery closes the window. The sequence
      // at the locked match head identifies the last over that started.
      const [last] = await tx
        .select({ over: balls.overNumber })
        .from(balls)
        .where(
          and(
            eq(balls.matchId, match.id),
            eq(balls.seq, match.currentSeq),
            eq(balls.cycleStart, match.cycleStart),
            eq(balls.inningsNumber, input.innings),
          ),
        );
      const next = last ? last.over + 1 : 0;
      if (input.over !== next) {
        throw new ServiceError(
          input.over < next ? "Predictions for this over are locked" : "Only the next over is open",
          409,
          "PREDICTION_LOCKED",
        );
      }
      // The simulator normally creates innings one on the first delivery.
      // A pre-match pick needs its foreign key before that delivery.
      if (!last && input.innings === 1) {
        await tx
          .insert(innings)
          .values({
            matchId: match.id,
            cycleStart: match.cycleStart,
            inningsNumber: 1,
            battingTeam: match.homeTeam,
            bowlingTeam: match.awayTeam,
          })
          .onConflictDoNothing();
      }
      const [prediction] = await tx
        .insert(predictions)
        .values({
          matchId: input.matchId,
          cycleStart: match.cycleStart,
          userId: input.userId,
          innings: input.innings,
          overNumber: input.over,
          bucket: input.bucket,
        })
        .onConflictDoNothing({
          target: [
            predictions.matchId,
            predictions.cycleStart,
            predictions.userId,
            predictions.innings,
            predictions.overNumber,
          ],
        })
        .returning();
      if (!prediction)
        throw new ServiceError("You already predicted this over", 409, "PREDICTION_EXISTS");
      return prediction;
    });
  }

  async getPerformance(
    matchId: string,
    userId: string,
  ): Promise<FanPerformance & { hasPredicted: boolean }> {
    const [match] = await db
      .select({
        id: matches.id,
        status: matches.status,
        cycleStart: matches.cycleStart,
        oversPerInnings: matches.oversPerInnings,
      })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);
    if (!match) throw new ServiceError(`Match ${matchId} not found`, 404, "MATCH_NOT_FOUND");

    const allPicks = await db
      .select({
        innings: predictions.innings,
        overNumber: predictions.overNumber,
        points: predictions.points,
        scored: predictions.scored,
      })
      .from(predictions)
      .where(
        and(
          eq(predictions.matchId, matchId),
          eq(predictions.cycleStart, match.cycleStart),
          eq(predictions.userId, userId),
        ),
      )
      .orderBy(asc(predictions.innings), asc(predictions.overNumber));
    const picks = allPicks
      .filter((pick) => pick.scored)
      .map(({ innings, overNumber, points }) => ({ innings, overNumber, points }));

    const ranked = await db
      .select({ userId: matchUserStats.userId })
      .from(matchUserStats)
      .where(
        and(
          eq(matchUserStats.matchId, matchId),
          eq(matchUserStats.cycleStart, match.cycleStart),
        ),
      )
      .orderBy(
        desc(matchUserStats.totalPoints),
        desc(matchUserStats.correctPredictions),
        desc(matchUserStats.predictionsCount),
        asc(matchUserStats.updatedAt),
        asc(matchUserStats.userId),
      );
    const index = ranked.findIndex((row) => row.userId === userId);

    return {
      ...summarizePerformance({
        picks,
        oversPerInnings: match.oversPerInnings,
        rank: index === -1 ? null : index + 1,
        matchCompleted: match.status === "completed",
      }),
      hasPredicted: allPicks.length > 0,
    };
  }

  async getLeaderboard(matchId: string, limit = 50): Promise<LeaderboardEntry[]> {
    const rows = await db
      .select({
        entryId: matchUserStats.id,
        name: user.name,
        hidden: user.hideLeaderboardName,
        totalPoints: matchUserStats.totalPoints,
        predictionsCount: matchUserStats.predictionsCount,
        correctPredictions: matchUserStats.correctPredictions,
      })
      .from(matchUserStats)
      .innerJoin(
        matches,
        and(
          eq(matches.id, matchUserStats.matchId),
          eq(matches.cycleStart, matchUserStats.cycleStart),
        ),
      )
      .innerJoin(user, eq(matchUserStats.userId, user.id))
      .where(eq(matchUserStats.matchId, matchId))
      .orderBy(
        desc(matchUserStats.totalPoints),
        desc(matchUserStats.correctPredictions),
        desc(matchUserStats.predictionsCount),
        asc(matchUserStats.updatedAt),
        asc(matchUserStats.userId),
      )
      .limit(Math.min(Math.max(1, limit), 200));

    if (!rows.length) {
      const [match] = await db
        .select({ id: matches.id })
        .from(matches)
        .where(eq(matches.id, matchId));
      if (!match) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
    }
    return rows.map(({ hidden, ...row }, index) => ({
      rank: index + 1,
      ...row,
      name: leaderboardName(row.name, hidden),
    }));
  }
}
