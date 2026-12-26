export const PREDICTION_BUCKETS = ["0-5", "6-10", "11+"] as const;
export type PredictionBucket = (typeof PREDICTION_BUCKETS)[number];

export const EXACT_BUCKET_POINTS = 10;
export const ADJACENT_BUCKET_POINTS = 3;

export function isPredictionBucket(value: string): value is PredictionBucket {
  return (PREDICTION_BUCKETS as readonly string[]).includes(value);
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

/** Exact bucket gives 10 points, the next bucket gives 3 points, else 0. */
export function pointsForPrediction(predicted: PredictionBucket, actual: PredictionBucket): number {
  const predictedIndex = PREDICTION_BUCKETS.indexOf(predicted);
  const actualIndex = PREDICTION_BUCKETS.indexOf(actual);
  const diff = Math.abs(predictedIndex - actualIndex);
  if (diff === 0) return EXACT_BUCKET_POINTS;
  if (diff === 1) return ADJACENT_BUCKET_POINTS;
  return 0;
}

export interface SubmitPredictionInput {
  matchId: string;
  userId: string;
  cycleStart?: number;
  inningsId?: string;
  /** 1-based innings number. */
  innings: number;
  /** 0-based over number being predicted. */
  over: number;
  bucket: PredictionBucket;
}

export const HIDDEN_LEADERBOARD_NAME = "Hidden fan";

/** Fans who hide their name keep their points and rank, but not their name. */
export function leaderboardName(name: string, hidden: boolean): string {
  return hidden ? HIDDEN_LEADERBOARD_NAME : name;
}

export interface LeaderboardEntry {
  rank: number;
  entryId: string;
  name: string;
  totalPoints: number;
  predictionsCount: number;
  correctPredictions: number;
}
