import { decodeMatchId } from "../../utils/match-id";
import { aiService } from "../../services";
import { publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  commentaryInput,
  commentaryOutput,
  askMatchInputSchema,
  askMatchOutputSchema,
  summariesInput,
  summariesOutput,
} from "./model";

const TAGS = ["AI"];
const getPath = generatePath("/matches/{matchId}/ask");

export const aiRouter = router({
  commentary: publicProcedure
    .meta({ openapi: { method: "GET", path: "/matches/{matchId}/commentary", tags: TAGS } })
    .input(commentaryInput)
    .output(commentaryOutput)
    .query(async ({ ctx, input }) => {
      try {
        return await aiService.commentary(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          input.since,
          input.limit,
          input.lang,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),
  summaries: publicProcedure
    .meta({ openapi: { method: "GET", path: "/matches/{matchId}/summaries", tags: TAGS } })
    .input(summariesInput)
    .output(summariesOutput)
    .query(async ({ ctx, input }) => {
      try {
        return await aiService.summaries(decodeMatchId(ctx.req.baseUrl, input.matchId));
      } catch (error) {
        return toTRPCError(error);
      }
    }),
  ask: publicProcedure
    .meta({ openapi: { method: "POST", path: getPath(""), tags: TAGS } })
    .input(askMatchInputSchema)
    .output(askMatchOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const result = await aiService.askMatch({
          matchId: decodeMatchId(ctx.req.baseUrl, input.matchId),
          question: input.question,
        });
        return { answer: result.answer };
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
