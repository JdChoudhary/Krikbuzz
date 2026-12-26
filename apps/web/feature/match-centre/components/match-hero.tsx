import { LiveBoard } from "./live-board";
import Link from "next/link";
import { Stadium } from "./stadium";
import { ArrowRight, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";

import { ballLabel, matchFormatLabel } from "../lib/format";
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
    return `${current.battingTeam} batting first · ${matchFormatLabel(scoreboard.oversPerInnings)}`;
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

export function MatchHero({
  scoreboard,
  data,
  href,
}: {
  href?: string;
  scoreboard: Scoreboard;
  data: ScorecardData;
}) {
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

  const info = data.matchInfo;
  if (!href && live && current)
    return (
      <LiveBoard
        board={scoreboard}
        data={data}
        banner={banner}
        event={lastBall?.isWicket ? "Wicket" : lastBallCaption(lastBall)}
      />
    );
  const Heading = href ? "h2" : "h1";
  return (
    <section
      id="live"
      aria-labelledby="live-match-title"
      className="min-w-0 scroll-mt-32 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border"
    >
      <div className="relative isolate overflow-hidden bg-slate-950 text-white">
        <div
          aria-hidden
          className="absolute inset-y-0 right-0 -z-20 w-full overflow-hidden max-sm:opacity-75"
        >
          <div className="absolute inset-y-0 -right-[22%] aspect-[17/8] h-full [mask-image:linear-gradient(to_right,transparent,black_38%)] sm:right-0">
            <Stadium />
          </div>
        </div>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-slate-950 via-slate-950/85 to-slate-950/10 sm:via-slate-950/55 sm:to-transparent"
        />
        <div className={cn("p-4 sm:p-5", href && "lg:px-8 lg:py-5")}>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2 py-1 uppercase tracking-wider",
                live ? "bg-red-600" : "bg-slate-700",
              )}
            >
              {live && (
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-white motion-safe:animate-pulse"
                />
              )}
              {statusLabel}
            </span>
            <span className="text-slate-200">
              {matchFormatLabel(scoreboard.oversPerInnings)}{" "}
              {current &&
                !completed &&
                " · " + (current.inningsNumber === 1 ? "1st" : "2nd") + " innings"}
            </span>
          </div>
          <Heading
            id="live-match-title"
            className={cn(
              "mt-2 max-w-[85%] text-balance text-lg font-bold tracking-tight sm:max-w-[65%] sm:text-xl",
              href && "lg:text-2xl",
            )}
          >
            {scoreboard.title.split(" — ")[0]}
          </Heading>
          {current && !completed && (
            <>
              <p className="mt-1.5 text-sm font-semibold text-sky-200">
                {current.battingTeam} batting
              </p>
              <div
                aria-live="polite"
                aria-atomic="true"
                className="mt-0.5 flex flex-wrap items-baseline gap-3 tabular-nums"
              >
                <span
                  className={cn(
                    "text-4xl font-extrabold tracking-tight sm:text-5xl",
                    href && "lg:text-6xl",
                  )}
                >
                  {current.totalRuns}
                  <span className="text-lime-300">/{current.totalWickets}</span>
                </span>
                <span className="text-sm font-semibold sm:text-base">{current.overs} ov</span>
              </div>
              {previous && (
                <p className="mt-1 text-xs text-slate-100 sm:text-sm">
                  {previous.battingTeam} {previous.totalRuns}/{previous.totalWickets} (
                  {previous.overs} ov)
                </p>
              )}
              <p className="mt-1.5 max-w-[90%] text-sm font-medium text-slate-100 sm:max-w-[62%]">
                {banner}
              </p>
            </>
          )}
          {href && (
            <Link
              href={href}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-lime-300 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-lime-200 sm:min-h-10"
            >
              Open match centre <ArrowRight aria-hidden size={17} />
            </Link>
          )}
        </div>
      </div>
      {current && !completed && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b px-4 py-2.5 sm:gap-x-8 sm:px-6 sm:py-3">
          {[
            ["CRR", info.crr.toFixed(2)],
            ["RRR", info.rrr?.toFixed(2) ?? "—"],
            ["Target", info.target ?? "—"],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
              <strong className="text-sm tabular-nums">{value}</strong>
            </div>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right min-[410px]:block">
              <p className="text-[11px] text-muted-foreground">Last ball</p>
              <p className="text-sm font-semibold">{lastBallCaption(lastBall)}</p>
            </div>
            <span
              aria-label={"Last ball, " + lastBallCaption(lastBall)}
              key={lastBall?.id}
              className={cn(
                "grid size-9 place-items-center rounded-full bg-muted text-lg font-bold motion-safe:animate-in motion-safe:zoom-in-90",
                lastBallTone(lastBall),
              )}
            >
              {lastBall ? ballLabel(lastBall) : "—"}
            </span>
          </div>
        </div>
      )}
      <div className="px-4 pb-3 sm:px-6 sm:pb-4">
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
                        {innings.battingCode ?? teamCode(innings.battingTeam)}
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
                {href ? (
                  "Open the match centre for the full scorecard."
                ) : (
                  <a
                    className="font-semibold text-primary underline underline-offset-4"
                    href="#scorecard"
                  >
                    View full scorecard
                  </a>
                )}
              </p>
            </>
          ) : (
            <>
              <div
                className={cn(
                  href &&
                    win &&
                    "lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-center lg:gap-6",
                )}
              >
                <div className="mt-2 min-w-0">
                  <OverCarousel overs={data.overs} />
                </div>

                {win && (
                  <div className="mt-2 rounded-xl border bg-background/70 p-2.5 sm:p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-sky-500"
                        />
                        <span className="truncate">{win.battingTeam}</span>
                        <span className="font-bold tabular-nums">{win.battingPercent}%</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                        Win %
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-muted-foreground">
                        <span className="font-bold tabular-nums">{win.bowlingPercent}%</span>
                        <span className="truncate">{win.bowlingTeam}</span>
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-amber-400"
                        />
                      </span>
                    </div>
                    <div
                      aria-label={`Win probability: ${win.battingTeam} ${win.battingPercent} percent, ${win.bowlingTeam} ${win.bowlingPercent} percent`}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={win.battingPercent}
                      className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-amber-400"
                      role="progressbar"
                    >
                      <div
                        className="h-full rounded-full bg-sky-500 transition-[width] duration-700 ease-out"
                        style={{ width: `${win.battingPercent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              {!href && (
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
                  className="mt-2 sm:mt-3"
                  partnership={{
                    runs: data.partnership.runs,
                    balls: data.partnership.balls,
                    durationMinutes: data.partnership.durationMinutes,
                  }}
                />
              )}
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
    </section>
  );
}
