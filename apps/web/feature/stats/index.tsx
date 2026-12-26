"use client";

import Image from "next/image";
import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  usePlayerStats,
  type StatsFormat,
  type StatsSortBy,
} from "~/hooks/api/stats";
import { TopNav } from "~/feature/home/components/top-nav";
import { useHealth } from "~/hooks/api/health";

const FORMATS: Array<{ value: StatsFormat; label: string }> = [
  { value: "all", label: "All Formats" },
  { value: "t20i", label: "T20I" },
  { value: "t20", label: "T20" },
  { value: "odi", label: "ODI" },
  { value: "test", label: "Test" },
];

const METRICS: Array<{ value: StatsSortBy; label: string; title: string }> = [
  { value: "runs", label: "Most Runs", title: "Most Runs" },
  { value: "wickets", label: "Most Wickets", title: "Most Wickets" },
  { value: "strikeRate", label: "Best Strike Rate", title: "Best Strike Rate" },
  { value: "battingAverage", label: "Best Average", title: "Best Batting Average" },
  { value: "economy", label: "Best Economy", title: "Best Economy" },
];

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function teamShort(country: string | null) {
  if (!country) return "—";
  const words = country.trim().split(/\s+/);
  if (words.length >= 2) return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase();
  return country.slice(0, 3).toUpperCase();
}

