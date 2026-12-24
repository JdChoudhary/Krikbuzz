"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useLeaderboard, usePredictionWindow, useSubmitPrediction } from "~/hooks/api/predictions";
import { LeaderboardPanel } from "./components/leaderboard-panel";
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
  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">Loading next over…</p>;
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
    </div>
  );
}

export function PredictionSection({ matchId }: { matchId: string }) {
  const { data: session, isPending } = authClient.useSession();
  const redirect = "/matches/" + encodeURIComponent(matchId) + "/predictions";
  return (
    <div id="predictions">
      {" "}
      {isPending ? (
        <p role="status">Checking sign-in…</p>
      ) : session ? (
        <FanPicks key={session.user.id} matchId={matchId} />
      ) : (
        <p className="rounded-2xl border bg-card p-5 text-sm">
          <Link
            className="font-semibold underline underline-offset-4"
            href={"/login?redirect=" + encodeURIComponent(redirect)}
          >
            Sign in
          </Link>{" "}
          to predict the next over and earn points.
        </p>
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
