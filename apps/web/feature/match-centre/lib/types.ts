import type { RouterOutputs } from "@repo/trpc/client";

export type MatchSummary = RouterOutputs["matches"]["list"][number];
export type Scoreboard = RouterOutputs["matches"]["getScoreboard"];
export type BallItem = RouterOutputs["matches"]["getBalls"]["balls"][number] & {commentary?:string};
export type LeaderboardRow = RouterOutputs["predictions"]["leaderboard"][number];
export type FanPerformance = RouterOutputs["predictions"]["performance"];
export type CrowdPulse = RouterOutputs["crowd"]["pulse"];
export type CrowdMood = CrowdPulse["moods"][number]["mood"];
export type ChatMessage = RouterOutputs["chat"]["list"][number];
export type InningsSummaryCard = RouterOutputs["ai"]["summaries"][number];

export type PredictionBucket = "0-5" | "6-10" | "11+";

export const PREDICTION_BUCKETS: { value: PredictionBucket; label: string }[] = [
  { value: "0-5", label: "0–5 runs" },
  { value: "6-10", label: "6–10 runs" },
  { value: "11+", label: "11+ runs" },
];
