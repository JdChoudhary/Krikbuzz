import Link from "next/link";
import { ArrowUpRight, Play, LoaderCircle, Radio } from "lucide-react";
import { useScoreboard, useBalls, useMatchStream } from "~/hooks/api/matches";
export function SimulatePanel({
  onSimulate,
  pending,
  result,
  error,
}: {
  onSimulate: () => Promise<void>;
  pending: boolean;
  result: string | null;
  error: string | null;
}) {
  const { scoreboard: board, isLoading, refetch } = useScoreboard("demo");
  const feed = useBalls("demo", board?.cycleStart);
  const online = useMatchStream("demo", board?.cycleStart, feed.ready);
  const score = board?.current;
  return (
    <section
      aria-label="Demo match simulator"
      className="relative isolate overflow-hidden rounded-2xl bg-slate-950 text-white shadow-sm"
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute top-1 -right-[54px] -z-10 h-[100px] w-auto sm:top-4 sm:right-[9%] sm:h-[126px] lg:top-0 lg:right-[18%] lg:h-40"
        viewBox="0 0 480 160"
        fill="none"
      >
        <defs>
          <radialGradient id="glow">
            <stop stopColor="#166889" />
            <stop offset="1" stopColor="#0b223a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ball" cx="30%" cy="20%" r="85%">
            <stop stopColor="#ff977a" />
            <stop offset=".42" stopColor="#ef394a" />
            <stop offset=".85" stopColor="#a2092c" />
            <stop offset="1" stopColor="#5d1127" />
          </radialGradient>
        </defs>
        <ellipse cx="290" cy="80" rx="195" ry="80" fill="url(#glow)" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={"M0 " + (120 + i * 8) + " Q250 " + (145 - i * 4) + " 440 " + (-30 + i * 3)}
            stroke="#7dd3fc"
            strokeOpacity=".18"
          />
        ))}
        <g transform="translate(302 80) rotate(36)">
          <circle r="49" fill="url(#ball)" />
          {[-5, -2, 2, 5].map((n) => (
            <path
              key={n}
              d={"M" + n + " -48 Q" + (n + 31) + " 0 " + n + " 48"}
              stroke="#ffebc7"
              strokeWidth="1.7"
              strokeDasharray="3 2"
            />
          ))}
        </g>
      </svg>
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sky-200">
            <Radio aria-hidden size={16} />
            Demo match{" "}
            <span className="ml-1 rounded-md bg-white/10 px-2 py-1 tracking-normal text-white">
              {!online ? "Offline" : (board?.status ?? (isLoading ? "Loading" : "Unavailable"))}
            </span>
          </div>
          <h2 className="mt-3 max-w-[calc(100%-5rem)] break-words text-lg font-semibold tracking-tight sm:max-w-64 lg:max-w-md">
            {board?.title.split(" — ")[0] ?? "Match simulator"}
          </h2>
          {score ? (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 tabular-nums">
              <strong className="text-3xl tracking-tight">
                {score.totalRuns}/{score.totalWickets}
              </strong>
              <span className="text-sm text-slate-200">
                {score.battingTeam} · {score.overs} ov
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-200">
              {isLoading
                ? "Fetching score…"
                : board
                  ? "Waiting for the first delivery."
                  : "Score unavailable."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 sm:flex-col sm:pt-3">
          <button
            disabled={pending || !online}
            onClick={async () => {
              await onSimulate();
              void refetch();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-lime-300 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-lime-200 disabled:opacity-60"
          >
            {pending ? (
              <LoaderCircle className="animate-spin" size={16} aria-hidden />
            ) : (
              <Play fill="currentColor" aria-hidden size={15} />
            )}
            {pending ? "Simulating…" : "Simulate ball"}
          </button>
          <Link
            href="/matches/demo"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-white hover:underline"
          >
            View match <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
      </div>
      {(error || result) && (
        <p
          role={error ? "alert" : "status"}
          className="border-t border-white/15 bg-slate-950/90 px-5 py-3 text-sm sm:px-7"
        >
          {error || result}
        </p>
      )}
    </section>
  );
}
