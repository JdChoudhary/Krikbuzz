import { and, count, eq } from "@repo/database";
import db, { matchWinVotes, matches } from "@repo/database";

import { ServiceError } from "../errors";
import { isWinVoteSide, type WinVoteSide, type WinVoteTally } from "./model";

interface MatchSlice {
  id: string;
  homeTeam: string;
  awayTeam: string;
  cycleStart: number;
}

export class VoteService {
  private async requireMatch(matchId: string): Promise<MatchSlice> {
    const [match] = await db
      .select({
        id: matches.id,
        homeTeam: matches.homeTeam,
        awayTeam: matches.awayTeam,
        cycleStart: matches.cycleStart,
      })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);
    if (!match) {
      throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
    }
    return match;
  }

  private async tally(match: MatchSlice, userId?: string): Promise<WinVoteTally> {
    const rows = await db
      .select({ side: matchWinVotes.side, total: count() })
      .from(matchWinVotes)
      .where(
        and(eq(matchWinVotes.matchId, match.id), eq(matchWinVotes.cycleStart, match.cycleStart)),
      )
      .groupBy(matchWinVotes.side);
    const homeVotes = Number(rows.find((row) => row.side === "home")?.total ?? 0);
    const awayVotes = Number(rows.find((row) => row.side === "away")?.total ?? 0);
    const totalVotes = homeVotes + awayVotes;
    const homePercent = totalVotes > 0 ? Math.round((homeVotes * 100) / totalVotes) : 0;
    const awayPercent = totalVotes > 0 ? 100 - homePercent : 0;

    let choice: WinVoteSide | null = null;
    if (userId) {
      const [pick] = await db
        .select({ side: matchWinVotes.side })
        .from(matchWinVotes)
        .where(
          and(
            eq(matchWinVotes.matchId, match.id),
            eq(matchWinVotes.cycleStart, match.cycleStart),
            eq(matchWinVotes.userId, userId),
          ),
        )
        .limit(1);
      choice = pick?.side ?? null;
    }

    return {
      matchId: match.id,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      totalVotes,
      homeVotes,
      awayVotes,
      homePercent,
      awayPercent,
      choice,
    };
  }

  async getVote(matchId: string, userId?: string): Promise<WinVoteTally> {
    const match = await this.requireMatch(matchId);
    return this.tally(match, userId);
  }

  async castVote(
    matchId: string,
    userId: string,
    side: string,
    cycle: number,
  ): Promise<WinVoteTally> {
    if (!isWinVoteSide(side)) {
      throw new ServiceError("Pick one of the two teams.", 400, "INVALID_WIN_VOTE");
    }
    const match = await db.transaction(async (tx) => {
      const [match] = await tx
        .select({
          id: matches.id,
          homeTeam: matches.homeTeam,
          awayTeam: matches.awayTeam,
          cycleStart: matches.cycleStart,
          status: matches.status,
        })
        .from(matches)
        .where(eq(matches.id, matchId))
        .for("share");
      if (!match || match.status === "completed" || match.cycleStart !== cycle)
        throw new ServiceError("Voting has closed for this match.", 409, "POLL_CLOSED");
      await tx
        .insert(matchWinVotes)
        .values({
          matchId: match.id,
          cycleStart: match.cycleStart,
          userId,
          side,
        })
        .onConflictDoUpdate({
          target: [matchWinVotes.matchId, matchWinVotes.cycleStart, matchWinVotes.userId],
          set: { side, updatedAt: new Date() },
        });
      return match;
    });
    return this.tally(match, userId);
  }
}
