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

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading reactions"
          className="mt-3 h-10 animate-pulse rounded bg-muted"
        />
      ) : isError || !pulse ? (
        <button type="button" onClick={() => void refetch()} className="min-h-11 text-xs underline">
          Retry loading reactions
        </button>
      ) : (
        <>
          <div aria-hidden className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted">
            {pulse.moods.map((item) => (
              <span
                key={item.mood}
                className={MOOD_META[item.mood].bar}
                style={{ flexGrow: item.count }}
              />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {pulse.moods.map(({ mood, percent, count }) => {
              const { label, Icon, active } = MOOD_META[mood];
              return (
                <button
                  key={mood}
                  type="button"
                  title={label + " (" + count + ")"}
                  aria-label={label + " " + percent + "%"}
                  aria-pressed={selected === mood}
                  disabled={!session.data || isPending}
                  onClick={() => react(mood)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-1 rounded-lg border text-xs tabular-nums enabled:hover:bg-muted",
                    selected === mood ? active : "border-transparent bg-muted/50",
                  )}
                >
                  <Icon
                    aria-hidden
                    className={cn(
                      "size-4",
                      active.split(" ").find((token) => token.startsWith("text-")),
                    )}
                  />
                  {percent}%
                </button>
              );
            })}
          </div>
          {!session.data && !session.isPending && (
            <Link
              className="mt-2 inline-block text-xs underline"
              href={"/login?redirect=" + encodeURIComponent("/matches/" + matchId)}
            >
              Sign in to react
            </Link>
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
