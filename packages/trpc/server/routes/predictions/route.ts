import { decodeMatchId } from "../../utils/match-id";

import { z } from "../../schema";
import { predictionService } from "../../services";
import { protectedProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  leaderboardEntryOutputSchema,
  leaderboardInputSchema,
  performanceOutputSchema,
  predictionOutputSchema,
  submitPredictionInputSchema,
} from "./model";

const TAGS = ["Predictions"];
const getSubmitPath = generatePath("/matches/{matchId}/predictions");
const getLeaderboardPath = generatePath("/matches/{matchId}/leaderboard");
const getPerformancePath = generatePath("/matches/{matchId}/performance");

export const predictionsRouter = router({
  window: protectedProcedure
    .input(z.object({ matchId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      try {
        return await predictionService.getWindow(input.matchId, ctx.user.id);
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  submit: protectedProcedure
    .meta({ openapi: { method: "POST", path: getSubmitPath(""), tags: TAGS } })
    .input(submitPredictionInputSchema)
    .output(predictionOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await predictionService.submitPrediction({
          matchId: decodeMatchId(ctx.req.baseUrl, input.matchId),
          userId: ctx.user.id,
          inningsId: input.inningsId,
          cycleStart: input.cycleStart,
          innings: input.innings,
          over: input.over,
          bucket: input.bucket,
        });
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  performance: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPerformancePath(""), tags: TAGS } })
    .input(z.object({ matchId: z.string().min(1) }))
    .output(performanceOutputSchema)
    .query(async ({ ctx, input }) => {
      try {
        return await predictionService.getPerformance(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          ctx.user.id,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  leaderboard: publicProcedure
    .meta({ openapi: { method: "GET", path: getLeaderboardPath(""), tags: TAGS } })
    .input(leaderboardInputSchema)
    .output(z.array(leaderboardEntryOutputSchema))
    .query(async ({ input, ctx }) => {
      try {
        return await predictionService.getLeaderboard(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          input.limit,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
