"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { TopNav } from "~/feature/home/components/top-nav";
import { useHealth } from "~/hooks/api/health";
import { useMatches, useScoreboard } from "~/hooks/api/matches";
import { useSeries } from "~/hooks/api/stats";
import { getMatchResult, teamCode } from "~/feature/match-centre/lib/scorecard";
import { matchFormatLabel } from "~/feature/match-centre/lib/format";
import type { MatchSummary } from "~/feature/match-centre/lib/types";

const DEMO_TEAMS = {
  India: { code: "IND", logo: "https://cdn.sportmonks.com/images/cricket/teams/10/10.png" },
  Australia: { code: "AUS", logo: "https://cdn.sportmonks.com/images/cricket/teams/4/36.png" },
};

function teamBrand(match: MatchSummary, team: string) {
  const brand =
    match.providerInfo?.[team === match.homeTeam ? "home" : "away"] ??
    (team === "India" || team === "Australia" ? DEMO_TEAMS[team] : undefined);
  return { code: brand?.code ?? teamCode(team), logo: brand?.logo ?? null };
}

function TeamLogo({ logo, code }: { logo: string | null; code: string }) {
  const [failed, setFailed] = useState(false);
  if (!logo || failed) {
    return (
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-foreground"
      >
        {code.slice(0, 3)}
      </span>
    );
  }
  return (
    <Image
      unoptimized
      src={logo}
      width={36}
      height={36}
      alt=""
      className="size-9 shrink-0 rounded-full object-contain"
      onError={() => setFailed(true)}
    />
  );
}

function inferMatchFormat(match: MatchSummary, seriesFormat?: string) {
  if (seriesFormat && seriesFormat !== "other") return seriesFormat;
  if (match.oversPerInnings >= 50) return "odi";
  if (match.totalInnings > 2) return "test";
  return "t20";
}

