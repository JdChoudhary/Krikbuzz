import { Crown, Trophy } from "lucide-react";

import { formatDisplayName } from "@/lib/format-name";
import type { LeaderboardRow } from "../lib/types";

function rankTone(rank: number): string {
  if (rank === 1) return "bg-amber-500 text-white";
  if (rank === 2) return "bg-zinc-300 text-zinc-900 dark:bg-zinc-600 dark:text-zinc-50";
  if (rank === 3) return "bg-orange-500/80 text-white";
  return "bg-muted text-muted-foreground";
}

export function LeaderboardPanel({
  rows,
  isLoading,
  error = null,
}: {
  rows: LeaderboardRow[];
  isLoading: boolean;
  error?: string | null;
}) {
  return (
    <section
      aria-labelledby="leaderboard-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      id="leaderboard"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
          id="leaderboard-heading"
        >
          <Trophy aria-hidden="true" className="size-4 text-amber-500" />
          Leaderboard
        </h2>
        {!isLoading && rows.length > 0 && (
          <span className="text-[11px] text-muted-foreground">Points</span>
        )}
      </div>

      {isLoading ? (
        <div
          aria-label="Loading leaderboard"
          className="mt-3 flex flex-col gap-2"
          role="status"
        >
          {[0, 1, 2].map((row) => (
            <div className="h-11 animate-pulse rounded-xl bg-muted" key={row} />
          ))}
        </div>
      ) : error ? (
        <p
          className="mt-3 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-xs text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed px-3.5 py-5 text-center text-xs text-muted-foreground">
          No predictions scored yet. Make a call on the next over.
        </p>
      ) : (
        <ol aria-label="Fan leaderboard by points" className="mt-3 divide-y divide-border/70">
          {rows.map((row) => (
            <li
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 first:pt-1 last:pb-0"
              key={row.entryId}
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums ${rankTone(row.rank)}`}
                title={`Rank ${row.rank}`}
              >
                {row.rank === 1 ? <Crown aria-hidden="true" className="size-3.5" /> : row.rank}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-foreground">
                  {formatDisplayName(row.name)}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground tabular-nums">
                  {row.correctPredictions} exact · {row.predictionsCount} predicted
                </p>
              </div>
              <p className="shrink-0 text-right text-base font-bold leading-none text-foreground tabular-nums">
                {row.totalPoints}
                <span className="ml-1 text-[10px] font-medium text-muted-foreground">pts</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
