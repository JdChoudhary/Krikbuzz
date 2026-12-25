import defaultDb, {
  and,
  apiQuotaUsage,
  desc,
  eq,
  ilike,
  matches,
  players,
  playerStats,
  series,
  sql,
  syncJobs,
} from "@repo/database";
import { CRICLIVE_PROVIDER } from "../criclive/client";

export type StatsFormatFilter = "all" | "test" | "odi" | "t20i" | "t20";
export type StatsSortBy = "runs" | "wickets" | "strikeRate" | "battingAverage" | "economy";

export class StatsService {
  constructor(private readonly db: typeof defaultDb = defaultDb) {}

  async listSeries() {
    const rows = await this.db
      .select({
        id: series.id,
        name: series.name,
        shortName: series.shortName,
        source: series.source,
        format: series.format,
        season: series.season,
        logoUrl: series.logoUrl,
        status: series.status,
        lastSyncedAt: series.lastSyncedAt,
        matchCount: sql<number>`count(${matches.id})::int`,
        liveCount: sql<number>`count(${matches.id}) filter (where ${matches.status} = 'live')::int`,
      })
      .from(series)
      .leftJoin(matches, eq(matches.seriesId, series.id))
      .groupBy(series.id)
      .orderBy(
        desc(sql`count(${matches.id}) filter (where ${matches.status} = 'live')`),
        desc(sql`${series.status} = 'live'`),
        desc(sql`coalesce(${series.startDate}, ${series.updatedAt})`),
      )
      .limit(50);
    return rows;
  }

  async listPlayerStats(options: {
    format?: StatsFormatFilter;
    search?: string;
    sortBy?: StatsSortBy;
    limit?: number;
  } = {}) {
    const format = options.format ?? "all";
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
    const search = options.search?.trim();

    const orderExpr =
      options.sortBy === "wickets"
        ? desc(playerStats.wickets)
        : options.sortBy === "strikeRate"
          ? desc(playerStats.strikeRate)
          : options.sortBy === "battingAverage"
            ? desc(playerStats.battingAverage)
            : options.sortBy === "economy"
              ? sql`case when ${playerStats.ballsBowled} > 0 then ${playerStats.economy} else 999 end asc`
              : desc(playerStats.runs);

    const rows = await this.db
      .select({
        playerId: players.id,
        name: players.name,
        country: players.country,
        imageUrl: players.imageUrl,
        format: playerStats.format,
        source: playerStats.source,
        matchesCount: playerStats.matchesCount,
        inningsBatted: playerStats.inningsBatted,
        notOuts: playerStats.notOuts,
        runs: playerStats.runs,
        ballsFaced: playerStats.ballsFaced,
        highScore: playerStats.highScore,
        fours: playerStats.fours,
        sixes: playerStats.sixes,
        fifties: playerStats.fifties,
        hundreds: playerStats.hundreds,
        battingAverage: playerStats.battingAverage,
        strikeRate: playerStats.strikeRate,
        wickets: playerStats.wickets,
        ballsBowled: playerStats.ballsBowled,
        runsConceded: playerStats.runsConceded,
        bestBowling: playerStats.bestBowling,
        economy: playerStats.economy,
        fiveWickets: playerStats.fiveWickets,
        lastUpdatedAt: playerStats.lastUpdatedAt,
        staleAfter: playerStats.staleAfter,
      })
      .from(playerStats)
      .innerJoin(players, eq(players.id, playerStats.playerId))
      .where(
        and(
          eq(playerStats.format, format),
          search ? ilike(players.name, `%${search}%`) : undefined,
        ),
      )
      .orderBy(orderExpr, desc(playerStats.runs))
      .limit(limit);

    const now = Date.now();
    const lastUpdatedAt = rows.reduce<Date | null>(
      (latest, r) => (!latest || r.lastUpdatedAt > latest ? r.lastUpdatedAt : latest),
      null,
    );
    const nextRefreshAt = rows.reduce<Date | null>(
      (earliest, r) => (!earliest || r.staleAfter < earliest ? r.staleAfter : earliest),
      null,
    );

    return {
      players: rows.map((r) => ({
        ...r,
        isStale: r.staleAfter.getTime() <= now,
      })),
      lastUpdatedAt,
      nextRefreshAt,
    };
  }

  async getSyncStatus() {
    const jobs = await this.db.select().from(syncJobs).orderBy(syncJobs.id);
    const quotaDate = new Date().toISOString().slice(0, 10);
    const [quota] = await this.db
      .select()
      .from(apiQuotaUsage)
      .where(
        and(eq(apiQuotaUsage.provider, CRICLIVE_PROVIDER), eq(apiQuotaUsage.quotaDate, quotaDate)),
      )
      .limit(1);

    const limit = quota?.dailyLimit ?? Number(process.env.CRICLIVE_DAILY_LIMIT || 100);
    const used = quota?.callsUsed ?? 0;

    return {
      jobs,
      cricliveQuota: {
        provider: CRICLIVE_PROVIDER,
        quotaDate,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        lastCallAt: quota?.lastCallAt ?? null,
        lastEndpoint: quota?.lastEndpoint ?? null,
        lastStatus: quota?.lastStatus ?? null,
      },
    };
  }
}
