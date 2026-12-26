import { ChevronRight } from "lucide-react";
import { teamCode, type ScorecardData } from "../lib/scorecard";
import type { Scoreboard } from "../lib/types";
import { OverCarousel } from "./over-strip";

export function LiveBoard({
  board,
  data,
  banner,
  event,
}: {
  board: Scoreboard;
  data: ScorecardData;
  banner: string | null;
  event: string;
}) {
  const current = board.current;
  if (!current) return null;
  const { matchInfo: info, winProbability: win, lastWicket, partnership } = data;
  const batters = data.batting.filter((b) => b.status === "batting");
  const bowler = data.bowling.find((b) => b.current) ?? data.bowling[0];
  const batting = current.battingCode || teamCode(current.battingTeam);
  const maiden = data.lastOver?.runs === 0 && data.lastOver.balls.at(-1)?.id === data.lastBall?.id;
  return (
    <section
      id="live"
      aria-label="Live score"
      className="min-w-0 scroll-mt-32 divide-y overflow-hidden rounded-2xl border bg-card text-xs tabular-nums shadow-sm sm:text-sm"
    >
      <header className="bg-linear-to-br from-slate-950 via-slate-900 to-cyan-950 px-4 py-3 text-white sm:px-6 sm:py-5">
        <h1 className="sr-only sm:not-sr-only sm:flex flex-wrap items-center gap-x-2 font-medium text-slate-300">
          <span className="flex items-center gap-1.5 font-semibold text-teal-300">
            <span className="size-1.5 rounded-full bg-teal-300" />
            LIVE
          </span>
          {board.title}
        </h1>
        <div className="mb-3 sm:mt-3 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-center divide-x divide-white/20">
          <div>
            <p className="flex items-center gap-2">
              <strong className="text-base">{batting}</strong>
              <span className="text-slate-300">Innings {current.inningsNumber}</span>
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <strong className="text-3xl tracking-tight sm:text-5xl">
                {current.totalRuns}/{current.totalWickets}
              </strong>
              <span className="text-slate-300">{current.overs} ov</span>
            </div>
          </div>
          <div className="px-1 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-300">
              Last ball
            </p>
            <p
              role="status"
              className="mt-1 text-lg font-bold leading-tight text-amber-300 sm:text-2xl"
            >
              {maiden && !data.lastBall?.isWicket ? "Maiden over" : event}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-slate-300">
          <span>
            CRR <strong className="text-white">{info.crr.toFixed(2)}</strong>
          </span>
          {info.rrr !== null && (
            <span>
              RRR <strong className="text-white">{info.rrr.toFixed(2)}</strong>
            </span>
          )}
          <span>
            {info.target !== null ? "Target " + info.target : board.oversPerInnings + " overs"}
          </span>
        </div>
      </header>
      {banner && <p className="bg-muted/40 px-3 py-2 text-center font-medium">{banner}</p>}
      <div className="px-3 pt-3 sm:px-5">
        <OverCarousel overs={data.overs} />
        <a
          href="#commentary"
          className="flex min-h-11 items-center justify-center gap-1 font-semibold text-sky-700 dark:text-sky-300"
        >
          Ball-by-ball commentary <ChevronRight aria-hidden className="size-4" />
        </a>
      </div>
      {win && (
        <div className="px-3 py-3 sm:px-5">
          <div className="flex justify-between gap-1 font-semibold">
            <span>
              {batting} {win.battingPercent}%
            </span>
            <span className="font-normal text-muted-foreground">Win probability</span>
            <span>
              {teamCode(win.bowlingTeam)} {win.bowlingPercent}%
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-amber-400">
            <div
              className="h-full bg-sky-500 transition-[width]"
              style={{ width: win.battingPercent + "%" }}
            />
          </div>
        </div>
      )}
      {batters.length > 0 && (
        <table
          aria-label="Batters at the crease"
          className="w-full text-right [&_tr>*]:px-1.5 [&_tr>*]:py-2 [&_tr>*:first-child]:pl-3 [&_tr>*:first-child]:text-left [&_tr>*:last-child]:pr-3"
        >
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th>Batter</th>
              <th>R (B)</th>
              <th>4s</th>
              <th>6s</th>
              <th>SR</th>
            </tr>
          </thead>
          <tbody>
            {batters.map((b) => (
              <tr key={b.name}>
                <th className="font-medium">
                  {b.name}
                  {b.onStrike && (
                    <span aria-label="on strike" className="text-sky-600">
                      {" "}
                      *
                    </span>
                  )}
                </th>
                <td className="whitespace-nowrap">
                  <strong>{b.runs}</strong> ({b.balls})
                </td>
                <td>{b.fours}</td>
                <td>{b.sixes}</td>
                <td>{b.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!!batters.length && (
        <div className="flex flex-wrap justify-between gap-1 px-3 py-2 text-muted-foreground">
          <span>
            Stand {partnership.runs} ({partnership.balls})
          </span>
          {lastWicket && (
            <span>
              Last wicket · {lastWicket.player} at {lastWicket.score}/{lastWicket.wickets}
            </span>
          )}
        </div>
      )}
      {bowler && (
        <table
          aria-label="Current bowler"
          className="w-full text-right [&_tr>*]:px-2 [&_tr>*]:py-2 [&_tr>*:first-child]:pl-3 [&_tr>*:first-child]:text-left [&_tr>*:last-child]:pr-3"
        >
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th>Bowler</th>
              <th>W–R</th>
              <th>Overs</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th className="font-medium">{bowler.name}</th>
              <td>
                {bowler.wickets}–{bowler.runsConceded}
              </td>
              <td>{bowler.overs}</td>
              <td>{bowler.economy.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      )}
    </section>
  );
}
