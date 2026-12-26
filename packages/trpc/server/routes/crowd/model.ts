import { CROWD_MOODS } from "@repo/services";
import { z } from "../../schema";

export const crowdMoodSchema = z.enum(CROWD_MOODS);

export const crowdPulseInputSchema = z.object({
  matchId: z.string().min(1),
});

export const reactInputSchema = z.object({
  matchId: z.string().min(1),
  reaction: crowdMoodSchema,
});

export const crowdMoodShareOutputSchema = z.object({
  mood: crowdMoodSchema,
  count: z.number().int(),
  percent: z.number().int(),
});

export const crowdPulseOutputSchema = z.object({
  matchId: z.string(),
  total: z.number().int(),
  reactionTotal: z.number().int(),
  messageTotal: z.number().int(),
  moods: z.array(crowdMoodShareOutputSchema),
});

export const seedDemoCrowdOutputSchema = z.object({
  matchId: z.string(),
  reactions: z.number().int(),
  messages: z.number().int(),
  blockedMessages: z.number().int(),
  skippedMessages: z.number().int(),
  pulse: crowdPulseOutputSchema,
});
