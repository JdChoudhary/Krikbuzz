import { TRPCError } from "@trpc/server";
import { matchModel } from "@repo/services";
import { decodeMatchId } from "../../utils/match-id";

import { z } from "../../schema";
import { crowdService } from "../../services";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  crowdPulseInputSchema,
  crowdPulseOutputSchema,
  reactInputSchema,
  seedDemoCrowdOutputSchema,
} from "./model";

const TAGS = ["Crowd"];
const getPulsePath = generatePath("/matches/{matchId}/crowd");
const getSeedPath = generatePath("/matches/{matchId}/crowd/seed");

export const crowdRouter = router({
  pulse: publicProcedure
    .meta({ openapi: { method: "GET", path: getPulsePath(""), tags: TAGS } })
    .input(crowdPulseInputSchema)
    .output(crowdPulseOutputSchema)
    .query(async ({ input, ctx }) => {
      try {
        return await crowdService.getPulse(decodeMatchId(ctx.req.baseUrl, input.matchId));
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  seedDemo: adminProcedure
    .meta({ openapi: { method: "POST", path: getSeedPath(""), tags: TAGS } })
    .input(crowdPulseInputSchema)
    .output(seedDemoCrowdOutputSchema)
    .mutation(async ({ input, ctx }) => {
      const matchId = decodeMatchId(ctx.req.baseUrl, input.matchId);
      if (matchId !== matchModel.DEMO_MATCH_ID) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only the demo match has sample crowd data",
        });
      }
      try {
        return await crowdService.seedDemoSample(matchId);
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  react: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPulsePath(""), tags: TAGS } })
    .input(reactInputSchema)
    .output(crowdPulseOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await crowdService.react(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          ctx.user.id,
          input.reaction,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
