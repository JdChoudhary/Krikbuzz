"use client";

import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";

import { useOfflineScorecard } from "~/feature/match-centre/components/use-offline-scorecard";
import { useCommentary } from "~/hooks/api/ai";
import { useHealth } from "~/hooks/api/health";
import { useBalls, useMatchStream, useMatches, useScoreboard } from "~/hooks/api/matches";
import { useLeaderboard } from "~/hooks/api/predictions";
import {
  CommentaryLanguageProvider,
  LeaderboardPanel,
  MatchHero,
} from "~/feature/match-centre/components";
import { buildScorecard } from "~/feature/match-centre/lib/scorecard";

import { HomeEmptyState, HomeErrorState, HomeSkeleton } from "./components/home-states";
import { QuickActions } from "./components/quick-actions";
import { TopMatches } from "./components/top-matches";
import { BottomNav, TopNav } from "./components/top-nav";

const retryButton =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border border-input bg-background px-4 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Spotlight({ matchId }: { matchId: string }) {
  const { scoreboard, isError, refetch } = useScoreboard(matchId);
  const feed = useBalls(matchId, scoreboard?.cycleStart);
  const online = useMatchStream(matchId, scoreboard?.cycleStart, feed.ready);
  useOfflineScorecard(scoreboard,feed.balls,feed.ready);
  const board = useLeaderboard(matchId);
  const lines = useCommentary(matchId);
  const href = "/matches/" + encodeURIComponent(matchId);

  return (
    <>
      {!online && (
        <p
          className="mb-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300"
          role="status"
        >
          Offline. Scores will refresh when you reconnect.
        </p>
      )}
      <div className="grid gap-5 sm:gap-6">
        <div className="min-w-0">
          {scoreboard ? (
            <CommentaryLanguageProvider>
              <MatchHero
                href={href}
                scoreboard={scoreboard}
                data={buildScorecard(scoreboard, feed.balls)}
              />
            </CommentaryLanguageProvider>
          ) : isError ? (
            <div className="rounded-2xl border bg-card p-5 shadow-sm">
              <p className="text-sm font-semibold">Score unavailable</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The live score is not available right now.
              </p>
              <button
                className={retryButton + " mt-4"}
                onClick={() => void refetch()}
                type="button"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Try again
              </button>
            </div>
          ) : (
            <div
              aria-label="Loading live score"
              className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"
              role="status"
            >
              <span className="sr-only">Loading score…</span>
              <div className="h-5 w-24 animate-pulse rounded-md bg-muted" />
              <div className="mt-4 h-8 w-2/3 max-w-sm animate-pulse rounded-lg bg-muted" />
              <div className="mt-5 h-14 w-44 animate-pulse rounded-xl bg-muted" />
            </div>
          )}
        </div>

        <QuickActions matchId={matchId} />

        <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section id="feed" className="flex min-w-0 flex-col rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold tracking-tight">Latest commentary</h2>
                {lines.data?.length ? (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Last {Math.min(5, lines.data.length)}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-2 flex-1">
              {lines.isLoading ? (
                <div
                  aria-label="Loading commentary"
                  className="flex flex-col gap-4 py-3"
                  role="status"
                >
                  <span className="sr-only">Loading commentary…</span>
                  {[0, 1, 2].map((item) => (
                    <div className="flex items-center gap-3" key={item}>
                      <div className="h-6 w-14 animate-pulse rounded-md bg-muted" />
                      <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
                    </div>
                  ))}
                </div>
              ) : lines.isError ? (
                <div className="rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground">
                  <p>Commentary is not available right now.</p>
                  <button
                    className={retryButton + " mt-3"}
                    onClick={() => void lines.refetch()}
                    type="button"
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Retry commentary
                  </button>
                </div>
              ) : lines.data?.length ? (
                <ol className="divide-y divide-border/70">
                  {lines.data
                    .slice(-5)
                    .reverse()
                    .map((line) => (
                      <li
                        className="flex items-start gap-3 py-3.5 text-sm leading-relaxed"
                        key={line.ballId}
                      >
                        <span className="mt-0.5 shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                          #{line.seq}
                        </span>
                        <span className="min-w-0">{line.content}</span>
                      </li>
                    ))}
                </ol>
              ) : (
                <p className="rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground">
                  Waiting for the first delivery.
                </p>
              )}
            </div>

            <Link
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:underline"
              href={href + "#commentary"}
            >
              Full ball-by-ball feed
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </section>

          <LeaderboardPanel
            rows={board.leaderboard}
            isLoading={board.isLoading}
            error={board.error?.message}
          />
        </div>
      </div>
    </>
  );
}

export function HomePage() {
  const health = useHealth();
  const matchesQuery = useMatches();
  const apiStatus = health.isLoading
    ? "checking"
    : health.isError || health.status !== "ok"
      ? "offline"
      : "online";

  const matches = matchesQuery.matches;
  const featured = matches.find((match) => match.status === "live") ?? matches[0];
  const showSkeleton = matchesQuery.isLoading;
  const showError = !showSkeleton && matchesQuery.isError && !featured;
  const showEmpty = !showSkeleton && !showError && matches.length === 0;

  return (
    <div className="min-h-svh bg-muted/40 text-foreground [&_button:enabled]:cursor-pointer [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-ring">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-ring/25"
        href="#main-content"
      >
        Skip to main content
      </a>
      <TopNav apiStatus={apiStatus} />

      <main
        className="relative mx-auto max-w-6xl px-4 pb-32 pt-2 sm:px-6 sm:pt-3 md:pb-12 lg:px-8"
        id="main-content"
        tabIndex={-1}
      >
        {showSkeleton ? (
          <HomeSkeleton />
        ) : showError ? (
          <HomeErrorState
            onRetry={() => {
              void matchesQuery.refetch();
            }}
            retrying={matchesQuery.isFetching}
          />
        ) : showEmpty ? (
          <HomeEmptyState
            onRefresh={() => {
              void matchesQuery.refetch();
            }}
          />
        ) : (
          <>
            <h1 className="sr-only">Krikbuzz Live cricket scores</h1>
            <TopMatches matches={matches} />
            {featured && <Spotlight key={featured.id} matchId={featured.id} />}
            <footer className="mt-8 border-t border-border/70 pt-5 text-center text-xs text-muted-foreground sm:mt-10">
              Krikbuzz Live · Live scores, predictions, fan chat and match answers.
            </footer>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
