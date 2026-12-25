import { useEffect, useMemo, useRef, useState } from "react";
import { buildScorecard, teamCode, type OverGroup, type ScorecardData } from "../lib/scorecard";
import type { BallItem, Scoreboard } from "../lib/types";
import { OverSlots } from "./over-strip";

function wickets(over: OverGroup) {
  return over.balls.filter((ball) => ball.isWicket).length;
}

export function MatchMomentum({
  board,
  balls,
  data,
  loading,
  error,
}: {
  loading: boolean;
  error: boolean;
  board: Scoreboard;
  balls: BallItem[];
  data: ScorecardData;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const innings = selected ?? board.currentInnings;
  const overs = useMemo(() => {
    const card = innings === board.currentInnings ? data : buildScorecard(board, balls, innings);
    return card.overs.filter((over) => over.balls.length > 0);
  }, [board, balls, data, innings]);
  return (
    <section
      aria-labelledby="momentum-heading"
      className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="momentum-heading" className="text-sm font-semibold tracking-tight">
          Match momentum
        </h2>
        <div className="flex rounded-xl bg-muted p-1">
          {board.innings.map((i) => (
            <button
              key={i.inningsNumber}
              type="button"
              aria-pressed={innings === i.inningsNumber}
              aria-label={i.battingTeam + " innings"}
              onClick={() =>
                setSelected(i.inningsNumber === board.currentInnings ? null : i.inningsNumber)
              }
              className="min-h-9 rounded-lg px-4 text-xs font-semibold text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              {teamCode(i.battingTeam)}
            </button>
          ))}
        </div>
      </div>
      {overs.length ? (
        <OverChart key={innings} overs={overs} limit={board.oversPerInnings} />
      ) : (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          {loading
            ? "Loading deliveries…"
            : error || board.status === "completed"
              ? "Delivery history unavailable."
              : "Momentum will appear after the first delivery."}
        </p>
      )}
    </section>
  );
}

function OverChart({ overs, limit }: { overs: OverGroup[]; limit: number }) {
  const [pinned, setPinned] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const last = overs[overs.length - 1]!;
  const active = overs.find((o) => o.number === pinned) ?? last;
  const ceiling = Math.max(12, Math.ceil(Math.max(...overs.map((o) => o.runs)) / 4) * 4);
  const count = Math.max(last.number + 1, limit);
  const recent = overs.slice(-5);
  const runs = recent.reduce((sum, o) => sum + o.runs, 0);
  const lost = recent.reduce((sum, o) => sum + wickets(o), 0);
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned === null)
      el.scrollLeft = (el.scrollWidth * (last.number + 1)) / count - el.clientWidth;
  }, [last.number, count, pinned]);
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-sky-500" />
          Runs per over <span className="ml-2 size-2.5 rounded-full bg-rose-500" />
          Wickets
        </div>
        <p>
          Overs {recent[0]!.number + 1}–{last.number + 1}{" "}
          <strong className="ml-1 text-foreground">
            {runs}/{lost}
          </strong>
        </p>
      </div>
      <div className="mt-3 flex text-[11px] tabular-nums text-muted-foreground">
        <div aria-hidden className="mt-6 flex h-36 w-7 shrink-0 flex-col justify-between">
          <span className="-translate-y-1/2">{ceiling}</span>
          <span>{ceiling / 2}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:thin]">
          <div
            className="relative grid pt-6 pb-7"
            style={{
              minWidth: count * 27,
              gridTemplateColumns: "repeat(" + count + ",minmax(0,1fr))",
            }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-6 flex h-36 items-center border-y"
            >
              <div className="w-full border-t border-dashed" />
            </div>
            {overs.map((over) => {
              const w = wickets(over);
              return (
                <button
                  type="button"
                  key={over.number}
                  style={{ gridColumn: over.number + 1 }}
                  aria-label={
                    "Over " +
                    (over.number + 1) +
                    ", " +
                    over.runs +
                    " runs, " +
                    w +
                    " wickets, " +
                    over.legalBalls +
                    " legal balls"
                  }
                  aria-pressed={active === over}
                  onClick={() => setPinned(active === over || over === last ? null : over.number)}
                  className="group relative flex h-36 items-end justify-center outline-offset-[-2px] hover:bg-muted/50 aria-pressed:bg-sky-500/5"
                >
                  <span
                    aria-hidden
                    style={{ height: (100 * over.runs) / ceiling + "%" }}
                    className="relative min-h-0.5 w-2/3 max-w-8 rounded-t bg-sky-500/65 motion-safe:transition-[height] group-aria-pressed:bg-sky-600 dark:group-aria-pressed:bg-sky-400"
                  >
                    {w > 0 && (
                      <span className="absolute bottom-full left-1/2 mb-1 grid size-4 -translate-x-1/2 place-items-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                        {w}
                      </span>
                    )}
                  </span>
                  <span
                    aria-hidden
                    className="absolute top-full mt-1.5 group-aria-pressed:font-bold group-aria-pressed:text-foreground"
                  >
                    {over.number + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-muted/60 p-3">
        <div className="text-sm">
          <strong>Over {active.number + 1}</strong>
          <span className="ml-3 text-muted-foreground">
            {active.runs} runs · {wickets(active)} wkts
          </span>
        </div>
        <OverSlots over={active} ariaLabel="Deliveries in selected over" />
        {pinned !== null && (
          <button
            type="button"
            className="ml-auto min-h-9 text-xs font-semibold text-primary"
            onClick={() => setPinned(null)}
          >
            Latest over
          </button>
        )}
      </div>
    </>
  );
}
