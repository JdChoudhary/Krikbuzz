"use client";

import { Flame, Medal, Target, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";
import { useFanPerformance } from "~/hooks/api/predictions";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background/60 p-3">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

export function FanPerformanceCard({ matchId }: { matchId: string }) {
  const { performance, isLoading, isError, error, refetch } = useFanPerformance(matchId);

  if (isLoading) {
    return (
      <section
        aria-label="Loading your performance"
        className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
        role="status"
      >
        <div className="h-4 w-36 animate-pulse rounded bg-muted" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((item) => (
            <div className="h-16 animate-pulse rounded-xl bg-muted" key={item} />
          ))}
        </div>
        <div className="mt-3 h-14 animate-pulse rounded-xl bg-muted" />
      </section>
    );
  }

  if (isError || !performance) {
    return (
      <section className="rounded-2xl border bg-card p-4 text-xs shadow-sm sm:p-5" role="alert">
        <p className="text-destructive">
          {error?.message ?? "Could not load your performance."}{" "}
          <button className="font-semibold underline" onClick={() => void refetch()} type="button">
            Try again
          </button>
        </p>
      </section>
    );
  }

  const { rank, totalPoints, accuracy, currentStreak, bestStreak, achievements } = performance;
  return (
    <section
      aria-labelledby="performance-heading"
      className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight" id="performance-heading">
          Your performance
        </h2>
        <Trophy aria-hidden="true" className="size-4 text-amber-500" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Metric label="Rank" value={rank === null ? "—" : `#${rank}`} />
        <Metric label="Points" value={String(totalPoints)} />
        <Metric label="Accuracy" value={`${accuracy}%`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2 rounded-xl border bg-background/60 px-3 py-2.5">
          <Flame aria-hidden="true" className="size-4 shrink-0 text-orange-500" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Current streak</p>
            <p className="text-sm font-semibold tabular-nums">
              {currentStreak} over{currentStreak === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border bg-background/60 px-3 py-2.5">
          <Target aria-hidden="true" className="size-4 shrink-0 text-sky-500" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Personal best</p>
            <p className="text-sm font-semibold tabular-nums">
              {bestStreak} over{bestStreak === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 border-t pt-3">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Medal aria-hidden="true" className="size-3.5" />
          Achievements
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {achievements.map((achievement) => (
            <li key={achievement.id}>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold",
                  achievement.earned
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "border-dashed text-muted-foreground",
                )}
                title={achievement.description}
              >
                {achievement.title}
                {!achievement.earned && (
                  <span className="font-normal tabular-nums">
                    {achievement.progress}/{achievement.target}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
