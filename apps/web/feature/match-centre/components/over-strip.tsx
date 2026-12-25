"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { buildOverSlots } from "../lib/over-slots";
import type { OverGroup } from "../lib/scorecard";

const slotTone: Record<string, string> = {
  dot: "border-border bg-background text-muted-foreground",
  run: "border-border bg-muted text-foreground",
  boundary: "border-sky-600 bg-sky-600 text-white",
  six: "border-emerald-600 bg-emerald-600 text-white",
  wicket: "border-red-600 bg-red-600 text-white",
  extra: "border-dashed border-amber-500/70 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  empty: "border-dashed border-border/80 bg-transparent text-muted-foreground/40",
};

const FOLLOW_THRESHOLD_PX = 24;

function OverSlot({ slot }: { slot: ReturnType<typeof buildOverSlots>[number] }) {
  if (slot.tone === "empty") {
    return (
      <li
        aria-label={slot.spoken}
        className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed border-border/80"
      />
    );
  }
  return (
    <li
      aria-label={slot.spoken}
      className={`grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold tabular-nums motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-200 ${slotTone[slot.tone]}`}
    >
      {slot.label}
    </li>
  );
}

export function OverSlots({ over, ariaLabel }: { over: OverGroup | null; ariaLabel: string }) {
  const slots = useMemo(() => buildOverSlots(over), [over]);
  return (
    <ul aria-label={ariaLabel} className="flex items-center gap-1.5">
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
  const [scrollState, setScrollState] = useState({ ratio: 1, left: 0, overflow: false });
  const latestSeq = overs[overs.length - 1]?.balls.at(-1)?.seq ?? 0;

  const measure = () => {
    const node = scrollRef.current;
    if (!node) return;
    const overflow = node.scrollWidth > node.clientWidth + 2;
    const ratio = overflow ? Math.max(0.18, node.clientWidth / node.scrollWidth) : 1;
    const maxScroll = Math.max(1, node.scrollWidth - node.clientWidth);
    const left = overflow ? (node.scrollLeft / maxScroll) * (1 - ratio) : 0;
    setScrollState({ ratio, left, overflow });
  };

  const scrollToLatest = (behavior: ScrollBehavior) => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({
      left: node.scrollWidth,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : behavior,
    });
  };

  useEffect(() => {
    if (followingRef.current) scrollToLatest("smooth");
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [latestSeq, overs.length]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const node = scrollRef.current;
    if (!node) return;
    const distanceFromEnd = node.scrollWidth - node.scrollLeft - node.clientWidth;
    followingRef.current = distanceFromEnd <= FOLLOW_THRESHOLD_PX;
    measure();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const node = scrollRef.current;
    if (!node) return;
    event.preventDefault();
    node.scrollBy({ left: event.key === "ArrowRight" ? 160 : -160, behavior: "smooth" });
  };

  if (overs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Waiting for the first ball of the innings.</p>
    );
  }

  return (
    <div className="min-w-0">
      <div className="relative">
        <div
          aria-label="Over-by-over ball strip"
          className="flex items-center divide-x divide-border/70 overflow-x-auto overscroll-x-contain scroll-smooth pb-1.5 [-ms-overflow-style:none] [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-scrollbar]:hidden"
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          ref={scrollRef}
          role="region"
          tabIndex={0}
        >
          {overs.map((over) => (
            <div
              className="flex shrink-0 items-center gap-2 px-3 first:pl-0 last:pr-0"
              key={over.number}
            >
              <span
                className={`whitespace-nowrap text-xs font-medium ${
                  over.current ? "font-semibold text-foreground" : "text-muted-foreground"
                }`}
              >
                Over {over.number + 1}
              </span>
              <OverSlots
                ariaLabel={`${over.current ? "Current over" : `Over ${over.number + 1}`} deliveries`}
                over={over}
              />
              <span className="whitespace-nowrap text-xs font-semibold text-foreground tabular-nums">
                = {over.runs}
              </span>
            </div>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-linear-to-r from-card to-transparent"
        />
      </div>

      {scrollState.overflow && (
        <div aria-hidden="true" className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted/80">
          <div
            className="h-full rounded-full bg-muted-foreground/35 transition-[margin-left,width] duration-150"
            style={{
              width: `${scrollState.ratio * 100}%`,
              marginLeft: `${scrollState.left * 100}%`,
            }}
          />
        </div>
      )}
    </div>
  );
}
