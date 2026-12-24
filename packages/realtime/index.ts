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
export const eventSchema = z.discriminatedUnion("type", [ballSchema, chatSignal]);
export type MatchEvent = z.infer<typeof eventSchema>;

export function ballEvent(
  ball: Omit<BallEvent, "type" | "createdAt"> & { createdAt: Date },
): BallEvent {
  return ballSchema.parse({ ...ball, type: "ball", createdAt: ball.createdAt.toISOString() });
}
