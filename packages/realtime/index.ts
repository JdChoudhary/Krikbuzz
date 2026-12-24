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
export const eventSchema = delivery.extend({ type: z.literal("ball") });
export type MatchEvent = z.infer<typeof eventSchema>;

export function ballEvent(
  ball: Omit<MatchEvent, "type" | "createdAt"> & { createdAt: Date },
): MatchEvent {
  return eventSchema.parse({ ...ball, type: "ball", createdAt: ball.createdAt.toISOString() });
}
