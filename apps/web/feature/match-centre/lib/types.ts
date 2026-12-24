import type { RouterOutputs } from "@repo/trpc/client";

export type LeaderboardRow = RouterOutputs["predictions"]["leaderboard"][number];

export type PredictionBucket = "0-5" | "6-10" | "11+";

export const PREDICTION_BUCKETS: { value: PredictionBucket; label: string }[] = [
  { value: "0-5", label: "0–5 runs" },
  { value: "6-10", label: "6–10 runs" },
  { value: "11+", label: "11+ runs" },
];

export type ChatMessage = RouterOutputs["chat"]["list"][number];
