import db, { eq, matchUserStats, sql, user } from "@repo/database";

import { ServiceError } from "../errors";
import { cleanPreferencesUpdate, type ProfilePreferencesInput } from "./model";

export interface Profile {
  hideLeaderboardName: boolean;
  stats: {
    totalPoints: number;
    predictionsCount: number;
    correctPredictions: number;
    matchesPlayed: number;
  };
}

export class ProfileService {
  async getProfile(userId: string): Promise<Profile> {
    const [row] = await db
      .select({ hideLeaderboardName: user.hideLeaderboardName })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    if (!row) throw new ServiceError("User not found", 404, "USER_NOT_FOUND");

    const [totals] = await db
      .select({
        totalPoints: sql<number>`coalesce(sum(${matchUserStats.totalPoints}), 0)::int`,
        predictionsCount: sql<number>`coalesce(sum(${matchUserStats.predictionsCount}), 0)::int`,
        correctPredictions: sql<number>`coalesce(sum(${matchUserStats.correctPredictions}), 0)::int`,
        matchesPlayed: sql<number>`count(distinct ${matchUserStats.matchId})::int`,
      })
      .from(matchUserStats)
      .where(eq(matchUserStats.userId, userId));

    return {
      hideLeaderboardName: row.hideLeaderboardName,
      stats: {
        totalPoints: totals?.totalPoints ?? 0,
        predictionsCount: totals?.predictionsCount ?? 0,
        correctPredictions: totals?.correctPredictions ?? 0,
        matchesPlayed: totals?.matchesPlayed ?? 0,
      },
    };
  }

  async updatePreferences(
    userId: string,
    input: ProfilePreferencesInput,
  ): Promise<Profile> {
    const update = cleanPreferencesUpdate(input);
    const [row] = await db
      .update(user)
      .set(update)
      .where(eq(user.id, userId))
      .returning({ id: user.id });
    if (!row) throw new ServiceError("User not found", 404, "USER_NOT_FOUND");
    return this.getProfile(userId);
  }
}
