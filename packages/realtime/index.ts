import { z } from "zod";

export const channel = (matchId: string) => "match:" + encodeURIComponent(matchId);
const match = z.object({ matchId: z.string().min(1) });
const delivery = match.extend({
  id: z.string(),
  seq: z.number().int().positive(),
  cycleStart: z.number().int().nonnegative(),
  inningsId: z.string(),
  inningsNumber: z.number().int(),
  overNumber: z.number().int(),
  createdAt: z.string().datetime(),
  ballInOver: z.number().int(),
  batterRuns: z.number().int(),
  extraRuns: z.number().int(),
  deliveryType: z.enum(["legal", "wide", "no_ball", "bye", "leg_bye"]),
  striker: z.string().nullable(),
  nonStriker: z.string().nullable(),
  bowler: z.string().nullable(),
  wicketType: z.string().nullable(),
  dismissedPlayer: z.string().nullable(),
  runs: z.number().int(),
  isLegal: z.boolean(),
  isWicket: z.boolean(),
});
const ballSchema = delivery.extend({ type: z.literal("ball") });
type BallEvent = z.infer<typeof ballSchema>;
export const chatSignal = match.extend({
  type: z.literal("chat.message"),
  messageId: z.string().uuid(),
});
export const inningsSummarySchema = z.object({
  id: z.string(),
  inningsNumber: z.number().int(),
  battingTeam: z.string(),
  battingCode: z.string().optional(),
  bowlingTeam: z.string(),
  totalRuns: z.number().int(),
  totalWickets: z.number().int(),
  legalBalls: z.number().int(),
  overs: z.string(),
  runRate: z.number(),
  extras: z.number().int(),
  targetRuns: z.number().int().nullable(),
  status: z.enum(["in_progress", "completed"]),
});
export type InningsSummary = z.infer<typeof inningsSummarySchema>;

const brand = z.object({ code: z.string().nullable(), logo: z.string().nullable() });
export const providerInfoSchema = z.object({
  home: brand,
  away: brand,
  result: z.string().nullable(),
  winner: z.string().nullable(),
  extrasAvailable: z.array(z.number().int()),
});
export const scoreboardSchema = z.object({
  revision: z.number().int().optional(),
  providerInfo: providerInfoSchema.optional(),
  matchId: z.string(),
  title: z.string(),
  status: z.enum(["upcoming", "live", "completed"]),
  currentInnings: z.number().int(),
  totalInnings: z.number().int(),
  oversPerInnings: z.number().int(),
  cycleStart: z.number().int(),
  currentSeq: z.number().int(),
  innings: z.array(inningsSummarySchema),
  current: inningsSummarySchema.nullable(),
});
export const scoreSignal = match.extend({
  type: z.literal("score"),
  revision: z.number().int(),
  scoreboard: scoreboardSchema,
});
export const eventSchema = z.discriminatedUnion("type", [ballSchema, chatSignal, scoreSignal]);
export type MatchEvent = z.infer<typeof eventSchema>;

export function ballEvent(
  ball: Omit<BallEvent, "type" | "createdAt"> & { createdAt: Date },
): BallEvent {
  return ballSchema.parse({ ...ball, type: "ball", createdAt: ball.createdAt.toISOString() });
}
