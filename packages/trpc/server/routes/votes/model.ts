import { WIN_VOTE_SIDES } from "@repo/services";
import { z } from "../../schema";

export const winVoteSideSchema = z.enum(WIN_VOTE_SIDES);

export const voteMatchInputSchema = z.object({
  matchId: z.string().min(1),
});

export const castVoteInputSchema = z.object({
  matchId: z.string().min(1),
  cycle: z.number().int().nonnegative(),
  side: winVoteSideSchema,
});

export const winVoteTallyOutputSchema = z.object({
  matchId: z.string(),
  homeTeam: z.string(),
  awayTeam: z.string(),
  totalVotes: z.number().int(),
  homeVotes: z.number().int(),
  awayVotes: z.number().int(),
  homePercent: z.number().int(),
  awayPercent: z.number().int(),
  choice: winVoteSideSchema.nullable(),
});
