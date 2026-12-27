"use client";

import { useMemo, useEffect } from "react";

import { useCommentary } from "~/hooks/api/ai";
import { useMatchStream, useBalls, useMatches, useScoreboard } from "~/hooks/api/matches";
import { useLeaderboard } from "~/hooks/api/predictions";

import {
  BallFeed,
  CommentaryLanguageProvider,
  useCommentaryLanguage,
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
import { useOfflineScorecard } from "./components/use-offline-scorecard";
import { useMatchSection } from "./components/match-tabs";
import { AiInningsSummary } from "./components/ai-innings-summary";
import { MatchDetails, ScoreStrip, InningsHighlights } from "./components/match-details";
import { MatchMomentum } from "./components/match-momentum";
import { WinVoteCard } from "./components/win-vote-card";
import { CrowdPulseCard } from "./components/crowd-pulse-card";
import { MatchChat } from "./chat";
import { MatchQuestions } from "./commentary";
import { PredictionSection } from "./predictions";
import { buildScorecard } from "./lib/scorecard";
export function MatchCentre({ matchId }: { matchId: string }) {
  const scoreboardQuery = useScoreboard(matchId);
  return (
    <CommentaryLanguageProvider>
      <MatchCycle
        key={matchId + "-" + scoreboardQuery.scoreboard?.cycleStart}
        matchId={matchId}
        scoreboardQuery={scoreboardQuery}
      />
    </CommentaryLanguageProvider>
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
  const imported = matchId.startsWith("sm-");
  const predictionPanel = imported ? (
    <p className="rounded-xl border p-4 text-sm text-muted-foreground">
      Sportmonks provides innings totals here. Over predictions require a delivery feed.
    </p>
  ) : (
    <PredictionSection matchId={matchId} />
  );
  const cycle = scoreboardQuery.scoreboard?.cycleStart;
  const ballsQuery = useBalls(matchId, cycle);
  const online = useMatchStream(matchId, cycle, ballsQuery.ready);
  const leaderboardQuery = useLeaderboard(matchId);
  const scoreboard = scoreboardQuery.scoreboard;
  const savedAt = useOfflineScorecard(scoreboard, ballsQuery.balls, ballsQuery.ready);
  const matchSummary = matchesQuery.matches.find((item) => item.id === matchId);
  const { language } = useCommentaryLanguage();
  const commentary = useCommentary(matchId, language);
  const balls = useMemo(() => {
    const lines = new Map(commentary.data?.map((line) => [line.ballId, line.content]));
    return ballsQuery.balls.map((ball) => ({ ...ball, commentary: lines.get(ball.id) }));
  }, [commentary.data, ballsQuery.balls]);
  const current = scoreboard?.current ?? null;
  const preMatch =
    scoreboard?.status === "upcoming" ||
    (scoreboard?.status !== "completed" && !current && !scoreboardQuery.isLoading);
  const completed = scoreboard?.status === "completed";
  const section = useMatchSection(preMatch, completed);
  const active = section.active;
  const overview = active === "#live" || (preMatch && active === "#match-info");
  useEffect(() => {
    if (cycle === undefined) return;
    document
      .querySelector('[aria-label="Match sections"] [aria-current]')
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
    if (location.hash === "#field") document.getElementById("field")?.scrollIntoView();
    else if (location.hash !== "#main-content") window.scrollTo(0, 0);
  }, [active, cycle]);
  const [titleHome = "Home team", titleAway = "Away team"] =
    (scoreboard?.title ?? "")
      .replace(/\s+—.*$/, "")
      .split(/\s+(?:vs|v)\s+/i)
      .map((part) => part.trim()) ?? [];
  const scorecard = useMemo(() => buildScorecard(scoreboard, balls), [scoreboard, balls]);
  if (!online)
    return (
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <p role="status" className="rounded-xl bg-amber-500/10 p-3 text-sm">
          Offline ·{" "}
          {savedAt
            ? "Last saved " + new Date(savedAt).toLocaleString()
            : "Waiting for a connection"}
          . Scores will refresh when you reconnect.
        </p>
        <h1 className="text-xl font-semibold">{scoreboard?.title ?? "Match centre"}</h1>
        {scoreboard && ballsQuery.ready && scoreboard.innings.length > 0 && (
          <LiveScorecard offline balls={balls} data={scorecard} scoreboard={scoreboard} />
        )}
        <a
          href="/offline-scorecards.html"
          className="inline-flex min-h-11 items-center font-medium text-primary underline"
        >
          Browse saved scorecards
        </a>
      </main>
    );
  return (
      <MatchSoundProvider>
        <MatchSoundEffects balls={balls} />
        <div className="relative min-h-svh overflow-x-clip bg-muted/40 text-foreground [&_button:enabled]:cursor-pointer [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-ring">
          <a
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-ring/25"
            href="#main-content"
          >
            Skip to main content
          </a>
          <MatchHeader matchId={matchId} status={scoreboard?.status} title={scoreboard?.title ?? "Match centre"} />
          <MatchTabs {...section} />

          <main
            className="relative mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 sm:pt-6 lg:px-8"
            id="main-content"
            tabIndex={-1}
          >
            {scoreboardQuery.isLoading ? (
              <div className="grid gap-4 sm:gap-6" role="status" aria-label="Loading match">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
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
                {!overview && !preMatch && <ScoreStrip board={scoreboard} data={scorecard} />}
                {active === "#match-info" && (
                  <MatchDetails board={scoreboard} match={matchSummary} />
                )}
                {preMatch && overview ? (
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
                ) : overview && !preMatch ? (
                  <>
                    <div
                      className={
                        scoreboard.status === "completed"
                          ? "grid gap-4 sm:gap-6"
                          : "grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start"
                      }
                    >
                      <MatchHero data={scorecard} scoreboard={scoreboard} />
                      {scoreboard.status !== "completed" && (
                        <div className="grid min-w-0 gap-4 sm:gap-6">
                          {predictionPanel}
                          <WinVoteCard
                            matchId={matchId}
                            cycle={scoreboard.cycleStart}
                            homeCode={scoreboard.providerInfo?.home.code}
                            awayCode={scoreboard.providerInfo?.away.code}
                            homeTeam={matchSummary?.homeTeam ?? titleHome}
                            awayTeam={matchSummary?.awayTeam ?? titleAway}
                          />
                        </div>
                      )}
                    </div>
                    {!imported && (
                      <>
                        <div className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-stretch">
                          <MatchMomentum
                            board={scoreboard}
                            balls={balls}
                            data={scorecard}
                            loading={ballsQuery.isLoading}
                            error={ballsQuery.isError}
                          />
                          {scoreboard.status !== "completed" ? (
                            <ProjectedScore scoreboard={scoreboard} />
                          ) : (
                            <InningsHighlights board={scoreboard} balls={balls} />
                          )}
                        </div>
                        <AiInningsSummary matchId={matchId} />
                      </>
                    )}
                  </>
                ) : null}
                {overview && <CrowdPulseCard matchId={matchId} />}
                {active === "#scorecard" && savedAt !== undefined && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                    <span>
                      {savedAt
                        ? "Saved offline · " + new Date(savedAt).toLocaleTimeString()
                        : "Could not save on this device"}
                    </span>
                    <a
                      className="font-medium text-primary underline"
                      href="/offline-scorecards.html"
                    >
                      Saved scorecards
                    </a>
                  </div>
                )}
                {active === "#scorecard" && (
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
                )}

                <div
                  className={
                    overview
                      ? "grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start"
                      : "contents"
                  }
                >
                  <div className={overview ? "flex min-w-0 flex-col gap-4 sm:gap-6" : "contents"}>
                    {!completed &&
                      ((overview && preMatch) || active === "#predictions") &&
                      predictionPanel}
                    {(active === "#commentary" || (overview && !preMatch)) && (
                      <>
                        {commentary.isError && (
                          <p role="status">Commentary unavailable. Showing delivery details.</p>
                        )}
                        {imported ? (
                          <p className="text-sm text-muted-foreground">
                            Only innings totals are available for this fixture.
                          </p>
                        ) : (
                          <BallFeed balls={balls} scoreboard={scoreboard} />
                        )}
                      </>
                    )}
                    <div hidden={!overview && active !== "#ask"}>
                      <MatchQuestions matchId={matchId} />
                    </div>
                  </div>

                  <aside
                    aria-label="Match extras"
                    className={overview ? "flex min-w-0 flex-col gap-4 sm:gap-6" : "contents"}
                  >
                    {overview && !completed && !preMatch && (
                      <PitchView data={scorecard} scoreboard={scoreboard} />
                    )}
                    {overview && !completed && preMatch && (
                      <WinVoteCard
                        matchId={matchId}
                        cycle={scoreboard.cycleStart}
                        homeCode={scoreboard.providerInfo?.home.code}
                        awayCode={scoreboard.providerInfo?.away.code}
                        homeTeam={matchSummary?.homeTeam ?? titleHome}
                        awayTeam={matchSummary?.awayTeam ?? titleAway}
                      />
                    )}
                    {(overview || active === "#leaderboard") && (
                      <LeaderboardPanel
                        error={
                          leaderboardQuery.isError && !leaderboardQuery.isLoading
                            ? "Could not load the leaderboard. Trying again…"
                            : null
                        }
                        isLoading={leaderboardQuery.isLoading}
                        rows={leaderboardQuery.leaderboard}
                      />
                    )}
                    <div hidden={!overview && active !== "#chat"}>
                      <MatchChat matchId={matchId} />
                    </div>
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
  );
}
