import type { Scoreboard } from "./types";

// Demo model, using the weighted deliveries in services/demo/model.ts.
// Index r contains the chance of scoring exactly r more runs. Rolling
// layers keep memory bounded even for 50 overs. Cache only full innings.
let fullInnings: { balls: number; scores: Float64Array } | undefined;

function scoresLeft(balls: number, wickets: number): Float64Array {
  if (!balls || !wickets) return Float64Array.of(1);
  if (wickets === 10 && fullInnings?.balls === balls) return fullInnings.scores;
  // At most six per legal ball. Leave room for repeated wides/no-balls.
  const size = 6 * balls + 97;
  const layer = Array.from({ length: wickets + 1 }, () => {
    const row = new Float64Array(size);
    row[0] = 1;
    return row;
  });
  for (let b = 1; b <= balls; b++) {
    // Descend so the wicket branch still reads the preceding ball's layer.
    for (let w = wickets; w > 0; w--) {
      const prev = layer[w]!;
      const lost = layer[w - 1]!;
      const next = new Float64Array(size);
      for (let r = 0; r <= 6 * b + 96; r++) {
        // The six extras outcomes score one and leave the same legal balls.
        next[r] =
          (28 * prev[r]! +
            4 * lost[r]! +
            (r >= 1 ? 32 * prev[r - 1]! + 6 * next[r - 1]! : 0) +
            (r >= 2 ? 10 * prev[r - 2]! : 0) +
            (r >= 3 ? 3 * prev[r - 3]! : 0) +
            (r >= 4 ? 9 * prev[r - 4]! : 0) +
            (r >= 6 ? 5 * prev[r - 6]! : 0)) /
          97;
      }
      layer[w] = next;
    }
  }
  const scores = layer[wickets]!;
  if (wickets === 10) fullInnings = { balls, scores };
  return scores;
}

// Split tied outcomes evenly for the two-team display.
function chaseChance(scores: Float64Array, needed: number) {
  if (needed <= 0) return 1;
  let chance = (scores[needed - 1] ?? 0) / 2;
  for (let i = needed; i < scores.length; i++) chance += scores[i]!;
  return chance;
}

export function calculateWinProbability(scoreboard: Scoreboard) {
  const current = scoreboard.current;
  if (!current || scoreboard.status === "upcoming") return null;
  const { battingTeam, bowlingTeam, totalRuns, totalWickets, legalBalls, targetRuns } = current;
  const limit = scoreboard.oversPerInnings * 6;
  const balls = Math.max(0, limit - legalBalls);
  const wickets = Math.max(0, 10 - totalWickets);
  const finished = scoreboard.status === "completed" || !balls || !wickets;
  let battingPercent: number;
  if (targetRuns !== null && (finished || totalRuns >= targetRuns)) {
    battingPercent = totalRuns >= targetRuns ? 100 : totalRuns === targetRuns - 1 ? 50 : 0;
  } else {
    const remaining = scoresLeft(balls, wickets);
    let chance = 0;
    if (targetRuns !== null) {
      chance = chaseChance(remaining, targetRuns - totalRuns);
    } else {
      const opponent = scoresLeft(limit, 10);
      let below = 0;
      for (let r = 0; r < totalRuns && r < opponent.length; r++) below += opponent[r]!;
      for (let extra = 0; extra < remaining.length; extra++) {
        const tied = opponent[totalRuns + extra] ?? 0;
        chance += remaining[extra]! * (below + tied / 2);
        below += tied;
      }
    }
    battingPercent = Math.max(1, Math.min(99, Math.round(chance * 100)));
  }
  return { battingTeam, bowlingTeam, battingPercent, bowlingPercent: 100 - battingPercent };
}
