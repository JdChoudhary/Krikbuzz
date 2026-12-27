"use client";
import Link from "next/link";
import { Check } from "lucide-react";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useWinnerPoll } from "~/hooks/api/votes";
import { teamCode } from "../lib/scorecard";

export function WinVoteCard({
  matchId,
  cycle,
  homeTeam,
  awayTeam,
  homeCode,
  awayCode,
}: {
  matchId: string;
  cycle: number;
  homeTeam: string;
  awayTeam: string;
  homeCode?: string | null;
  awayCode?: string | null;
}) {
  const session = authClient.useSession();
  const user = session.data?.user;
  const { poll, vote } = useWinnerPoll(matchId, cycle, user?.id);
  const result = poll.data;
  const total = result?.totalVotes ?? 0;
  const homeShare = result?.homePercent ?? 0;
  return (
    <section aria-label="Winner poll" className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Who will win?</h2>
        <span className="text-xs tabular-nums text-muted-foreground" role="status">
          {result
            ? total.toLocaleString("en-IN") + " total votes"
            : poll.isError
              ? "Votes unavailable"
              : "Loading votes…"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(["home", "away"] as const).map((side) => {
          const home = side === "home",
            name = home ? homeTeam : awayTeam;
          const selected = result?.choice === side;
          const label = (
            <>
              {selected && <Check aria-hidden className="size-4" />}
              {(home ? homeCode : awayCode) || teamCode(name)}{" "}
              {!!total && (
                <span className="text-xs tabular-nums">{home ? homeShare : 100 - homeShare}%</span>
              )}
            </>
          );
          const className =
            "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-500/30 font-semibold text-sky-700 hover:bg-sky-500/10 aria-pressed:border-sky-500 aria-pressed:bg-sky-500/10 dark:text-sky-300";
          return user ? (
            <button
              type="button"
              title={name}
              key={side}
              aria-pressed={selected}
              className={className}
              disabled={vote.isPending || selected}
              onClick={() => vote.mutate({ matchId, cycle, side })}
            >
              {label}
            </button>
          ) : (
            <Link
              key={side}
              title={"Sign in to vote for " + name}
              className={className}
              href={"/login?redirect=" + encodeURIComponent("/matches/" + matchId)}
            >
              {label}
            </Link>
          );
        })}
      </div>
      {!user && !session.isPending && (
        <p className="mt-2 text-xs text-muted-foreground">Sign in to vote.</p>
      )}
      {vote.isError && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {vote.error.message}
        </p>
      )}
    </section>
  );
}
