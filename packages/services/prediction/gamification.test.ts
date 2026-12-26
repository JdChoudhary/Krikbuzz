import assert from "node:assert/strict";
import test from "node:test";

import { deathOversStart, powerplayOvers, summarizePerformance } from "./gamification";

const achievement = (
  result: ReturnType<typeof summarizePerformance>,
  id: string,
) => result.achievements.find((item) => item.id === id)!;

test("phase boundaries fit a 20-over innings", () => {
  assert.equal(powerplayOvers(20), 6);
  assert.equal(deathOversStart(20), 16);
  assert.equal(powerplayOvers(10), 3);
  assert.equal(deathOversStart(10), 8);
});

test("tracks streak, accuracy and achievements", () => {
  const result = summarizePerformance({
    picks: [
      { innings: 1, overNumber: 0, points: 10 },
      { innings: 1, overNumber: 1, points: 10 },
      { innings: 1, overNumber: 2, points: 10 },
      { innings: 1, overNumber: 3, points: 0 },
      { innings: 1, overNumber: 4, points: 10 },
    ],
    oversPerInnings: 20,
    rank: 2,
    matchCompleted: false,
  });

  assert.equal(result.totalPoints, 40);
  assert.equal(result.correctPredictions, 4);
  assert.equal(result.predictionsCount, 5);
  assert.equal(result.accuracy, 80);
  assert.equal(result.currentStreak, 1);
  assert.equal(result.bestStreak, 3);
  assert.equal(achievement(result, "hat_trick").earned, true);
  assert.equal(achievement(result, "powerplay_pro").earned, true);
  assert.equal(achievement(result, "sharp_eye").earned, false);
  assert.equal(achievement(result, "sharp_eye").progress, 4);
  assert.equal(achievement(result, "match_champion").earned, false);
});

test("unlocks death-over and champion badges at the right time", () => {
  const picks = [16, 17, 18].map((overNumber) => ({ innings: 1, overNumber, points: 10 }));
  const live = summarizePerformance({
    picks,
    oversPerInnings: 20,
    rank: 1,
    matchCompleted: false,
  });
  assert.equal(achievement(live, "death_over_expert").earned, true);
  assert.equal(achievement(live, "match_champion").earned, false);

  const completed = summarizePerformance({
    picks,
    oversPerInnings: 20,
    rank: 1,
    matchCompleted: true,
  });
  assert.equal(achievement(completed, "match_champion").earned, true);
});

test("empty performance is safe", () => {
  const result = summarizePerformance({
    picks: [],
    oversPerInnings: 20,
    rank: null,
    matchCompleted: false,
  });
  assert.equal(result.rank, null);
  assert.equal(result.totalPoints, 0);
  assert.equal(result.accuracy, 0);
  assert.equal(result.currentStreak, 0);
  assert.equal(result.bestStreak, 0);
  assert.equal(result.achievements.every((item) => !item.earned), true);
});
