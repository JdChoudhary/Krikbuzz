import { decodeMatchId } from "../../utils/match-id";

import { voteService } from "../../services";
import { optionalAuthProcedure, protectedProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  castVoteInputSchema,
  voteMatchInputSchema,
  winVoteTallyOutputSchema,
} from "./model";

const TAGS = ["Votes"];
const getVotePath = generatePath("/matches/{matchId}/win-vote");

export const votesRouter = router({
  get: optionalAuthProcedure
    .meta({ openapi: { method: "GET", path: getVotePath(""), tags: TAGS } })
    .input(voteMatchInputSchema)
    .output(winVoteTallyOutputSchema)
    .query(async ({ ctx, input }) => {
      try {
        return await voteService.getVote(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          ctx.user?.id,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  cast: protectedProcedure
    .meta({ openapi: { method: "POST", path: getVotePath(""), tags: TAGS } })
    .input(castVoteInputSchema)
    .output(winVoteTallyOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await voteService.castVote(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          ctx.user.id,
          input.side,
          input.cycle,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
