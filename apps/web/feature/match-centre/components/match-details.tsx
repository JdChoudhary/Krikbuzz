import { matchFormatLabel } from "../lib/format";
import { buildScorecard, getMatchResult, teamCode, type ScorecardData } from "../lib/scorecard";
import type { BallItem, MatchSummary, Scoreboard } from "../lib/types";

export function ScoreStrip({ board, data }: { board: Scoreboard; data: ScorecardData }) {
  const { crr, rrr, runsRequired, ballsRemaining } = data.matchInfo;
  return (
    <a
      href="#live"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950 px-5 py-4 text-white tabular-nums"
    >
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {board.innings.map((i) => (
          <div key={i.inningsNumber} className="flex items-baseline gap-2">
            <span className="text-xs font-bold text-sky-300">{i.battingCode ?? teamCode(i.battingTeam)}</span>
            <strong className="text-xl">
              {i.totalRuns}-{i.totalWickets}
            </strong>
            <span className="text-xs text-slate-300">({i.overs})</span>
          </div>
        ))}
      </div>
      <div className="text-sm font-medium">
        {board.status === "completed" ? (
          (getMatchResult(board)?.text ?? "Match complete")
        ) : (
          <>
            {runsRequired !== null && ballsRemaining !== null && (
              <p>
                {board.current?.battingTeam} need {runsRequired} from {ballsRemaining} balls
              </p>
            )}
            <p className="text-xs text-sky-200">
              CRR {crr.toFixed(2)} {rrr !== null && <> · RRR {rrr.toFixed(2)}</>}
            </p>
          </>
        )}
      </div>
    </a>
  );
}

function Facts({ rows }: { rows: [string, string | null | undefined][] }) {
  return (
    <dl className="divide-y px-5 text-sm">
      {rows.map(
        ([label, value]) =>
          value && (
            <div key={label} className="flex justify-between gap-3 py-3">
              <dt className="shrink-0 text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

function date(value?: string | Date | null) {
  return value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }) + " IST"
    : null;
}

export function MatchDetails({ board, match }: { board: Scoreboard; match?: MatchSummary }) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <header className="border-b bg-muted/40 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Match info · {board.status}
        </p>
        <h2 className="mt-1 text-lg font-semibold">{board.title}</h2>
      </header>
      <Facts
        rows={[
          ["Teams", match && match.homeTeam + " vs " + match.awayTeam],
          ["Format", matchFormatLabel(board.oversPerInnings)],
          ["Venue", match?.venue],
          [board.status === "upcoming" ? "Scheduled" : "Started", date(match?.startedAt)],
          ["Finished", board.status === "completed" ? date(match?.completedAt) : null],
          ["Batting first", board.innings.find((i) => i.inningsNumber === 1)?.battingTeam],
          ["Result", getMatchResult(board)?.text],
        ]}
      />
    </section>
  );
}

export function InningsHighlights({ board, balls }: { board: Scoreboard; balls: BallItem[] }) {
  if (!balls.length) return null;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Innings highlights</h2>
        <a className="text-sm font-semibold text-primary hover:underline" href="#commentary">
          Ball by ball →
        </a>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {board.innings.map((i) => {
          const card = buildScorecard(board, balls, i.inningsNumber);
          const bat = [...card.batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
          const bowl = [...card.bowling].sort(
            (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded,
          )[0];
          const best = [...card.overs].sort((a, b) => b.runs - a.runs)[0];
          return (
            <article key={i.inningsNumber} className="rounded-2xl border bg-card shadow-sm">
              <h3 className="flex justify-between gap-3 border-b px-5 py-4 font-semibold">
                {i.battingTeam}
                <span>
                  {i.totalRuns}/{i.totalWickets}
                </span>
              </h3>
              <Facts
                rows={[
                  ["Top scorer", bat && bat.name + " · " + bat.runs + " (" + bat.balls + ")"],
                  [
                    "Best bowling",
                    bowl && bowl.name + " · " + bowl.wickets + "/" + bowl.runsConceded,
                  ],
                  [
                    "Biggest over",
                    best && "Over " + (best.number + 1) + " · " + best.runs + " runs",
                  ],
                ]}
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}
