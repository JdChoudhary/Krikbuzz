"use client";

import { Check, Vote } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { teamCode } from "../lib/scorecard";

type Choice = "home" | "away";
function initialChoice(matchId: string): Choice | null {
  try {
    const stored = window.localStorage.getItem(`kb-win-vote:${matchId}`);
    return stored === "home" || stored === "away" ? stored : null;
  } catch {
    return null;
  }
}

export function WinVoteCard({
  matchId,
  homeTeam,
  awayTeam,
}: {
  matchId: string;
  homeTeam: string;
  awayTeam: string;
}) {
  const [choice, setChoice] = useState<Choice | null>(() => initialChoice(matchId));

  const vote = (side: Choice) => {
    setChoice(side);
    try {
      window.localStorage.setItem(`kb-win-vote:${matchId}`, side);
    } catch {
      // Storage can be blocked; the vote still shows for this session.
    }
  };

  return (
    <section aria-label="Pick the winner">
      <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
            <Vote aria-hidden="true" className="size-4 text-sky-500" />
            Who will win?
          </h2>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Vote for the winner">
          {(
            [
              { side: "home", name: homeTeam },
              { side: "away", name: awayTeam },
            ] as const
          ).map((team) => {
            const selected = choice === team.side;
            return (
              <button
                aria-label={`Vote for ${team.name}${selected ? " (your vote)" : ""}`}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border bg-card px-2 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  selected
                    ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-400"
                    : "border-input text-sky-700 hover:bg-background dark:text-sky-400",
                )}
                key={team.side}
                onClick={() => vote(team.side)}
                type="button"
              >
                <span className="inline-flex items-center gap-1">
                  {selected && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                  {teamCode(team.name)}
                </span>
                <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
                  {team.name}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span>
            {choice
              ? `You voted for ${choice === "home" ? homeTeam : awayTeam}.`
              : "Tap a team to vote."}
          </span>
          <span className="rounded-full border bg-background px-1.5 py-0.5 font-medium">
            Local pick only
          </span>
        </p>
      </div>
    </section>
  );
}
