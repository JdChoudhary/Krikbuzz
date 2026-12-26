import type { Scoreboard } from "../lib/types";

function rateColumnLabel(rate: number, index: number): string {
  if (index === 0) return `${rate.toFixed(2)}*`;
  return rate.toFixed(2);
}

export function ProjectedScore({ scoreboard }: { scoreboard: Scoreboard }) {
  const current = scoreboard.current;
  const hasRate = Boolean(current && scoreboard.status === "live" && current.legalBalls > 0);
  const baseRate = hasRate && current ? current.runRate : 0;
  const rates = [baseRate, Math.max(0, baseRate - 0.25), baseRate + 0.25, baseRate + 0.5];

  const milestones: number[] = [];
  for (let over = 5; over <= scoreboard.oversPerInnings; over += 5) milestones.push(over);
  if (milestones.length === 0 || milestones[milestones.length - 1] !== scoreboard.oversPerInnings) {
    milestones.push(scoreboard.oversPerInnings);
  }

  return (
    <section
      aria-labelledby="projected-score-heading"
      className="flex h-full flex-col rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h2 className="text-sm font-semibold tracking-tight" id="projected-score-heading">
          Projected score
        </h2>
        <span className="text-xs text-muted-foreground">* Current run rate</span>
      </div>

      {hasRate ? (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[260px] border-collapse text-xs">
              <caption className="sr-only">
                Projected score by over milestone at current and nearby run rates
              </caption>
              <thead>
                <tr className="bg-muted/50 text-[11px] text-muted-foreground">
                  <th className="rounded-l-lg px-2 py-2 text-left font-medium" scope="col">
                    Run Rate
                  </th>
                  {rates.map((rate, index) => (
                    <th
                      className="px-2 py-2 text-right font-medium tabular-nums last:rounded-r-lg"
                      key={index}
                      scope="col"
                    >
                      {rateColumnLabel(rate, index)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {milestones.map((over) => {
                  const done = current ? current.legalBalls >= over * 6 : false;
                  return (
                    <tr className={done ? "text-muted-foreground" : "text-foreground"} key={over}>
                      <th
                        className="border-t border-border/50 px-2 py-2 text-left font-medium"
                        scope="row"
                      >
                        {over} Overs
                      </th>
                      {rates.map((rate, index) => (
                        <td
                          className={`border-t border-border/50 px-2 py-2 text-right tabular-nums ${
                            index === 0 ? "font-semibold" : ""
                          }`}
                          key={index}
                        >
                          {Math.round(rate * over)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">
            * current run rate ({baseRate.toFixed(2)}). Other columns use ±0.25 and +0.50 run rate.
            Projection is a guide, not a promise.
          </p>
        </>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed px-3.5 py-4 text-xs text-muted-foreground">
          Projected score appears after the first ball when the match is live.
        </p>
      )}
    </section>
  );
}
