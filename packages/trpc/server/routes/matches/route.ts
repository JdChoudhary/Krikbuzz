import { matchModel } from "@repo/services";
import { TRPCError } from "@trpc/server";
import { z } from "../../schema";
import { ballService, demoService, matchService, sportMonksService } from "../../services";
import { adminProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { decodeMatchId } from "../../utils/match-id";
import { generatePath } from "../../utils/path-generator";
import {
  ballsOutputSchema,
  listBallsInputSchema,
  listMatchesInputSchema,
  matchIdInputSchema,
  matchOutputSchema,
  scoreboardOutputSchema,
  simulateInputSchema,
  simulateOutputSchema,
  syncSportMonksInputSchema,
  syncSportMonksOutputSchema,
} from "./model";

const TAGS = ["Matches"];
const getPath = generatePath("/matches");

export const matchesRouter = router({
  list: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath(""), tags: TAGS } })
    .input(listMatchesInputSchema.optional())
    .output(z.array(matchOutputSchema))
    .query(async () => {
      try {
        return await matchService.listMatches();
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  getScoreboard: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/{matchId}/scoreboard"), tags: TAGS } })
    .input(matchIdInputSchema)
    .output(scoreboardOutputSchema)
    .query(async ({ input, ctx }) => {
      try {
        return await matchService.getScoreboard(decodeMatchId(ctx.req.baseUrl, input.matchId));
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  getBalls: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/{matchId}/balls"), tags: TAGS } })
    .input(listBallsInputSchema)
    .output(ballsOutputSchema)
    .query(async ({ input, ctx }) => {
      try {
        return await ballService.replayPage(decodeMatchId(ctx.req.baseUrl, input.matchId), input);
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  syncSportMonks: adminProcedure
    .meta({ openapi: { method: "POST", path: getPath("/sportmonks/sync"), tags: TAGS } })
    .input(syncSportMonksInputSchema)
    .output(syncSportMonksOutputSchema)
    .mutation(async ({ input }) => {
      try {
        return await sportMonksService.syncFixtures(input ?? {});
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  simulate: adminProcedure
    .meta({ openapi: { method: "POST", path: getPath("/{matchId}/simulate"), tags: TAGS } })
    .input(simulateInputSchema)
    .output(simulateOutputSchema)
    .mutation(async ({ input }) => {
      if (input.matchId !== matchModel.DEMO_MATCH_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only the demo match can be simulated" });
      }
      const { matchId: _matchId, ...options } = input;
      try {
        const result = await demoService.simulateMatchBall(matchModel.DEMO_MATCH_ID, options);
        return { ok: true as const, ...result };
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
