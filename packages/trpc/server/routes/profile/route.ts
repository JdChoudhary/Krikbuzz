import { profileService } from "../../services";
import { protectedProcedure, router } from "../../trpc";
import { toTRPCError } from "../../utils/errors";
import { profileOutputSchema, updatePreferencesInputSchema } from "./model";

export const profileRouter = router({
  get: protectedProcedure.output(profileOutputSchema).query(async ({ ctx }) => {
    try {
      return await profileService.getProfile(ctx.user.id);
    } catch (error) {
      return toTRPCError(error);
    }
  }),

  updatePreferences: protectedProcedure
    .input(updatePreferencesInputSchema)
    .output(profileOutputSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        return await profileService.updatePreferences(ctx.user.id, input);
      } catch (error) {
        return toTRPCError(error);
      }
    }),
});
