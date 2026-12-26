import { ACHIEVEMENT_IDS, PREDICTION_BUCKETS } from "@repo/services";
import { z } from "../../schema";

export const predictionBucketSchema = z.enum(PREDICTION_BUCKETS);

export const submitPredictionInputSchema = z.object({
  matchId: z.string().min(1),
  inningsId: z.string().uuid().optional(),
  cycleStart: z.number().int().nonnegative().optional(),
  innings: z.number().int().min(1),
  over: z.number().int().min(0),
  bucket: predictionBucketSchema,
});

export const predictionOutputSchema = z.object({
  id: z.string(),
  matchId: z.string(),
  userId: z.string(),
  innings: z.number().int(),
  overNumber: z.number().int(),
  bucket: predictionBucketSchema,
  points: z.number().int(),
  scored: z.boolean(),
  createdAt: z.date(),
  scoredAt: z.date().nullable(),
});

export const leaderboardInputSchema = z.object({
  matchId: z.string().min(1),
  limit: z.number().int().min(1).max(200).optional(),
});

export const leaderboardEntryOutputSchema = z.object({
  rank: z.number().int(),
  entryId: z.string(),
  name: z.string(),
  totalPoints: z.number().int(),
  predictionsCount: z.number().int(),
  correctPredictions: z.number().int(),
});

export const achievementOutputSchema = z.object({
  id: z.enum(ACHIEVEMENT_IDS),
  title: z.string(),
  description: z.string(),
  earned: z.boolean(),
  progress: z.number().int(),
  target: z.number().int(),
});

export const performanceOutputSchema = z.object({
  hasPredicted: z.boolean(),
  rank: z.number().int().nullable(),
  totalPoints: z.number().int(),
  predictionsCount: z.number().int(),
  correctPredictions: z.number().int(),
  accuracy: z.number().int(),
  currentStreak: z.number().int(),
  bestStreak: z.number().int(),
  achievements: z.array(achievementOutputSchema),
});