function ScheduleRow({
  match,
  seriesName,
}: {
  match: MatchSummary;
  seriesName?: string;
}) {
  const live = match.status === "live";
  const completed = match.status === "completed";
  const { scoreboard } = useScoreboard(live || completed ? match.id : "");
  const home = teamBrand(match, match.homeTeam);
  const away = teamBrand(match, match.awayTeam);
  const homeInn = scoreboard?.innings.find((i) => i.battingTeam === match.homeTeam);
  const awayInn = scoreboard?.innings.find((i) => i.battingTeam === match.awayTeam);
  const result = getMatchResult(scoreboard);

  const timeLabel = match.startedAt
    ? new Date(match.startedAt).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : "TBD";

  const subtitle = [
    seriesName || matchFormatLabel(match.oversPerInnings) || null,
    match.venue,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/matches/${encodeURIComponent(match.id)}`}
      className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-4 transition-colors hover:bg-muted/40 sm:gap-6 sm:px-6"
    >
      {/* Left team */}
      <div className="flex min-w-0 items-center gap-3">
        <TeamLogo logo={home.logo} code={home.code} />
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${live || completed ? "text-muted-foreground text-xs uppercase" : "text-foreground"}`}>
            {live || completed ? home.code : match.homeTeam}
          </p>
          {homeInn && (
            <p className="text-sm font-bold tabular-nums text-foreground">
              {homeInn.totalRuns}/{homeInn.totalWickets}{" "}
              <span className="text-xs font-normal text-muted-foreground">{homeInn.overs}</span>
            </p>
          )}
        </div>
      </div>

      {/* Center status / start time */}
      <div className="min-w-28 text-center sm:min-w-44">
        {live ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400">
            <span className="size-1.5 rounded-full bg-current" />
            Live
          </span>
        ) : completed ? (
          <p className="text-xs font-semibold text-primary">
            {result?.text ?? "Completed"}
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold tabular-nums text-foreground sm:text-base">
              {timeLabel}
            </p>
            {subtitle && (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>
            )}
          </>
        )}
      </div>

      {/* Right team */}
      <div className="flex min-w-0 items-center justify-end gap-3 text-right">
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${live || completed ? "text-muted-foreground text-xs uppercase" : "text-foreground"}`}>
            {live || completed ? away.code : match.awayTeam}
          </p>
          {awayInn && (
            <p className="text-sm font-bold tabular-nums text-foreground">
              {awayInn.totalRuns}/{awayInn.totalWickets}{" "}
              <span className="text-xs font-normal text-muted-foreground">{awayInn.overs}</span>
            </p>
          )}
        </div>
        <TeamLogo logo={away.logo} code={away.code} />
      </div>
    </Link>
  );
}

export function ScheduleView() {
  const health = useHealth();
  const matchesQuery = useMatches();
  const seriesQuery = useSeries();

  const [teamFilter, setTeamFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");

  const apiStatus = health.isLoading
    ? "checking"
    : health.isError || health.status !== "ok"
      ? "offline"
      : "online";

  const seriesMap = useMemo(
    () => new Map((seriesQuery.data ?? []).map((s) => [s.id, s])),
    [seriesQuery.data],
  );

  const allMatches = matchesQuery.matches;

  const teams = useMemo(() => {
    const set = new Set<string>();
    for (const m of allMatches) {
      set.add(m.homeTeam);
      set.add(m.awayTeam);
    }
    return [...set].sort();
  }, [allMatches]);

  const seriesOptions = useMemo(
    () => (seriesQuery.data ?? []).filter((s) => s.matchCount > 0),
    [seriesQuery.data],
  );

  const filtered = useMemo(() => {
    return allMatches.filter((m) => {
      if (teamFilter !== "all" && m.homeTeam !== teamFilter && m.awayTeam !== teamFilter) {
        return false;
      }
      if (seriesFilter !== "all" && m.seriesId !== seriesFilter) {
        return false;
      }
      if (formatFilter !== "all") {
        const sFormat = m.seriesId ? seriesMap.get(m.seriesId)?.format : undefined;
        const mFormat = inferMatchFormat(m, sFormat);
        if (mFormat !== formatFilter && !(formatFilter === "t20" && mFormat === "t20i")) {
          return false;
        }
      }
      return true;
    });
  }, [allMatches, teamFilter, formatFilter, seriesFilter, seriesMap]);

  const grouped = useMemo(() => {
    const groups = new Map<string, { label: string; sortKey: number; items: MatchSummary[] }>();
    for (const m of filtered) {
      const date = m.startedAt ? new Date(m.startedAt) : null;
      const valid = date && !Number.isNaN(date.getTime()) ? date : null;
      const key =
        m.status === "live"
          ? "live"
          : valid
            ? valid.toISOString().slice(0, 10)
            : "tbd";
      const label =
        key === "live"
          ? new Date().toLocaleDateString(undefined, {
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : valid
            ? valid.toLocaleDateString(undefined, {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "Date to be confirmed";
      const sortKey = key === "live" ? 0 : valid ? valid.getTime() : Number.MAX_SAFE_INTEGER;
      const existing = groups.get(key);
      if (existing) existing.items.push(m);
      else groups.set(key, { label, sortKey, items: [m] });
    }
    return [...groups.values()].sort((a, b) => a.sortKey - b.sortKey);
  }, [filtered]);

  return (
    <div className="min-h-svh bg-muted/30 text-foreground">
      <TopNav apiStatus={apiStatus} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
          {/* Left: Grouped Schedule & Fixtures */}
          <div className="min-w-0 space-y-6">
            <h1 className="text-2xl font-bold tracking-tight">Cricket Schedule &amp; Fixtures</h1>

            {matchesQuery.isLoading ? (
              <div className="space-y-3" role="status" aria-label="Loading schedule">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-2xl bg-card" />
                ))}
              </div>
            ) : grouped.length === 0 ? (
              <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
                <CalendarDays aria-hidden className="mx-auto size-7 text-muted-foreground/70" />
                <p className="mt-3 text-sm font-semibold">No fixtures match your filters</p>
                <button
                  type="button"
                  onClick={() => {
                    setTeamFilter("all");
                    setFormatFilter("all");
                    setSeriesFilter("all");
                  }}
                  className="mt-3 text-xs font-semibold text-primary underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              grouped.map((group) => (
                <section key={group.label} className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-foreground">{group.label}</h2>
                  <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card shadow-xs">
                    {group.items.map((match) => (
                      <ScheduleRow
                        key={match.id}
                        match={match}
                        seriesName={
                          match.seriesId ? seriesMap.get(match.seriesId)?.name : undefined
                        }
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>

          {/* Right: Filter Fixtures sidebar */}
          <aside className="rounded-2xl border bg-card p-5 shadow-xs lg:sticky lg:top-20">
            <h2 className="text-sm font-semibold">Filter Fixtures</h2>
            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                <span>Team</span>
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-primary focus:border-primary focus:outline-none"
                >
                  <option value="all">All Teams</option>
                  {teams.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                <span>Format</span>
                <select
                  value={formatFilter}
                  onChange={(e) => setFormatFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-primary focus:border-primary focus:outline-none"
                >
                  <option value="all">All Formats</option>
                  <option value="t20i">T20I</option>
                  <option value="t20">T20</option>
                  <option value="odi">ODI</option>
                  <option value="test">Test</option>
                </select>
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                <span>Series Type</span>
                <select
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-primary focus:border-primary focus:outline-none"
                >
                  <option value="all">All Series</option>
                  {seriesOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
