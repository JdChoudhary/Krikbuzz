import { decodeMatchId } from "../../utils/match-id";

import { z } from "../../schema";
import { chatService } from "../../services";
import { protectedProcedure, publicProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { generatePath } from "../../utils/path-generator";
import {
  chatMessageOutputSchema,
  listChatMessagesInputSchema,
  sendChatMessageInputSchema,
} from "./model";

const TAGS = ["Chat"];
const getPath = generatePath("/matches/{matchId}/chat");

export const chatRouter = router({
  list: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath(""), tags: TAGS } })
    .input(listChatMessagesInputSchema)
    .output(z.array(chatMessageOutputSchema))
    .query(async ({ input, ctx }) => {
      try {
        return await chatService.listRecent(
          decodeMatchId(ctx.req.baseUrl, input.matchId),
          input.limit,
        );
      } catch (error) {
        return toTRPCError(error);
      }
    }),

  send: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath(""), tags: TAGS } })
    .input(sendChatMessageInputSchema)
    .output(chatMessageOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await chatService.postMessage({
          matchId: decodeMatchId(ctx.req.baseUrl, input.matchId),
          userId: ctx.user.id,
          text: input.text,
        });
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
