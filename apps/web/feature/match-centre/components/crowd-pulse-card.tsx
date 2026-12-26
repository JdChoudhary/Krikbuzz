"use client";

import Link from "next/link";
import { Angry, CloudRain, Flame, HeartPulse, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useCrowdPulse, useReactToMatch } from "~/hooks/api/crowd";

import type { CrowdMood } from "../lib/types";

const MOOD_META: Record<
  CrowdMood,
  { label: string; Icon: LucideIcon; bar: string; active: string }
> = {
  excited: {
    label: "Excited",
    Icon: Flame,
    bar: "bg-emerald-500",
    active: "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  nervous: {
    label: "Nervous",
    Icon: HeartPulse,
    bar: "bg-amber-500",
    active: "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  frustrated: {
    label: "Frustrated",
    Icon: Angry,
    bar: "bg-red-500",
    active: "border-red-500 bg-red-500/10 text-red-700 dark:text-red-400",
  },
  disappointed: {
    label: "Disappointed",
    Icon: CloudRain,
    bar: "bg-sky-500",
    active: "border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  },
};

export function CrowdPulseCard({ matchId }: { matchId: string }) {
  const session = authClient.useSession();
  const { pulse, isLoading, isError, refetch } = useCrowdPulse(matchId);
  const { reactToMatch, resetError, isPending, error } = useReactToMatch();
  const [selected, setSelected] = useState<CrowdMood | null>(null);

  const react = (mood: CrowdMood) => {
    if (isPending || !session.data) return;
    const previous = selected;
    resetError();
    setSelected(mood);
    void reactToMatch({ matchId, reaction: mood }).catch(() => setSelected(previous));
  };

  return (
    <section
      aria-labelledby="crowd-pulse-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      id="crowd-pulse"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight" id="crowd-pulse-heading">
          Crowd pulse
        </h2>
        {pulse && pulse.total > 0 && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {pulse.total} signals
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        The crowd&apos;s mood from fan reactions and moderated chat.
      </p>

      {isLoading ? (
        <div className="mt-4 grid gap-2" role="status" aria-label="Loading crowd pulse">
          {[0, 1, 2, 3].map((row) => (
            <div className="h-8 animate-pulse rounded-lg bg-muted" key={row} />
          ))}
        </div>
      ) : isError || !pulse ? (
        <p
          className="mt-3 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-xs text-destructive"
          role="alert"
        >
          Could not load the crowd mood.{" "}
          <button className="font-semibold underline" onClick={() => void refetch()} type="button">
            Try again
          </button>
        </p>
      ) : (
        <>
          <div className="mt-4 space-y-2.5">
            {pulse.moods.map((item) => {
              const meta = MOOD_META[item.mood];
              return (
                <div className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-2" key={item.mood}>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <meta.Icon
                      aria-hidden="true"
                      className={cn("size-3.5 shrink-0", meta.active.split(" ").find((item) => item.startsWith("text-")) ?? "")}
                    />
                    {meta.label}
                  </span>
                  <div
                    aria-label={`${meta.label}: ${item.percent}% (${item.count})`}
                    className="h-2 overflow-hidden rounded-full bg-muted"
                    role="img"
                  >
                    <div
                      className={cn("h-full rounded-full transition-[width]", meta.bar)}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                  <span className="text-right text-xs font-semibold tabular-nums text-muted-foreground">
                    {item.percent}%
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t pt-3">
            <p className="text-[11px] text-muted-foreground">
              Based on {pulse.reactionTotal} recent reaction{pulse.reactionTotal === 1 ? "" : "s"}{" "}
              and {pulse.messageTotal} chat message{pulse.messageTotal === 1 ? "" : "s"}.
            </p>
            {session.data ? (
              <div
                aria-label="Share your mood"
                className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                role="group"
              >
                {pulse.moods.map(({ mood }) => {
                  const meta = MOOD_META[mood];
                  const active = selected === mood;
                  return (
                    <button
                      aria-pressed={active}
                      className={cn(
                        "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60",
                        active
                          ? meta.active
                          : "border-input bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      )}
                      disabled={isPending}
                      key={mood}
                      onClick={() => react(mood)}
                      type="button"
                    >
                      <meta.Icon aria-hidden="true" className="size-3.5 shrink-0" />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-muted-foreground">
                <Link
                  className="font-semibold text-foreground underline underline-offset-4"
                  href={"/login?redirect=" + encodeURIComponent("/matches/" + matchId)}
                >
                  Sign in
                </Link>{" "}
                to share your mood.
              </p>
            )}
            {error && (
              <p className="mt-2 text-xs font-medium text-destructive" role="alert">
                {error.message}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
