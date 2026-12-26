import { z } from "../../schema";
import { cricLiveService, cricsheetService, statsService } from "../../services";
import { adminProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";

const TAGS = ["Stats"];

const formatSchema = z.enum(["all", "test", "odi", "t20i", "t20"]);
const sortBySchema = z.enum(["runs", "wickets", "strikeRate", "battingAverage", "economy"]);

export const statsRouter = router({
  series: publicProcedure
    .meta({ openapi: { method: "GET", path: "/series", tags: TAGS } })
    .input(z.void())
    .output(
      z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          shortName: z.string().nullable(),
          source: z.string(),
          format: z.string(),
          season: z.string().nullable(),
          logoUrl: z.string().nullable(),
          status: z.string(),
          lastSyncedAt: z.date().nullable(),
          matchCount: z.number().int(),
          liveCount: z.number().int(),
        }),
      ),
    )
    .query(async () => {
      try {
        return await statsService.listSeries();
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  players: publicProcedure
    .meta({ openapi: { method: "GET", path: "/players/stats", tags: TAGS } })
    .input(
      z
        .object({
          format: formatSchema.optional(),
          search: z.string().trim().max(80).optional(),
          sortBy: sortBySchema.optional(),
          limit: z.number().int().min(1).max(200).optional(),
        })
        .optional(),
    )
    .output(
      z.object({
        players: z.array(
          z.object({
            playerId: z.string(),
            name: z.string(),
            country: z.string().nullable(),
            imageUrl: z.string().nullable(),
            format: z.string(),
            source: z.string(),
            matchesCount: z.number().int(),
            inningsBatted: z.number().int(),
            notOuts: z.number().int(),
            runs: z.number().int(),
            ballsFaced: z.number().int(),
            highScore: z.number().int(),
            fours: z.number().int(),
            sixes: z.number().int(),
            fifties: z.number().int(),
            hundreds: z.number().int(),
            battingAverage: z.number(),
            strikeRate: z.number(),
            wickets: z.number().int(),
            ballsBowled: z.number().int(),
            runsConceded: z.number().int(),
            bestBowling: z.string().nullable(),
            economy: z.number(),
            fiveWickets: z.number().int(),
            lastUpdatedAt: z.date(),
            staleAfter: z.date(),
            isStale: z.boolean(),
          }),
        ),
        lastUpdatedAt: z.date().nullable(),
        nextRefreshAt: z.date().nullable(),
      }),
    )
    .query(async ({ input }) => {
      try {
        return await statsService.listPlayerStats(input ?? {});
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  syncStatus: adminProcedure
    .meta({ openapi: { method: "GET", path: "/admin/sync/status", tags: TAGS } })
    .input(z.void())
    .output(
      z.object({
        jobs: z.array(
          z.object({
            id: z.string(),
            source: z.string(),
            status: z.string(),
            recordsProcessed: z.number().int(),
            lastError: z.string().nullable(),
            lastSyncedAt: z.date().nullable(),
            nextSyncAt: z.date().nullable(),
            updatedAt: z.date(),
          }),
        ),
        cricliveQuota: z.object({
          provider: z.string(),
          quotaDate: z.string(),
          used: z.number().int(),
          limit: z.number().int(),
          remaining: z.number().int(),
          lastCallAt: z.date().nullable(),
          lastEndpoint: z.string().nullable(),
          lastStatus: z.number().int().nullable(),
        }),
      }),
    )
    .query(async () => {
      try {
        return await statsService.getSyncStatus();
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  syncCricsheet: adminProcedure
    .meta({ openapi: { method: "POST", path: "/admin/sync/cricsheet", tags: TAGS } })
    .input(
      z
        .object({
          zipUrl: z.string().url().optional(),
          maxMatches: z.number().int().min(1).max(1000).optional(),
        })
        .optional(),
    )
    .output(
      z.object({
        matchesParsed: z.number().int(),
        seriesUpserted: z.number().int(),
        playersUpserted: z.number().int(),
        statsRowsUpserted: z.number().int(),
        lastSyncedAt: z.date(),
        nextSyncAt: z.date(),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        return await cricsheetService.syncFromUrl(input ?? {});
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  syncCricLive: adminProcedure
    .meta({ openapi: { method: "POST", path: "/admin/sync/criclive", tags: TAGS } })
    .input(z.object({ mode: z.enum(["schedule", "live"]).default("live") }).optional())
    .output(
      z.object({
        fixturesFound: z.number().int(),
        savedCount: z.number().int(),
        quota: z.object({
          used: z.number().int(),
          limit: z.number().int(),
          remaining: z.number().int(),
        }),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const mode = input?.mode ?? "live";
        const result =
          mode === "schedule"
            ? await cricLiveService.syncSchedule()
            : await cricLiveService.syncLive();
        const quota = await cricLiveService.getQuotaStatus();
        return {
          fixturesFound: result.fixturesFound,
          savedCount: result.matches.length,
          quota: { used: quota.used, limit: quota.limit, remaining: quota.remaining },
        };
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
