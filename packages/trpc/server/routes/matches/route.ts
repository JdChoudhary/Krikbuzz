import { matchModel } from "@repo/services";
import { TRPCError } from "@trpc/server";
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

// The OpenAPI adapter supplies URL-encoded path segments. Native tRPC inputs
// are already decoded and may contain a literal percent sign.
function matchIdForRead(baseUrl: string, id: string) {
  if (baseUrl.toLowerCase() !== "/api") return id;
  try {
    return decodeURIComponent(id);
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid match ID encoding" });
  }
}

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
        return await matchService.getScoreboard(matchIdForRead(ctx.req.baseUrl, input.matchId));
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
        return await ballService.replayPage(matchIdForRead(ctx.req.baseUrl, input.matchId), input);
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  simulate: adminProcedure
    .meta({ openapi: { method: "POST", path: getPath("/{matchId}/simulate"), tags: TAGS } })
    .input(matchIdInputSchema)
    .output(simulateOutputSchema)
    .mutation(async ({ input }) => {
      if (input.matchId !== matchModel.DEMO_MATCH_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only the demo match can be simulated" });
      }
      try {
        const result = await demoService.simulateMatchBall(matchModel.DEMO_MATCH_ID);
        return { ok: true as const, ...result };
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
