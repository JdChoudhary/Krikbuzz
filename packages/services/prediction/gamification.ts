export const ACHIEVEMENT_IDS = [
  "sharp_eye",
  "hat_trick",
  "powerplay_pro",
  "death_over_expert",
  "match_champion",
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export interface ScoredPick {
  innings: number;
  overNumber: number;
  points: number;
}

export interface Achievement {
  id: AchievementId;
  title: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
}

export interface FanPerformance {
  rank: number | null;
  totalPoints: number;
  predictionsCount: number;
  correctPredictions: number;
  accuracy: number;
  currentStreak: number;
  bestStreak: number;
  achievements: Achievement[];
}

/** First-phase overs start at 0. For a 20-over innings this is overs 0-5. */
export function powerplayOvers(oversPerInnings: number): number {
  return Math.max(1, Math.min(6, Math.ceil(oversPerInnings * 0.3)));
}

/** Death-phase overs are the final 20% of the innings. For 20 overs this is 16-19. */
export function deathOversStart(oversPerInnings: number): number {
  return Math.max(0, oversPerInnings - Math.max(1, Math.ceil(oversPerInnings * 0.2)));
}

export function summarizePerformance({
  picks,
  oversPerInnings,
  rank,
  matchCompleted,
}: {
  picks: ScoredPick[];
  oversPerInnings: number;
  rank: number | null;
  matchCompleted: boolean;
}): FanPerformance {
  const ordered = [...picks].sort(
    (a, b) => a.innings - b.innings || a.overNumber - b.overNumber,
  );
  const totalPoints = ordered.reduce((sum, pick) => sum + pick.points, 0);
  const correctPicks = ordered.filter((pick) => pick.points === 10);
  const predictionsCount = ordered.length;
  const correctPredictions = correctPicks.length;
  const accuracy =
    predictionsCount > 0 ? Math.round((correctPredictions * 100) / predictionsCount) : 0;

  let currentStreak = 0;
  let bestStreak = 0;
  for (const pick of ordered) {
    if (pick.points === 10) {
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }

  const powerplayEnd = powerplayOvers(oversPerInnings);
  const deathStart = deathOversStart(oversPerInnings);
  const powerplayCorrect = correctPicks.filter((pick) => pick.overNumber < powerplayEnd).length;
  const deathCorrect = correctPicks.filter((pick) => pick.overNumber >= deathStart).length;
  const champion = matchCompleted && rank === 1 && predictionsCount > 0;

  const achievements: Achievement[] = [
    {
      id: "sharp_eye",
      title: "Sharp Eye",
      description: "Five correct predictions",
      earned: correctPredictions >= 5,
      progress: Math.min(correctPredictions, 5),
      target: 5,
    },
    {
      id: "hat_trick",
      title: "Hat-trick",
      description: "Three consecutive correct predictions",
      earned: bestStreak >= 3,
      progress: Math.min(bestStreak, 3),
      target: 3,
    },
    {
      id: "powerplay_pro",
      title: "Powerplay Pro",
      description: "Correctly predict three powerplay overs",
      earned: powerplayCorrect >= 3,
      progress: Math.min(powerplayCorrect, 3),
      target: 3,
    },
    {
      id: "death_over_expert",
      title: "Death Over Expert",
      description: "Correctly predict three final-phase overs",
      earned: deathCorrect >= 3,
      progress: Math.min(deathCorrect, 3),
      target: 3,
    },
    {
      id: "match_champion",
      title: "Match Champion",
      description: "Finish first on the match leaderboard",
      earned: champion,
      progress: champion ? 1 : 0,
      target: 1,
    },
  ];

  return {
    rank,
    totalPoints,
    predictionsCount,
    correctPredictions,
    accuracy,
    currentStreak,
    bestStreak,
    achievements,
  };
}
