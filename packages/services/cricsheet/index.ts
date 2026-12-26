import defaultDb, {
  innings,
  matches,
  players,
  playerStats,
  series,
  sql,
  syncJobs,
} from "@repo/database";
import { ServiceError } from "../errors";
import {
  DEFAULT_CRICSHEET_URL,
  STATS_REFRESH_INTERVAL_MS,
  aggregateCricsheetMatches,
  cricsheetMatchSchema,
  type CricsheetMatch,
} from "./model";
import { readZipEntries } from "./zip";

type Database = typeof defaultDb;

export const CRICSHEET_JOB_ID = "cricsheet_monthly";

export interface CricsheetSyncResult {
  matchesParsed: number;
  seriesUpserted: number;
  playersUpserted: number;
  statsRowsUpserted: number;
  lastSyncedAt: Date;
  nextSyncAt: Date;
}

export class CricsheetService {
  constructor(
    private readonly db: Database = defaultDb,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async syncFromUrl(options: { zipUrl?: string; maxMatches?: number } = {}): Promise<CricsheetSyncResult> {
    const zipUrl = options.zipUrl ?? process.env.CRICSHEET_ZIP_URL ?? DEFAULT_CRICSHEET_URL;
    const maxMatches = Math.min(Math.max(options.maxMatches ?? 100, 1), 1000);
    await this.markJob("running", 0, null);

    try {
      const response = await this.fetcher(zipUrl, {
        signal: AbortSignal.timeout(60_000),
        headers: { "user-agent": "Krikbuzz-Live/1.0 (historical stats sync)" },
      });
      if (!response.ok) {
        throw new ServiceError(
          `Cricsheet download failed with HTTP ${response.status}`,
          502,
          "CRICSHEET_HTTP_ERROR",
        );
      }
      const archive = Buffer.from(await response.arrayBuffer());
      const entries = readZipEntries(archive)
        .filter((entry) => entry.name.endsWith(".json"))
        .slice(0, maxMatches);

      const items: Array<{ fileId: string; data: CricsheetMatch }> = [];
      for (const entry of entries) {
        try {
          const parsed = cricsheetMatchSchema.safeParse(JSON.parse(entry.read().toString("utf8")));
          if (parsed.success && parsed.data.info.teams.length >= 2) {
            items.push({
              fileId: entry.name.replace(/\.json$/i, "").split("/").pop() ?? entry.name,
              data: parsed.data,
            });
          }
        } catch {
          // Skip malformed individual match files without aborting the batch.
        }
      }

      if (!items.length) {
        throw new ServiceError("No valid Cricsheet matches found in archive", 422, "CRICSHEET_EMPTY");
      }
      return await this.persistBatch(items);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cricsheet sync failed";
      await this.markJob("error", 0, message.slice(0, 300));
      throw error;
    }
  }

  async persistBatch(items: Array<{ fileId: string; data: CricsheetMatch }>): Promise<CricsheetSyncResult> {
    const batch = aggregateCricsheetMatches(items);
    const now = new Date();
    const staleAfter = new Date(now.getTime() + STATS_REFRESH_INTERVAL_MS);

    await this.db.transaction(async (tx) => {
      for (const s of batch.series) {
        await tx
          .insert(series)
          .values({
            id: s.id,
            name: s.name,
            season: s.season,
            format: s.format,
            source: "cricsheet",
            status: "completed",
            startDate: s.startDate,
            lastSyncedAt: now,
          })
          .onConflictDoUpdate({
            target: series.id,
            set: {
              name: s.name,
              season: s.season,
              format: s.format,
              lastSyncedAt: now,
              updatedAt: now,
            },
          });
      }

      for (const p of batch.players.values()) {
        await tx
          .insert(players)
          .values({
            id: p.id,
            name: p.name,
            fullName: p.name,
            registryId: p.registryId,
            country: p.country,
            statsUpdatedAt: now,
          })
          .onConflictDoUpdate({
            target: players.id,
            set: {
              name: p.name,
              country: p.country ?? sql`${players.country}`,
              statsUpdatedAt: now,
              updatedAt: now,
            },
          });
      }

      for (const m of batch.matches) {
        await tx
          .insert(matches)
          .values({
            id: m.id,
            seriesId: m.seriesId,
            title: m.title,
            venue: m.venue,
            homeTeam: m.homeTeam,
            awayTeam: m.awayTeam,
            status: "completed",
            currentInnings: m.currentInnings,
            totalInnings: m.totalInnings,
            oversPerInnings: m.oversPerInnings,
            startedAt: m.startedAt,
            completedAt: m.completedAt,
            providerInfo: {
              home: { code: null, logo: null },
              away: { code: null, logo: null },
              result: m.result,
              winner: m.winner,
              extrasAvailable: [],
            },
          })
          .onConflictDoNothing({ target: matches.id });

        for (const inn of m.innings) {
          await tx
            .insert(innings)
            .values({
              matchId: m.id,
              cycleStart: 0,
              inningsNumber: inn.inningsNumber,
              battingTeam: inn.battingTeam,
              bowlingTeam: inn.bowlingTeam,
              totalRuns: inn.totalRuns,
              totalWickets: inn.totalWickets,
              legalBalls: inn.legalBalls,
              extras: inn.extras,
              targetRuns: inn.targetRuns,
              status: "completed",
              completedAt: m.completedAt,
            })
            .onConflictDoNothing({
              target: [innings.matchId, innings.cycleStart, innings.inningsNumber],
            });
        }
      }

      for (const [format, accMap] of batch.statsByFormat) {
        for (const acc of accMap.values()) {
          const outs = Math.max(0, acc.inningsBatted - acc.notOuts);
          const battingAverage =
            outs > 0 ? Math.round((acc.runs * 100) / outs) / 100 : acc.runs;
          const strikeRate =
            acc.ballsFaced > 0 ? Math.round((acc.runs * 10000) / acc.ballsFaced) / 100 : 0;
          const economy =
            acc.ballsBowled > 0
              ? Math.round((acc.runsConceded * 600) / acc.ballsBowled) / 100
              : 0;
          const bestBowling =
            acc.bestWickets > 0 || acc.bestRuns < Number.POSITIVE_INFINITY
              ? `${acc.bestWickets}/${acc.bestRuns === Number.POSITIVE_INFINITY ? 0 : acc.bestRuns}`
              : null;

          await tx
            .insert(playerStats)
            .values({
              playerId: acc.playerId,
              format,
              source: "cricsheet",
              matchesCount: acc.matches.size,
              inningsBatted: acc.inningsBatted,
              notOuts: acc.notOuts,
              runs: acc.runs,
              ballsFaced: acc.ballsFaced,
              highScore: acc.highScore,
              fours: acc.fours,
              sixes: acc.sixes,
              fifties: acc.fifties,
              hundreds: acc.hundreds,
              battingAverage,
              strikeRate,
              wickets: acc.wickets,
              ballsBowled: acc.ballsBowled,
              runsConceded: acc.runsConceded,
              bestBowling,
              economy,
              fiveWickets: acc.fiveWickets,
              lastUpdatedAt: now,
              staleAfter,
            })
            .onConflictDoUpdate({
              target: [playerStats.playerId, playerStats.format, playerStats.source],
              set: {
                matchesCount: acc.matches.size,
                inningsBatted: acc.inningsBatted,
                notOuts: acc.notOuts,
                runs: acc.runs,
                ballsFaced: acc.ballsFaced,
                highScore: acc.highScore,
                fours: acc.fours,
                sixes: acc.sixes,
                fifties: acc.fifties,
                hundreds: acc.hundreds,
                battingAverage,
                strikeRate,
                wickets: acc.wickets,
                ballsBowled: acc.ballsBowled,
                runsConceded: acc.runsConceded,
                bestBowling,
                economy,
                fiveWickets: acc.fiveWickets,
                lastUpdatedAt: now,
                staleAfter,
              },
            });
        }
      }
    });

    let statsRowsUpserted = 0;
    for (const accMap of batch.statsByFormat.values()) statsRowsUpserted += accMap.size;

    await this.markJob("ok", batch.matches.length, null, now, staleAfter);
    return {
      matchesParsed: batch.matches.length,
      seriesUpserted: batch.series.length,
      playersUpserted: batch.players.size,
      statsRowsUpserted,
      lastSyncedAt: now,
      nextSyncAt: staleAfter,
    };
  }

  async isRefreshDue(): Promise<boolean> {
    const [job] = await this.db
      .select()
      .from(syncJobs)
      .where(sql`${syncJobs.id} = ${CRICSHEET_JOB_ID}`)
      .limit(1);
    if (!job || !job.nextSyncAt) return true;
    return job.nextSyncAt.getTime() <= Date.now();
  }

  private async markJob(
    status: "running" | "ok" | "error",
    recordsProcessed: number,
    lastError: string | null,
    lastSyncedAt?: Date,
    nextSyncAt?: Date,
  ) {
    await this.db
      .insert(syncJobs)
      .values({
        id: CRICSHEET_JOB_ID,
        source: "cricsheet",
        status,
        recordsProcessed,
        lastError,
        lastSyncedAt: lastSyncedAt ?? null,
        nextSyncAt: nextSyncAt ?? null,
      })
      .onConflictDoUpdate({
        target: syncJobs.id,
        set: {
          status,
          recordsProcessed,
          lastError,
          ...(lastSyncedAt ? { lastSyncedAt } : {}),
          ...(nextSyncAt ? { nextSyncAt } : {}),
          updatedAt: new Date(),
        },
      });
  }
}
