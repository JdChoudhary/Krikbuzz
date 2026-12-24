"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { buildOverSlots } from "../lib/over-slots";
import type { OverGroup } from "../lib/scorecard";

const slotTone: Record<string, string> = {
  dot: "border-border bg-background text-muted-foreground",
  run: "border-border bg-muted text-foreground",
  boundary: "border-sky-500 bg-sky-500 text-white",
  six: "border-emerald-500 bg-emerald-500 text-white",
  wicket: "border-red-500 bg-red-500 text-white",
  extra: "border-dashed border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  empty: "border-dashed border-border bg-transparent text-muted-foreground/50",
};

const FOLLOW_THRESHOLD_PX = 24;

function OverSlot({ slot }: { slot: ReturnType<typeof buildOverSlots>[number] }) {
  if (slot.tone === "empty") {
    return (
      <li
        aria-label={slot.spoken}
        className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed border-border text-[10px] text-muted-foreground/50 sm:size-9"
      >
        <span aria-hidden="true" className="size-1 rounded-full bg-border" />
      </li>
    );
  }
  return (
    <li
      aria-label={slot.spoken}
      className={`grid size-7 shrink-0 place-items-center rounded-full border text-[10px] font-bold tabular-nums motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-300 sm:size-9 sm:text-xs ${slotTone[slot.tone]}`}
    >
      {slot.label}
    </li>
  );
}

export function OverSlots({
  over,
  ariaLabel,
}: {
  over: OverGroup | null;
  ariaLabel: string;
}) {
  const slots = useMemo(() => buildOverSlots(over), [over]);
  return (
    <ul aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
      {slots.map((slot) => (
        <Fragment key={slot.key}>
          <OverSlot slot={slot} />
        </Fragment>
      ))}
    </ul>
  );
}

export function OverCarousel({ overs }: { overs: OverGroup[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const latestSeq = overs[overs.length - 1]?.balls.at(-1)?.seq ?? 0;

  const scrollToLatest = (behavior: ScrollBehavior) => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ left: node.scrollWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : behavior });
  };

  useEffect(() => {
    // Only follow new balls when the user is already at the live end.
    // If they scrolled back to older overs, keep their position.
    if (followingRef.current) {
      scrollToLatest("smooth");
    }
  }, [latestSeq, overs.length]);

  const handleScroll = () => {
    const node = scrollRef.current;
    if (!node) return;
    const distanceFromEnd = node.scrollWidth - node.scrollLeft - node.clientWidth;
    const atEnd = distanceFromEnd <= FOLLOW_THRESHOLD_PX;
    followingRef.current = atEnd;
    setShowJump(!atEnd);
  };

  const jumpToLatest = () => {
    followingRef.current = true;
    setShowJump(false);
    scrollToLatest("smooth");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const node = scrollRef.current;
    if (!node) return;
    event.preventDefault();
    node.scrollBy({ left: event.key === "ArrowRight" ? 140 : -140, behavior: "smooth" });
  };

  if (overs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Waiting for the first ball of the innings.
      </p>
    );
  }

  return (
    <div className="min-w-0">
      <div className="relative">
        <div
          aria-label="Over-by-over ball strip. Swipe or scroll to see previous overs."
          className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scroll-smooth rounded-lg pb-1 [-ms-overflow-style:none] [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-scrollbar]:hidden"
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          ref={scrollRef}
          role="region"
          tabIndex={0}
        >
          {overs.map((over) => (
            <div
              className={`flex w-full shrink-0 snap-start flex-wrap items-center gap-x-2 gap-y-2 rounded-xl border px-2.5 py-2 sm:w-auto sm:flex-nowrap sm:snap-end sm:gap-2.5 sm:px-3.5 ${
                over.current
                  ? "border-sky-500/40 bg-sky-500/5"
                  : "border-border bg-background/80"
              }`}
              key={over.number}
            >
              <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">
                {over.current ? "This over" : `Over ${over.number + 1}`}
              </span>
              <OverSlots
                ariaLabel={`${over.current ? "Current over" : `Over ${over.number + 1}`} deliveries`}
                over={over}
              />
              <span className="ml-auto whitespace-nowrap text-[11px] font-semibold text-foreground tabular-nums sm:ml-0 sm:text-xs">
                = {over.runs}
              </span>
            </div>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-card to-transparent sm:w-8"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        {showJump ? (
          <button
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
            onClick={jumpToLatest}
            type="button"
          >
            <span aria-hidden="true" className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary-foreground opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary-foreground" />
            </span>
            New ball · Jump to live
          </button>
        ) : (
          <span className="text-[10px] text-muted-foreground sm:text-[11px]">
            Swipe for earlier overs. Wide / no-ball adds an extra slot.
          </span>
        )}

        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground sm:text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-sky-500" />4
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />6
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-amber-500" />wd/nb
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-red-500" />W
          </span>
        </span>
      </div>
    </div>
  );
}
