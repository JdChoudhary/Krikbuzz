import { managePush, pushInput } from "@repo/services";
import { router, protectedProcedure, publicProcedure } from "../../trpc";
import { toTRPCError } from "../../utils/errors";

export const pushRouter = router({
  publicKey: publicProcedure.query(() => process.env.VAPID_PUBLIC_KEY?.trim() || null),
  // POST only. Subscription endpoints and keys must stay out of query strings.
  device: protectedProcedure.input(pushInput).mutation(async ({ ctx, input }) => {
    try {
      return await managePush(ctx.user.id, input);
    } catch (error) {
      return toTRPCError(error);
    }
  }),
});
