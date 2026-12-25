"use client";

import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { useState } from "react";
import { authClient } from "~/feature/auth/lib/auth-client";
import {
  useLeaderboard,
  usePredictionWindow,
  useSubmitPrediction,
} from "~/hooks/api/predictions";
import { LeaderboardPanel } from "./components/leaderboard-panel";
import { FanPerformanceCard } from "./components/fan-performance-card";
import { PredictionPanel } from "./components/prediction-panel";
import type { PredictionBucket } from "./lib/types";

type Target = NonNullable<ReturnType<typeof usePredictionWindow>["data"]>;

function Pick({ matchId, target }: { matchId: string; target: Target }) {
  const [selected, onSelect] = useState<PredictionBucket | null>(null);
  const { submitPrediction, resetError, isPending, error } = useSubmitPrediction();
  const { innings, over, cycleStart, saved } = target;
  return (
    <PredictionPanel
      nextOver={over}
      hasEligibleOver={over < target.limit}
      matchStatus={target.status}
      savedForNextOver={saved ? { bucket: saved, over } : null}
      selected={selected}
      onSelect={(bucket) => {
        resetError();
        onSelect(bucket);
      }}
      pending={isPending}
      error={error?.message ?? null}
      onSubmit={(event) => {
        event.preventDefault();
        if (selected && !isPending)
          void submitPrediction({
            matchId,
            innings,
            over,
            cycleStart,
            inningsId: target.inningsId ?? undefined,
            bucket: selected,
          }).catch(() => {
            /* Mutation error is displayed in the form. */
          });
      }}
    />
  );
}

function FanPicks({ matchId }: { matchId: string }) {
  const { data, error } = usePredictionWindow(matchId);
  if (error)
    return (
      <p
        className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-xs text-destructive"
        role="alert"
      >
        {error.message}
      </p>
    );
  if (!data)
    return (
      <div
        aria-label="Loading prediction window"
        className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
        role="status"
      >
        <span className="sr-only">Loading next over…</span>
        <div className="h-4 w-36 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-11 w-full animate-pulse rounded-xl bg-muted" />
        <div className="mt-2 h-11 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    );
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">
        {data.title} · Innings {data.innings}
      </p>
      <Pick
        key={[matchId, data.cycleStart, data.inningsId, data.innings, data.over].join(":")}
        matchId={matchId}
        target={data}
      />
      <FanPerformanceCard matchId={matchId} />
    </div>
  );
}

export function PredictionSection({ matchId }: { matchId: string }) {
  const { data: session, isPending } = authClient.useSession();
  const redirect = "/matches/" + encodeURIComponent(matchId) + "/predictions";
  return (
    <div className="scroll-mt-32" id="predictions">
      {isPending ? (
        <div
          aria-label="Checking sign-in"
          className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
          role="status"
        >
          <span className="sr-only">Checking sign-in…</span>
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-11 w-full animate-pulse rounded-xl bg-muted" />
        </div>
      ) : session ? (
        <FanPicks key={session.user.id} matchId={matchId} />
      ) : (
        <section className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Target aria-hidden="true" className="size-4" />
            </span>
            Predict next over
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Call the runs for the next over. Exact calls earn 10 points; nearby calls earn 3.
          </p>
          <Link
            className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={"/login?redirect=" + encodeURIComponent(redirect)}
          >
            Sign in to predict
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      )}
    </div>
  );
}

export function Predictions({ matchId }: { matchId: string }) {
  const board = useLeaderboard(matchId);
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Over predictions</h1>
      <PredictionSection matchId={matchId} />
      <LeaderboardPanel
        rows={board.leaderboard}
        isLoading={board.isLoading}
        error={board.error?.message}
      />
    </main>
  );
}
