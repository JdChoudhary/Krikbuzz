"use client";

import { useMemo, useEffect } from "react";

import { useCommentary } from "~/hooks/api/ai";
import { useMatchStream, useBalls, useMatches, useScoreboard } from "~/hooks/api/matches";
import { useLeaderboard } from "~/hooks/api/predictions";

import {
  BallFeed,
  CommentaryLanguageProvider,
  LeaderboardPanel,
  LiveScorecard,
  MatchHeader,
  MatchHero,
  MatchSoundEffects,
  MatchSoundProvider,
  MatchTabs,
  PitchView,
  PreMatchView,
  ProjectedScore,
} from "./components";
import { MatchChat } from "./chat";
import { MatchQuestions } from "./commentary";
import { PredictionSection } from "./predictions";
import { buildScorecard } from "./lib/scorecard";
export function MatchCentre({ matchId }: { matchId: string }) {
  const scoreboardQuery = useScoreboard(matchId);
  return (
    <MatchCycle
      key={matchId + "-" + scoreboardQuery.scoreboard?.cycleStart}
      matchId={matchId}
      scoreboardQuery={scoreboardQuery}
    />
  );
}

function MatchCycle({
  matchId,
  scoreboardQuery,
}: {
  matchId: string;
  scoreboardQuery: ReturnType<typeof useScoreboard>;
}) {
  const matchesQuery = useMatches();
  const cycle = scoreboardQuery.scoreboard?.cycleStart;
  const ballsQuery = useBalls(matchId, cycle);
  const online = useMatchStream(matchId, cycle, ballsQuery.ready);
  const leaderboardQuery = useLeaderboard(matchId);
  const scoreboard = scoreboardQuery.scoreboard;
  const matchSummary = matchesQuery.matches.find((item) => item.id === matchId);
  const commentary = useCommentary(matchId);
  const balls = useMemo(() => {
    const lines = new Map(commentary.data?.map((line) => [line.ballId, line.content]));
    return ballsQuery.balls.map((ball) => ({ ...ball, commentary: lines.get(ball.id) }));
  }, [commentary.data, ballsQuery.balls]);
  useEffect(() => {
    if (cycle !== undefined && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [cycle]);
  const current = scoreboard?.current ?? null;
  const preMatch =
    scoreboard?.status === "upcoming" ||
    (scoreboard?.status !== "completed" && !current && !scoreboardQuery.isLoading);
  const [titleHome = "Home team", titleAway = "Away team"] =
    (scoreboard?.title ?? "")
      .replace(/\s+—.*$/, "")
      .split(/\s+(?:vs|v)\s+/i)
      .map((part) => part.trim()) ?? [];
  const scorecard = useMemo(() => buildScorecard(scoreboard, balls), [scoreboard, balls]);
  return (
    <CommentaryLanguageProvider>
      <MatchSoundProvider>
        <MatchSoundEffects balls={balls} />
        <div className="relative min-h-svh overflow-x-clip bg-background text-foreground">
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 opacity-60"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, color-mix(in oklch, var(--foreground) 12%, transparent) 1px, transparent 0)",
              backgroundSize: "24px 24px",
              maskImage: "radial-gradient(ellipse at top, black, transparent 70%)",
            }}
          />
          <a
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-ring/25"
            href="#main-content"
          >
            Skip to main content
          </a>
          <MatchHeader status={scoreboard?.status} title={scoreboard?.title ?? "Match centre"} />
          <MatchTabs completed={scoreboard?.status === "completed"} preMatch={preMatch} />

          <main
            className="relative mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 sm:pt-6 lg:px-8"
            id="main-content"
            tabIndex={-1}
          >
            {!online && (
              <p role="status" className="mb-3 rounded-xl bg-muted p-3 text-sm">
                Offline. Scores will refresh when you reconnect.
              </p>
            )}
            {scoreboardQuery.isLoading ? (
              <div className="grid gap-4 sm:gap-6" role="status" aria-label="Loading match">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                  <div className="h-80 animate-pulse rounded-2xl bg-muted sm:h-[420px] lg:h-[540px]" />
                  <div className="h-80 animate-pulse rounded-2xl bg-muted sm:h-[420px] lg:h-[540px]" />
                </div>
                <div className="h-64 animate-pulse rounded-2xl bg-muted sm:h-72" />
                <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
                  <div className="h-56 animate-pulse rounded-2xl bg-muted sm:h-64" />
                  <div className="h-56 animate-pulse rounded-2xl bg-muted sm:h-64" />
                </div>
              </div>
            ) : !scoreboard ? (
              <div className="rounded-2xl border bg-card p-6 text-center">
                <h2 className="text-base font-semibold">Could not load this match</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {scoreboardQuery.isError
                    ? "The live score is not available right now. Check your connection and try again."
                    : "The match was not found."}
                </p>
                <button
                  className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
                  onClick={() => scoreboardQuery.refetch()}
                  type="button"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:gap-6">
                {preMatch ? (
                  <PreMatchView
                    awayTeam={matchSummary?.awayTeam ?? titleAway ?? "Away team"}
                    homeTeam={matchSummary?.homeTeam ?? titleHome ?? "Home team"}
                    scoreboard={scoreboard}
                    startLabel={
                      matchSummary?.startedAt
                        ? new Date(matchSummary.startedAt).toLocaleString(undefined, {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : matchSummary
                          ? "Scheduled time to be confirmed"
                          : null
                    }
                    venue={matchSummary?.venue ?? null}
                  />
                ) : (
                  <>
                    <div
                      className={
                        scoreboard.status === "completed"
                          ? "grid gap-4 sm:gap-6"
                          : "grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-stretch"
                      }
                    >
                      <MatchHero data={scorecard} scoreboard={scoreboard} />
                      {scoreboard.status !== "completed" && (
                        <PitchView data={scorecard} scoreboard={scoreboard} />
                      )}
                    </div>
                    <LiveScorecard
                      balls={balls}
                      data={scorecard}
                      error={
                        ballsQuery.isError && !ballsQuery.isLoading
                          ? "Live updates are paused. Trying again…"
                          : null
                      }
                      loading={ballsQuery.isLoading}
                      scoreboard={scoreboard}
                    />
                  </>
                )}

                <div className="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-start xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                  <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
                    <PredictionSection matchId={matchId} />
                    {commentary.isError && (
                      <p role="status">Commentary unavailable. Showing delivery details.</p>
                    )}
                    <BallFeed balls={balls} scoreboard={scoreboard} />
                    <MatchQuestions matchId={matchId} />
                  </div>

                  <aside aria-label="Match extras" className="flex min-w-0 flex-col gap-4 sm:gap-6">
                    {scoreboard.status !== "completed" && (
                      <>
                        <ProjectedScore scoreboard={scoreboard} />
                      </>
                    )}
                    <LeaderboardPanel
                      error={
                        leaderboardQuery.isError && !leaderboardQuery.isLoading
                          ? "Could not load the leaderboard. Trying again…"
                          : null
                      }
                      isLoading={leaderboardQuery.isLoading}
                      rows={leaderboardQuery.leaderboard}
                    />
                    <MatchChat matchId={matchId} />
                  </aside>
                </div>

                <footer className="border-t pt-5 text-center text-[11px] text-muted-foreground">
                  Krikbuzz Live · Live scores, predictions, fan chat and match answers
                </footer>
              </div>
            )}
          </main>
        </div>
      </MatchSoundProvider>
    </CommentaryLanguageProvider>
  );
}
