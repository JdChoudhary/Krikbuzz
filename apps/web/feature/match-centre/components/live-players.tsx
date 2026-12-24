import { cn } from "@/lib/utils";

import { LiveName } from "./live-name";

export interface BatterLine {
  name: string;
  runs: number;
  balls: number;
  onStrike?: boolean;
}

export interface BowlerLine {
  name: string;
  wickets: number;
  runsConceded: number;
  overs: string;
}

/**
 * Compact "who is batting and bowling" card. Batters are listed with a dot on
 * the striker and the bowler shows wickets/runs and overs.
 */
export function BattersBowling({
  batters,
  bowler,
  partnership,
  tone = "default",
  className,
}: {
  batters: BatterLine[];
  bowler: BowlerLine | null;
  partnership?: { runs: number; balls: number; durationMinutes: number } | null;
  tone?: "default" | "dark";
  className?: string;
}) {
  if (batters.length === 0 && !bowler) return null;

  const dark = tone === "dark";
  const labelClass = cn(
    "text-[10px] font-semibold uppercase tracking-wider",
    dark ? "text-zinc-500" : "text-muted-foreground",
  );
  const nameClass = cn("min-w-0 flex-1 truncate font-medium", dark ? "text-zinc-100" : "text-foreground");
  const scoreClass = cn(
    "shrink-0 text-sm font-semibold tabular-nums",
    dark ? "text-zinc-100" : "text-foreground",
  );
  const mutedClass = cn("font-normal", dark ? "text-zinc-400" : "text-muted-foreground");

  return (
    <section
      aria-label="Batters and bowler"
      className={cn(
        "rounded-xl border p-3 sm:p-3.5",
        dark ? "border-white/10 bg-white/[0.03]" : "border-border bg-background/70",
        className,
      )}
    >
      {batters.length > 0 && (
        <>
          <h3 className={labelClass}>Batters</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {batters.map((batter) => (
              <li className="flex items-center gap-2" key={batter.name}>
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    batter.onStrike
                      ? dark
                        ? "bg-sky-400"
                        : "bg-sky-500"
                      : dark
                        ? "bg-white/25"
                        : "bg-muted-foreground/35",
                  )}
                />
                <LiveName className={cn(nameClass, "text-sm")} value={batter.name} />
                {batter.onStrike && <span className="sr-only">on strike</span>}
                <span className={scoreClass}>
                  {batter.runs} <span className={mutedClass}>({batter.balls})</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {partnership && (
        <p
          className={cn(
            "mt-2 border-t pt-2 text-xs",
            dark ? "border-white/10 text-zinc-400" : "border-border/70 text-muted-foreground",
          )}
        >
          P&apos;ship:{" "}
          <span className={cn("font-semibold tabular-nums", dark ? "text-zinc-100" : "text-foreground")}>
            {partnership.runs} ({partnership.balls})
          </span>{" "}
          <span className="tabular-nums">
            · {partnership.durationMinutes < 1 ? "<1" : Math.round(partnership.durationMinutes)} min
          </span>
        </p>
      )}

      {bowler && (
        <div
          className={cn(
            "border-t",
            batters.length > 0 ? "mt-2.5 pt-2.5" : "",
            dark ? "border-white/10" : "border-border/70",
            batters.length === 0 && "mt-0 border-t-0 pt-0",
          )}
        >
          <h3 className={labelClass}>Bowling</h3>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                "size-3.5 shrink-0 rounded-full",
                dark ? "bg-sky-400" : "bg-sky-500",
              )}
            />
            <LiveName className={cn(nameClass, "text-sm")} value={bowler.name} />
            <span className={scoreClass}>
              {bowler.wickets}/{bowler.runsConceded}{" "}
              <span className={mutedClass}>· {bowler.overs}</span>
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