function avatarTone(name: string) {
  const tones = [
    "from-sky-500 to-indigo-700",
    "from-rose-500 to-pink-700",
    "from-emerald-500 to-teal-700",
    "from-amber-500 to-orange-700",
    "from-violet-500 to-purple-700",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return tones[Math.abs(hash) % tones.length]!;
}

function PlayerAvatar({
  name,
  imageUrl,
  size = "sm",
}: {
  name: string;
  imageUrl: string | null;
  size?: "sm" | "lg" | "xl";
}) {
  const [failed, setFailed] = useState(false);
  const dims =
    size === "xl"
      ? "size-20 text-xl ring-4 ring-amber-400/50 sm:size-24 sm:text-2xl"
      : size === "lg"
        ? "size-16 text-lg ring-2 ring-white/25 sm:size-20 sm:text-xl"
        : "size-8 text-[11px]";

  if (imageUrl && !failed) {
    return (
      <Image
        unoptimized
        src={imageUrl}
        width={size === "sm" ? 32 : 96}
        height={size === "sm" ? 32 : 96}
        alt=""
        onError={() => setFailed(true)}
        className={`${dims} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`${dims} grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${avatarTone(name)}`}
    >
      {initialsOf(name)}
    </span>
  );
}

function primaryStatValue(
  player: {
    runs: number;
    wickets: number;
    strikeRate: number;
    battingAverage: number;
    economy: number;
  },
  sortBy: StatsSortBy,
) {
  if (sortBy === "wickets") return String(player.wickets);
  if (sortBy === "strikeRate") return player.strikeRate.toFixed(2);
  if (sortBy === "battingAverage") return player.battingAverage.toFixed(2);
  if (sortBy === "economy") return player.economy.toFixed(2);
  return String(player.runs);
}

function formatUpdated(value: Date | string | null | undefined) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function StatsDashboard() {
  const health = useHealth();
  const [format, setFormat] = useState<StatsFormat>("all");
  const [sortBy, setSortBy] = useState<StatsSortBy>("runs");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const stats = usePlayerStats({
    format,
    sortBy,
    search: search.trim() || undefined,
    limit: 100,
  });

  const apiStatus = health.isLoading
    ? "checking"
    : health.isError || health.status !== "ok"
      ? "offline"
      : "online";

  const rows = stats.data?.players ?? [];
  const top3 = rows.slice(0, 3);
  const podiumOrder =
    top3.length === 3 ? [top3[1]!, top3[0]!, top3[2]!] : top3;
  const metric = METRICS.find((m) => m.value === sortBy) ?? METRICS[0]!;
  const formatLabel = FORMATS.find((f) => f.value === format)?.label ?? "All Formats";
  const isBowling = sortBy === "wickets" || sortBy === "economy";
  const updatedText = formatUpdated(stats.data?.lastUpdatedAt);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <TopNav apiStatus={apiStatus} />

      {/* Dark CREX-style Stats Hero Banner with Podium */}
      <section className="relative overflow-hidden bg-[#0b0d10] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(234,179,8,0.16),transparent_45%),radial-gradient(circle_at_15%_80%,rgba(59,130,246,0.18),transparent_45%)]"
        />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-10">
          <div className="border-l-4 border-amber-400 pl-4 sm:pl-5">
            <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-4xl">
              {metric.title} {format === "all" ? "" : `in ${formatLabel}`}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-sky-400/50 bg-white/5 px-4 text-sm font-medium text-sky-300 transition-colors hover:bg-sky-400/10"
              >
                <SlidersHorizontal aria-hidden className="size-4" />
                Apply Filters
              </button>
              {updatedText && (
                <span className="text-xs text-white/60">Updated {updatedText}</span>
              )}
            </div>
          </div>

          {/* Top 3 Podium */}
          {podiumOrder.length > 0 && (
            <div className="flex items-end justify-center gap-4 pt-2 sm:gap-7 lg:justify-end">
              {podiumOrder.map((player) => {
                const isFirst = player.playerId === top3[0]?.playerId;
                return (
                  <div
                    key={player.playerId}
                    className={`flex flex-col items-center text-center ${isFirst ? "pb-3" : ""}`}
                  >
                    <p className="max-w-28 truncate text-[11px] font-semibold uppercase tracking-wide text-white/80 sm:text-xs">
                      {player.name}
                    </p>
                    <p
                      className={`mt-0.5 font-bold leading-none tabular-nums ${
                        isFirst ? "text-3xl text-amber-300 sm:text-4xl" : "text-2xl text-white sm:text-3xl"
                      }`}
                    >
                      {primaryStatValue(player, sortBy)}
                    </p>
                    <div className="mt-3">
                      <PlayerAvatar
                        name={player.name}
                        imageUrl={player.imageUrl}
                        size={isFirst ? "xl" : "lg"}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Collapsible Filter Bar */}
        {filtersOpen && (
          <div className="relative border-t border-white/10 bg-black/50 backdrop-blur">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Format">
                {FORMATS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFormat(f.value)}
                    className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      format === f.value
                        ? "border-amber-400 bg-amber-400 text-black"
                        : "border-white/20 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-white/50"
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search player…"
                    className="h-9 w-48 rounded-lg border border-white/20 bg-white/10 pl-8 pr-3 text-sm text-white placeholder:text-white/50 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Statistic"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as StatsSortBy)}
                  className="h-9 rounded-lg border border-white/20 bg-zinc-900 px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {METRICS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Close filters"
                  className="grid size-9 place-items-center rounded-lg border border-white/20 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Clean Full-Width Stats Table */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        {stats.isLoading ? (
          <div className="space-y-3" role="status" aria-label="Loading stats">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
            <p className="text-base font-semibold">No player stats available yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Stats update monthly and will appear here as soon as match records are loaded.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-card shadow-xs">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="py-3.5 pl-4 pr-2 w-14">No.</th>
                  <th className="py-3.5 pr-3">Player</th>
                  <th className="px-3 py-3.5">Team</th>
                  {isBowling ? (
                    <>
                      <th
                        className={`px-3 py-3.5 text-right ${sortBy === "wickets" ? "font-semibold text-primary" : ""}`}
                      >
                        Wkts
                      </th>
                      <th className="px-3 py-3.5 text-right">Mat</th>
                      <th className="px-3 py-3.5 text-right">Overs</th>
                      <th className="px-3 py-3.5 text-right">Runs</th>
                      <th className="px-3 py-3.5 text-right">Best</th>
                      <th
                        className={`px-3 py-3.5 text-right ${sortBy === "economy" ? "font-semibold text-primary" : ""}`}
                      >
                        Econ
                      </th>
                      <th className="py-3.5 pl-3 pr-4 text-right">5W</th>
                    </>
                  ) : (
                    <>
                      <th
                        className={`px-3 py-3.5 text-right ${sortBy === "runs" ? "font-semibold text-primary" : ""}`}
                      >
                        Runs
                      </th>
                      <th className="px-3 py-3.5 text-right">Mat</th>
                      <th className="px-3 py-3.5 text-right">Inns</th>
                      <th className="px-3 py-3.5 text-right">HS</th>
                      <th
                        className={`px-3 py-3.5 text-right ${sortBy === "battingAverage" ? "font-semibold text-primary" : ""}`}
                      >
                        Avg
                      </th>
                      <th
                        className={`px-3 py-3.5 text-right ${sortBy === "strikeRate" ? "font-semibold text-primary" : ""}`}
                      >
                        SR
                      </th>
                      <th className="px-3 py-3.5 text-right">100</th>
                      <th className="px-3 py-3.5 text-right">50</th>
                      <th className="px-3 py-3.5 text-right">4s</th>
                      <th className="py-3.5 pl-3 pr-4 text-right">6s</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 tabular-nums">
                {rows.map((p, idx) => (
                  <tr
                    key={`${p.playerId}-${p.format}-${p.source}`}
                    className="transition-colors hover:bg-muted/35"
                  >
                    <td className="py-3.5 pl-4 pr-2 font-medium text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar name={p.name} imageUrl={p.imageUrl} />
                        <span className="font-semibold text-foreground">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-muted-foreground">
                      {teamShort(p.country)}
                    </td>
                    {isBowling ? (
                      <>
                        <td className="px-3 py-3.5 text-right font-semibold">{p.wickets}</td>
                        <td className="px-3 py-3.5 text-right">{p.matchesCount}</td>
                        <td className="px-3 py-3.5 text-right">
                          {Math.floor(p.ballsBowled / 6)}.{p.ballsBowled % 6}
                        </td>
                        <td className="px-3 py-3.5 text-right">{p.runsConceded}</td>
                        <td className="px-3 py-3.5 text-right">{p.bestBowling ?? "—"}</td>
                        <td className="px-3 py-3.5 text-right">{p.economy.toFixed(2)}</td>
                        <td className="py-3.5 pl-3 pr-4 text-right">{p.fiveWickets}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-3 py-3.5 text-right font-semibold">{p.runs}</td>
                        <td className="px-3 py-3.5 text-right">{p.matchesCount}</td>
                        <td className="px-3 py-3.5 text-right">{p.inningsBatted}</td>
                        <td className="px-3 py-3.5 text-right">{p.highScore}</td>
                        <td className="px-3 py-3.5 text-right">{p.battingAverage.toFixed(2)}</td>
                        <td className="px-3 py-3.5 text-right">{p.strikeRate.toFixed(2)}</td>
                        <td className="px-3 py-3.5 text-right">{p.hundreds}</td>
                        <td className="px-3 py-3.5 text-right">{p.fifties}</td>
                        <td className="px-3 py-3.5 text-right">{p.fours}</td>
                        <td className="py-3.5 pl-3 pr-4 text-right">{p.sixes}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
