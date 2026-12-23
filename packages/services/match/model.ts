import { z } from "zod";

export const MATCH_STATUSES = ["upcoming", "live", "completed"] as const;
export const INNINGS_STATUSES = ["in_progress", "completed"] as const;

export const DEMO_MATCH_ID = "demo";
export const DEFAULT_OVERS_PER_INNINGS = 20;
export const DEFAULT_TOTAL_INNINGS = 2;
export const BALLS_PER_OVER = 6;

export const matchStatusSchema = z.enum(MATCH_STATUSES);
export type MatchStatus = z.infer<typeof matchStatusSchema>;

/** Statuses a match can be moved *into* after creation. */
export type LifecycleStatus = Exclude<MatchStatus, "upcoming">;

/**
 * Input contract for creating a match. Validation lives here (not inline in the
 * service) so the same schema can be reused as a tRPC/OpenAPI input.
 * Callers pass the *input* type (optional fields); the service works with the
 * parsed *output* type (defaults applied, strings trimmed).
 */
export const createMatchInputSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9][a-z0-9_-]*$/i, "letters, digits, '-' and '_' only"),
    title: z.string().trim().min(1).max(120),
    venue: z.string().trim().max(120).optional(),
    homeTeam: z.string().trim().min(1).max(60),
    awayTeam: z.string().trim().min(1).max(60),
    oversPerInnings: z.number().int().min(1).max(50).default(DEFAULT_OVERS_PER_INNINGS),
    totalInnings: z.number().int().min(1).max(2).default(DEFAULT_TOTAL_INNINGS),
    status: matchStatusSchema.default("upcoming"),
  })
  .refine((m) => m.homeTeam.toLowerCase() !== m.awayTeam.toLowerCase(), {
    message: "homeTeam and awayTeam must differ",
    path: ["awayTeam"],
  });

export type CreateMatchInput = z.input<typeof createMatchInputSchema>;
export type NewMatch = z.output<typeof createMatchInputSchema>;

/**
 * Output schemas double as the `.output()` for trpc-to-openapi procedures, and the
 * TypeScript types below are inferred from them, so the contract and the types
 * cannot drift apart.
 */
export const inningsSummarySchema = z.object({
  id: z.string(),
  inningsNumber: z.number().int(),
  battingTeam: z.string(),
  bowlingTeam: z.string(),
  totalRuns: z.number().int(),
  totalWickets: z.number().int(),
  legalBalls: z.number().int(),
  overs: z.string(),
  runRate: z.number(),
  extras: z.number().int(),
  targetRuns: z.number().int().nullable(),
  status: z.enum(INNINGS_STATUSES),
});
export type InningsSummary = z.infer<typeof inningsSummarySchema>;

export const scoreboardSchema = z.object({
  matchId: z.string(),
  title: z.string(),
  status: matchStatusSchema,
  currentInnings: z.number().int(),
  totalInnings: z.number().int(),
  oversPerInnings: z.number().int(),
  cycleStart: z.number().int(),
  currentSeq: z.number().int(),
  innings: z.array(inningsSummarySchema),
  current: inningsSummarySchema.nullable(),
});
export type Scoreboard = z.infer<typeof scoreboardSchema>;

/** 22 legal balls -> "3.4". Only legal deliveries count towards overs. */
export function formatOvers(legalBalls: number): string {
  const balls = Math.max(0, Math.trunc(legalBalls));
  return `${Math.floor(balls / BALLS_PER_OVER)}.${balls % BALLS_PER_OVER}`;
}

/**
 * Runs per over, rounded half-up to 2 decimals. Rounds on a scaled number instead of
 * `toFixed`, which mis-rounds binary-fraction edge cases such as 1.005.
 */
export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Math.round((runs * BALLS_PER_OVER * 100) / legalBalls) / 100;
}
