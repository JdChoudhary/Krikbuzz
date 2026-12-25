import { MAX_REPLAY_BALLS, matchModel } from "@repo/services";
import { z } from "../../schema";

export const deliveryTypeSchema = z.enum(["legal", "wide", "no_ball", "bye", "leg_bye"]);

export const matchOutputSchema = z.object({
  id: z.string(),
  seriesId: z.string().nullable().optional(),
  title: z.string(),
  venue: z.string().nullable(),
  providerInfo: matchModel.providerInfoSchema.nullish(),
  homeTeam: z.string(),
  awayTeam: z.string(),
  status: matchModel.matchStatusSchema,
  currentInnings: z.number().int(),
  totalInnings: z.number().int(),
  oversPerInnings: z.number().int(),
  cycleStart: z.number().int(),
  currentSeq: z.number().int(),
  startedAt: z.date().nullable(),
  completedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const listMatchesInputSchema = z.object({});

export const matchIdInputSchema = z.object({
  matchId: z.string().min(1),
});

export const syncSportMonksInputSchema = z
  .object({
    fixtureId: z.number().int().positive().optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .optional();

export const syncSportMonksOutputSchema = z.object({
  fixturesFound: z.number().int(),
  imported: z.number().int(),
  skipped: z.number().int(),
  matches: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: matchModel.matchStatusSchema,
    }),
  ),
});

export const simulateInputSchema = z.object({
  matchId: z.string().min(1),
  runs: z.number().int().min(0).max(36).optional(),
  isWicket: z.boolean().optional(),
  wicketType: z.string().trim().min(1).max(40).optional(),
  deliveryType: deliveryTypeSchema.optional(),
  extraRuns: z.number().int().min(0).max(36).optional(),
});

export const scoreboardOutputSchema = matchModel.scoreboardSchema;

export const listBallsInputSchema = z.object({
  matchId: z.string().min(1),
  since: z.number().int().min(0).max(2147483647).optional(),
  sinceId: z.string().uuid().optional(),
  limit: z.number().int().min(1).max(MAX_REPLAY_BALLS).optional(),
});

export const ballOutputSchema = z.object({
  id: z.string(),
  matchId: z.string(),
  inningsId: z.string(),
  cycleStart: z.number().int(),
  seq: z.number().int(),
  inningsNumber: z.number().int(),
  overNumber: z.number().int(),
  ballInOver: z.number().int(),
  deliveryType: deliveryTypeSchema,
  isLegal: z.boolean(),
  runs: z.number().int(),
  batterRuns: z.number().int(),
  extraRuns: z.number().int(),
  isWicket: z.boolean(),
  wicketType: z.string().nullable(),
  dismissedPlayer: z.string().nullable(),
  striker: z.string().nullable(),
  nonStriker: z.string().nullable(),
  bowler: z.string().nullable(),
  createdAt: z.date(),
});

export const ballsOutputSchema = z.object({
  balls: z.array(ballOutputSchema).max(MAX_REPLAY_BALLS),
  nextSince: z.number().int().positive().optional(),
  resetRequired: z.boolean().optional(),
});

export const simulateOutputSchema = z.object({
  ok: z.literal(true),
  matchId: z.string(),
  ballId: z.string(),
  seq: z.number().int(),
  inningsNumber: z.number().int(),
  overNumber: z.number().int(),
  ballInOver: z.number().int(),
  deliveryType: deliveryTypeSchema,
  runs: z.number().int(),
  extraRuns: z.number().int(),
  isWicket: z.boolean(),
  wicketType: z.string().nullable(),
  dismissedPlayer: z.string().nullable(),
  striker: z.string().nullable(),
  bowler: z.string().nullable(),
  totalRuns: z.number().int(),
  totalWickets: z.number().int(),
  legalBalls: z.number().int(),
  inningsCompleted: z.boolean(),
  matchCompleted: z.boolean(),
});
