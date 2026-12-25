"use client";

import { ChartNoAxesCombined, Radio, Trophy, Users } from "lucide-react";

import { useBalls, useMatchStream, useScoreboard } from "~/hooks/api/matches";

function StatCard({
  icon,
  label,
  value,
  hint,
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
        >
          {icon}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-2">
        <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
        {badge}
      </div>
      <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function DashboardStats({
  totalUsers,
  loadingUsers,
  filtered,
}: {
  totalUsers: number;
  loadingUsers: boolean;
  filtered: boolean;
}) {
  const { scoreboard, isLoading, isError } = useScoreboard("demo");
  const feed = useBalls("demo", scoreboard?.cycleStart);
  const online = useMatchStream("demo", scoreboard?.cycleStart, feed.ready);
  const current = scoreboard?.current;

  const matchStatus = isError
    ? "Unavailable"
    : isLoading
      ? "Loading"
      : scoreboard?.status
        ? scoreboard.status.charAt(0).toUpperCase() + scoreboard.status.slice(1)
        : "Unavailable";
  const statusDot =
    matchStatus === "Live"
      ? "bg-emerald-500"
      : matchStatus === "Upcoming"
        ? "bg-amber-500"
        : matchStatus === "Completed"
          ? "bg-sky-500"
          : "bg-muted-foreground/40";

  return (
    <section aria-label="Dashboard status" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <span aria-hidden="true" className={"size-1.5 rounded-full " + statusDot} />
            {online ? "Online" : "Offline"}
          </span>
        }
        hint={scoreboard?.title ?? "Demo match"}
        icon={<Radio className="size-4" />}
        label="Demo match"
        value={matchStatus}
      />
      <StatCard
        hint={
          current
            ? `${current.battingTeam} · ${current.overs} overs`
            : scoreboard
              ? "Waiting for the first delivery"
              : "Score unavailable"
        }
        icon={<Trophy className="size-4" />}
        label="Live score"
        value={current ? `${current.totalRuns}/${current.totalWickets}` : "—"}
      />
      <StatCard
        hint="Current innings run rate"
        icon={<ChartNoAxesCombined className="size-4" />}
        label="Run rate"
        value={current ? current.runRate.toFixed(2) : "—"}
      />
      <StatCard
        hint={filtered ? "Matching the current filter" : "Registered accounts"}
        icon={<Users className="size-4" />}
        label="Accounts"
        value={loadingUsers ? "…" : totalUsers.toLocaleString()}
      />
    </section>
  );
}
