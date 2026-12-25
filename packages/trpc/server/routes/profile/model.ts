import { z } from "../../schema";

export const profileOutputSchema = z.object({
  hideLeaderboardName: z.boolean(),
  stats: z.object({
    totalPoints: z.number().int(),
    predictionsCount: z.number().int(),
    correctPredictions: z.number().int(),
    matchesPlayed: z.number().int(),
  }),
});

export const updatePreferencesInputSchema = z.object({
  hideLeaderboardName: z.boolean(),
});
