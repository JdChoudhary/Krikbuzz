"use client";

import { useHealth } from "~/hooks/api/health";
import { useMatches } from "~/hooks/api/matches";

import Link from "next/link";
import { TopNav, BottomNav } from "./components/top-nav";
import { HomeEmptyState, HomeErrorState, HomeSkeleton } from "./components/home-states";
import { QuickActions } from "./components/quick-actions";
import { useLeaderboard } from "~/hooks/api/predictions";
import { useCommentary } from "~/hooks/api/ai";
import {
  LeaderboardPanel,
  MatchHero,
  CommentaryLanguageProvider,
} from "~/feature/match-centre/components";
import { useBalls, useMatchStream, useScoreboard } from "~/hooks/api/matches";
import { buildScorecard } from "~/feature/match-centre/lib/scorecard";
function Spotlight({ matchId }: { matchId: string }) {
  const { scoreboard, isError, refetch } = useScoreboard(matchId);
  const feed = useBalls(matchId, scoreboard?.cycleStart);
  const online = useMatchStream(matchId, scoreboard?.cycleStart, feed.ready);
  const board = useLeaderboard(matchId);
  const lines = useCommentary(matchId);
  const href = "/matches/" + encodeURIComponent(matchId);
  return (
    <>
      {!online && (
        <p role="status" className="mb-3 rounded-xl bg-muted p-3 text-sm">
          Offline. Scores will refresh when you reconnect.
        </p>
      )}
      <div className="my-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {scoreboard ? (
            <CommentaryLanguageProvider>
              <MatchHero scoreboard={scoreboard} data={buildScorecard(scoreboard, feed.balls)} />
            </CommentaryLanguageProvider>
          ) : isError ? (
            <button onClick={() => void refetch()}>Score unavailable. Retry</button>
          ) : (
            <p role="status">Loading score…</p>
          )}
          <Link
            href={href}
            className="mt-3 flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground"
          >
            Open match centre →
          </Link>
        </div>
        <div className="min-w-0 space-y-5">
          <QuickActions matchId={matchId} />
          <section id="feed" className="min-w-0 rounded-2xl border bg-card p-5">
            <h2 className="mb-3 font-semibold">Latest commentary</h2>
            {lines.isLoading ? (
              <p role="status">Loading commentary…</p>
            ) : lines.isError ? (
              <button onClick={() => void lines.refetch()}>Commentary unavailable. Retry</button>
            ) : lines.data?.length ? (
              <ol className="divide-y">
                {lines.data
                  .slice(-5)
                  .reverse()
                  .map((line) => (
                    <li key={line.ballId} className="flex gap-4 py-3 text-sm">
                      <span className="font-bold text-muted-foreground">#{line.seq}</span>
                      {line.content}
                    </li>
                  ))}
              </ol>
            ) : (
              <p>Waiting for the first delivery.</p>
            )}
            <Link className="inline-block py-3 font-semibold underline" href={href + "#commentary"}>
              Full ball-by-ball feed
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

  const featured =
    matchesQuery.matches.find((match) => match.status === "live") ?? matchesQuery.matches[0];
  const showSkeleton = matchesQuery.isLoading;
  const showError = !showSkeleton && matchesQuery.isError && !featured;
  const showEmpty = !showSkeleton && !showError && matchesQuery.matches.length === 0;

  return (
    <div className="min-h-svh bg-background text-foreground">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-4 focus:ring-ring/25"
        href="#main-content"
      >
        Skip to main content
      </a>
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
      <TopNav apiStatus={apiStatus} />

      <main
        className="relative mx-auto max-w-6xl px-4 pb-32 pt-4 sm:px-6 sm:pt-7 md:pb-12 lg:px-8"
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
            <nav aria-label="Matches" id="top-matches" className="flex gap-3 overflow-auto pb-2">
              {matchesQuery.matches.map((match) => (
                <Link
                  key={match.id}
                  href={"/matches/" + encodeURIComponent(match.id)}
                  className="shrink-0 rounded-xl border bg-card px-4 py-3 text-sm font-semibold"
                >
                  <span className="mr-3 text-xs uppercase text-muted-foreground">
                    {match.status}
                  </span>
                  {match.homeTeam} v {match.awayTeam}
                </Link>
              ))}
            </nav>
            {featured && <Spotlight key={featured.id} matchId={featured.id} />}
            <footer className="mt-8 border-t pt-5 text-center text-[11px] text-muted-foreground sm:mt-10">
              Krikbuzz Live · Live scores, predictions, fan chat and match answers.
            </footer>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
