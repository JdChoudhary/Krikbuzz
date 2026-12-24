import { Radio, TrendingUp, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";

import { ballLabel } from "../lib/format";
import { getMatchResult, teamCode, type ScorecardData } from "../lib/scorecard";
import type { BallItem, Scoreboard } from "../lib/types";
import { BattersBowling } from "./live-players";
import { OverCarousel } from "./over-strip";

function lastBallTone(lastBall: BallItem | null): string {
  if (!lastBall) return "text-muted-foreground";
  if (lastBall.isWicket) return "text-red-600 dark:text-red-400";
  if (lastBall.deliveryType === "wide" || lastBall.deliveryType === "no_ball") {
    return "text-amber-600 dark:text-amber-400";
  }
  if (lastBall.runs === 6) return "text-emerald-600 dark:text-emerald-400";
  if (lastBall.runs === 4) return "text-sky-600 dark:text-sky-400";
  return "text-foreground";
}

function lastBallCaption(lastBall: BallItem | null): string {
  if (!lastBall) return "Awaiting first ball";
  if (lastBall.isWicket) return lastBall.wicketType ? `${lastBall.wicketType}` : "Wicket";
  if (lastBall.deliveryType === "wide") return "Wide · extra ball";
  if (lastBall.deliveryType === "no_ball") return "No-ball · extra ball";
  if (lastBall.deliveryType === "bye") return "Bye";
  if (lastBall.deliveryType === "leg_bye") return "Leg bye";
  if (lastBall.runs === 6) return "Six";
  if (lastBall.runs === 4) return "Four";
  if (lastBall.runs === 0) return "Dot ball";
  return `${lastBall.runs} run${lastBall.runs === 1 ? "" : "s"}`;
}

function chaseSummary(scoreboard: Scoreboard, data: ScorecardData): string | null {
  const current = scoreboard.current;
  if (!current) return null;
  const { target, runsRequired, ballsRemaining } = data.matchInfo;

  if (target === null || runsRequired === null) {
    return `${current.battingTeam} batting first · ${scoreboard.oversPerInnings} overs`;
  }

  if (scoreboard.status === "completed") {
    if (runsRequired <= 0) {
      const wicketsLeft = Math.max(0, 10 - current.totalWickets);
      return `${current.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
    }
    if (runsRequired === 1) return "Match tied";
    const margin = runsRequired - 1;
    return `${current.bowlingTeam} won by ${margin} run${margin === 1 ? "" : "s"}`;
  }

  if (runsRequired <= 0) return `${current.battingTeam} have chased it down`;
  const balls = ballsRemaining ?? 0;
  return `${current.battingTeam} need ${runsRequired} run${runsRequired === 1 ? "" : "s"} in ${balls} ball${balls === 1 ? "" : "s"}`;
}

export function MatchHero({ scoreboard, data }: { scoreboard: Scoreboard; data: ScorecardData }) {
  const current = scoreboard.current;
  const previous = scoreboard.innings.find(
    (inning) => inning.inningsNumber !== scoreboard.currentInnings,
  );
  const live = scoreboard.status === "live";
  const completed = scoreboard.status === "completed";
  const matchResult = getMatchResult(scoreboard);
  const completedInnings = [...scoreboard.innings].sort(
    (a, b) => b.inningsNumber - a.inningsNumber,
  );
  const statusLabel =
    scoreboard.status === "live"
      ? "Live"
      : scoreboard.status === "completed"
        ? "Completed"
        : "Upcoming";
  const banner = chaseSummary(scoreboard, data);
  const win = data.winProbability;
  const striker =
    data.batting.find((batter) => batter.onStrike) ??
    data.batting.find((batter) => batter.status === "batting");
  const nonStriker = data.batting.find(
    (batter) => batter.status === "batting" && batter.name !== striker?.name,
  );
  const bowler = data.bowling.find((row) => row.current) ?? data.bowling[0];
  const lastBall = data.lastBall;
  const batterLines = [striker, nonStriker]
    .filter((batter): batter is NonNullable<typeof batter> => Boolean(batter))
    .map((batter) => ({
      name: batter.name,
      runs: batter.runs,
      balls: batter.balls,
      onStrike: batter.name === striker?.name,
    }));

  return (
    <section aria-labelledby="live-match-title" className="relative h-full" id="live">
      <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, color-mix(in oklch, var(--foreground) 12%, transparent) 1px, transparent 0)",
            backgroundSize: "24px 24px",
            maskImage: "radial-gradient(ellipse at top, black, transparent 78%)",
          }}
        />

        <div className="relative flex flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-inset ${
                  live
                    ? "bg-red-500/10 text-red-600 ring-red-500/20 dark:text-red-400"
                    : "bg-muted text-muted-foreground ring-border"
                }`}
              >
                {live && (
                  <span aria-hidden="true" className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-60" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-red-500" />
                  </span>
                )}
                {statusLabel}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {completed ? "Match centre" : "Live match centre"}
              </span>
            </div>
            {completed ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <Trophy aria-hidden="true" className="size-3 text-amber-600" />
                Final result
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <Radio className="size-3" />
                Live ball-by-ball
              </span>
            )}
          </div>

          <h1
            className="mt-4 text-balance text-xl font-semibold tracking-tight text-foreground min-[380px]:text-2xl sm:mt-5 sm:text-3xl"
            id="live-match-title"
          >
            {scoreboard.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {scoreboard.oversPerInnings} overs · {scoreboard.totalInnings} innings
          </p>

          {current ? (
            completed && matchResult ? (
              <>
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-center sm:mt-6">
                  <Trophy
                    aria-hidden="true"
                    className="size-4 shrink-0 text-amber-600 sm:size-5 dark:text-amber-400"
                  />
                  <p
                    className="text-base font-semibold tracking-tight text-amber-800 sm:text-lg dark:text-amber-300"
                    role="status"
                  >
                    {matchResult.text}
                  </p>
                </div>

                <div
                  className={cn(
                    "mt-3 grid gap-2.5 sm:gap-3",
                    completedInnings.length > 1 ? "grid-cols-2" : "grid-cols-1",
                  )}
                >
                  {completedInnings.map((innings) => {
                    const won =
                      matchResult.winnerTeam !== null &&
                      innings.battingTeam === matchResult.winnerTeam;
                    return (
                      <div
                        className={cn(
                          "flex min-w-0 items-center gap-2.5 rounded-xl border p-3",
                          won ? "border-amber-500/35 bg-amber-500/5" : "bg-background/60",
                        )}
                        key={innings.inningsNumber}
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center rounded-xl bg-foreground text-[11px] font-bold tracking-tight text-background sm:size-11 sm:text-xs"
                        >
                          {teamCode(innings.battingTeam)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                            <span className="truncate">{innings.battingTeam}</span>
                            {won && (
                              <Trophy
                                aria-label="Winner"
                                className="size-3 shrink-0 text-amber-600 dark:text-amber-400"
                              />
                            )}
                          </p>
                          <p className="mt-0.5 text-xl font-semibold leading-none tracking-tight text-foreground tabular-nums sm:text-2xl">
                            {innings.totalRuns}
                            <span className="text-muted-foreground">/{innings.totalWickets}</span>
                            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground sm:text-xs">
                              ({innings.overs})
                            </span>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3 text-center text-[11px] text-muted-foreground">
                  Full scorecard, fall of wickets and partnerships are below.
                </p>
              </>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 sm:mt-6 sm:gap-6">
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground text-xs font-bold tracking-tight text-background sm:size-12 sm:text-sm"
                    >
                      {teamCode(current.battingTeam)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-muted-foreground">
                        {current.battingTeam} · Batting ·{" "}
                        {current.inningsNumber === 1 ? "1st" : "2nd"} innings
                      </p>
                      <p
                        aria-live="polite"
                        className="mt-0.5 text-[27px] font-semibold leading-none tracking-tight text-foreground tabular-nums min-[380px]:text-3xl sm:text-4xl"
                      >
                        {current.totalRuns}
                        <span className="text-muted-foreground">/{current.totalWickets}</span>
                        <span className="ml-1.5 text-xs font-medium text-muted-foreground sm:ml-2 sm:text-base">
                          ({current.overs} ov)
                        </span>
                      </p>
                      {previous && (
                        <p className="mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">
                          {previous.battingTeam}{" "}
                          <span className="font-medium text-foreground/80 tabular-nums">
                            {previous.totalRuns}/{previous.totalWickets}
                          </span>{" "}
                          ({previous.overs} ov)
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Last ball
                    </p>
                    <p
                      className={`mt-0.5 text-3xl font-bold leading-none tabular-nums motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300 min-[380px]:text-4xl sm:text-5xl ${lastBallTone(lastBall)}`}
                      key={lastBall?.id ?? "waiting"}
                    >
                      {lastBall ? ballLabel(lastBall) : "—"}
                    </p>
                    <p className="mt-1 max-w-24 truncate text-[10px] text-muted-foreground sm:max-w-36 sm:text-[11px]">
                      {lastBallCaption(lastBall)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border bg-background/60 text-center">
                  <div className="px-2 py-2.5 sm:py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      CRR
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-sky-600 tabular-nums sm:text-base dark:text-sky-400">
                      {data.matchInfo.crr.toFixed(2)}
                    </p>
                  </div>
                  <div className="px-2 py-2.5 sm:py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      RRR
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums sm:text-base">
                      {data.matchInfo.rrr !== null ? data.matchInfo.rrr.toFixed(2) : "—"}
                    </p>
                  </div>
                  <div className="px-2 py-2.5 sm:py-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Target
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums sm:text-base">
                      {data.matchInfo.target !== null ? data.matchInfo.target : "—"}
                    </p>
                  </div>
                </div>

                {banner && (
                  <p className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground">
                    <TrendingUp aria-hidden="true" className="size-3.5 shrink-0" />
                    {banner}
                  </p>
                )}

                <div className="mt-4 rounded-xl border bg-background/70 p-3.5 sm:mt-5 sm:p-4">
                  <OverCarousel overs={data.overs} />
                </div>

                {win && (
                  <div className="mt-4 rounded-xl border bg-background/70 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-sky-500"
                        />
                        <span className="truncate">{win.battingTeam}</span>
                        <span className="font-bold tabular-nums">{win.battingPercent}%</span>
                      </span>
                      <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:inline">
                        Win %
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-medium text-muted-foreground">
                        <span className="font-bold tabular-nums">{win.bowlingPercent}%</span>
                        <span className="hidden truncate sm:inline">{win.bowlingTeam}</span>
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-muted-foreground/40"
                        />
                      </span>
                    </div>
                    <div
                      aria-label={`Win probability: ${win.battingTeam} ${win.battingPercent} percent, ${win.bowlingTeam} ${win.bowlingPercent} percent`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={win.battingPercent}
                      className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                    >
                      <div
                        className="h-full rounded-full bg-sky-500 transition-[width] duration-700 ease-out"
                        style={{ width: `${win.battingPercent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-right text-[10px] text-muted-foreground sm:hidden">
                      Win %
                    </p>
                  </div>
                )}

                <BattersBowling
                  batters={batterLines}
                  bowler={
                    bowler
                      ? {
                          name: bowler.name,
                          wickets: bowler.wickets,
                          runsConceded: bowler.runsConceded,
                          overs: bowler.overs,
                        }
                      : null
                  }
                  className="mt-3 sm:mt-4"
                  partnership={{
                    runs: data.partnership.runs,
                    balls: data.partnership.balls,
                    durationMinutes: data.partnership.durationMinutes,
                  }}
                />
              </>
            )
          ) : (
            <div className="mt-5 rounded-xl border border-dashed px-4 py-8 text-center">
              <p className="text-sm font-medium">No innings yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                The first ball will start the innings.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
