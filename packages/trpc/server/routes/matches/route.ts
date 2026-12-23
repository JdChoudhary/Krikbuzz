import { z } from "../../schema";
import { ballService, demoService, matchService } from "../../services";
import { adminProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  ballsOutputSchema,
  listBallsInputSchema,
  listMatchesInputSchema,
  matchIdInputSchema,
  matchOutputSchema,
  scoreboardOutputSchema,
  simulateOutputSchema,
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
    .query(async ({ input }) => {
      try {
        return await matchService.getScoreboard(input.matchId);
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  getBalls: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/{matchId}/balls"), tags: TAGS } })
    .input(listBallsInputSchema)
    .output(ballsOutputSchema)
    .query(async ({ input }) => {
      try {
        await matchService.requireMatch(input.matchId);
        const balls = await ballService.listSince(input.matchId, {
          since: input.since,
          limit: input.limit,
        });
        return { balls };
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  simulate: adminProcedure
    .meta({ openapi: { method: "POST", path: getPath("/{matchId}/simulate"), tags: TAGS } })
    .input(matchIdInputSchema)
    .output(simulateOutputSchema)
    .mutation(async ({ input }) => {
      try {
        const result = await demoService.simulateMatchBall(input.matchId);
        return { ok: true as const, ...result };
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
