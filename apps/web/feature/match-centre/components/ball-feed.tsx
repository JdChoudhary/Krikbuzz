"use client";

import { Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import {
  buildCommentaryFeed,
  decideFilterMatch,
  type FeedEntry,
  type OverSummary,
} from "../lib/commentary-feed";
import { COMMENTARY_COPY, commentaryText } from "../lib/commentary-languages";
import { ballTone, type BallTone } from "../lib/format";
import type { BallItem, Scoreboard } from "../lib/types";
import { useCommentaryLanguage } from "./commentary-language";

const toneClass: Record<BallTone, string> = {
  dot: "border-border bg-muted text-muted-foreground",
  run: "border-border bg-background text-foreground",
  boundary: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  six: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  wicket: "border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400",
  extra: "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "highlights", label: "Highlights" },
  { value: "overs", label: "Overs" },
  { value: "wickets", label: "W" },
  { value: "sixes", label: "6s" },
  { value: "fours", label: "4s" },
  { value: "inn1", label: "Inn 1" },
  { value: "inn2", label: "Inn 2" },
] as const;

type FilterValue = (typeof FILTERS)[number]["value"];

function OverHeader({ summary }: { summary: OverSummary }) {
  return (
    <div className="sticky top-0 z-10 rounded-xl border bg-muted px-3 py-2.5 shadow-xs sm:px-4">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold sm:text-sm">
        <span className="uppercase tracking-wide text-foreground">
          Over {summary.overNumber + 1}
        </span>
        <span className="tabular-nums text-foreground">
          {summary.teamName} {summary.runs}/{summary.wickets}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
        <span className="flex flex-wrap gap-x-3 gap-y-0.5">
          {summary.batters.map((batter) => (
            <span key={batter.name}>
              {batter.name} {batter.runs}({batter.balls})
            </span>
          ))}
        </span>
        {summary.bowler && (
          <span>
            {summary.bowler.name} {summary.bowler.wickets}-{summary.bowler.runsConceded}(
            {summary.bowler.overs})
          </span>
        )}
      </div>
    </div>
  );
}

function WicketRow({ entry }: { entry: FeedEntry }) {
  const wicket = entry.wicket;
  if (!wicket) return null;
  const initials = wicket.player
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-gradient-to-r from-red-800 via-red-700 to-red-600 px-3 py-3 text-white shadow-sm sm:px-4">
      <div className="flex shrink-0 flex-col items-center gap-1">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-full bg-white/15 text-[11px] font-bold"
        >
          {initials}
        </span>
        <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-700">
          Out
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold">
            {wicket.player}{" "}
            <span className="font-medium tabular-nums">
              {wicket.runs}({wicket.balls})
            </span>
          </p>
          <span className="rounded-full border border-white/25 px-1.5 py-0.5 text-[10px] font-medium text-white/85">
            Wkt #{wicket.wicketNumber}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-white/75">{wicket.how}</p>
      </div>
      <div className="flex shrink-0 gap-4 text-right text-[11px] tabular-nums">
        <div>
          <p className="text-white/70">4s/6s</p>
          <p className="mt-0.5 text-xs font-semibold">
            {wicket.fours}/{wicket.sixes}
          </p>
        </div>
        <div>
          <p className="text-white/70">SR</p>
          <p className="mt-0.5 text-xs font-semibold">{wicket.strikeRate.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
}

export function BallFeed({
  balls,
  scoreboard,
}: {
  balls: BallItem[];
  scoreboard?: Scoreboard;
}) {
  const { language } = useCommentaryLanguage();
  const copy = COMMENTARY_COPY[language];
  const [filter, setFilter] = useState<FilterValue>("all");

  const { entries, overs } = useMemo(
    () => buildCommentaryFeed(balls, scoreboard),
    [balls, scoreboard],
  );
  const overByKey = useMemo(
    () => new Map(overs.map((summary) => [summary.key, summary])),
    [overs],
  );
  const lastBallIds = useMemo(
    () => new Set(overs.map((summary) => summary.lastBallId)),
    [overs],
  );

  const visible = useMemo(() => {
    return [...entries]
      .reverse()
      .filter((entry) => decideFilterMatch(entry, filter, lastBallIds))
      .slice(0, 60);
  }, [entries, filter, lastBallIds]);

  return (
    <section
      aria-labelledby="ball-feed-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      id="commentary"
      lang={language}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight" id="ball-feed-heading">
          Commentary
        </h2>
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <Sparkles className="size-3" />
          {copy.live}
        </span>
      </div>

      <div
        aria-label="Filter commentary"
        className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
        role="group"
      >
        {FILTERS.map((item) => (
          <button
            aria-controls="ball-feed-list"
            aria-pressed={filter === item.value}
            className={cn(
              "min-h-11 shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] sm:min-h-9",
              filter === item.value
                ? "border-foreground bg-foreground text-background"
                                    : "border-input bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
            key={item.value}
            onClick={() => setFilter(item.value)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {entries.length === 0
            ? copy.empty
            : filter === "all"
              ? copy.empty
              : "No deliveries match this filter yet."}
        </p>
      ) : (
        <ol
          aria-label={copy.recentDeliveries}
          className="mt-3 flex max-h-[520px] flex-col gap-2.5 overflow-y-auto pr-1 sm:max-h-[600px]"
          id="ball-feed-list"
        >
          {visible.map((entry, index) => {
            const key = `${entry.ball.inningsNumber}-${entry.ball.overNumber}`;
            const summary = overByKey.get(key);
            const previous = index > 0 ? visible[index - 1] : null;
            const previousKey = previous
              ? `${previous.ball.inningsNumber}-${previous.ball.overNumber}`
              : null;
            const showHeader = key !== previousKey;
            const tone = ballTone(entry.ball);
            return (
              <li className="flex flex-col gap-2" key={entry.ball.id}>
                {showHeader && summary && <OverHeader summary={summary} />}
                {entry.wicket ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="w-7 shrink-0 text-right tabular-nums">
                        {entry.overLabel}
                      </span>
                      <span className="truncate">
                        {entry.title} · {entry.wicket.how}
                      </span>
                    </div>
                    <WicketRow entry={entry} />
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-lg border-b border-border/50 px-1 pb-2.5 transition-colors last:border-b-0 hover:bg-muted/30">
                    <span className="w-7 shrink-0 pt-1.5 text-right text-[11px] text-muted-foreground tabular-nums">
                      {entry.overLabel}
                    </span>
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold tabular-nums",
                        toneClass[tone],
                      )}
                    >
                      {entry.badge}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-foreground sm:text-sm">{entry.title}</p>
                      <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground">
                        {language === "en" && entry.ball.commentary ? entry.ball.commentary : commentaryText(entry.ball, language)}
                      </p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
