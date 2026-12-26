import Image from "next/image";
import Link from "next/link";
import { BookMarked, Check, ChevronDown, ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEffect, useRef, useState } from "react";
import { useMatchStream, useScoreboard } from "~/hooks/api/matches";
import { useSeries } from "~/hooks/api/stats";
import type { MatchSummary } from "~/feature/match-centre/lib/types";
import { teamCode, getMatchResult } from "~/feature/match-centre/lib/scorecard";
import { matchFormatLabel } from "~/feature/match-centre/lib/format";

// The demo has no imported fixture, so use the same Sportmonks team identities.
const demoTeams = {
  India: { code: "IND", logo: "https://cdn.sportmonks.com/images/cricket/teams/10/10.png" },
  Australia: { code: "AUS", logo: "https://cdn.sportmonks.com/images/cricket/teams/4/36.png" },
};
function identity(match: MatchSummary, team: string) {
  const brand =
    match.providerInfo?.[team === match.homeTeam ? "home" : "away"] ??
    (team === "India" || team === "Australia" ? demoTeams[team] : undefined);
  return { code: brand?.code ?? teamCode(team), logo: brand?.logo };
}

function Badge({ logo, code }: { logo?: string | null; code: string }) {
  const [failed, setFailed] = useState<string>();
  if (!logo || logo === failed)
    return (
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold"
      >
        {code[0]}
      </span>
    );
  return (
    <Image
      unoptimized
      src={logo}
      width={28}
      height={28}
      alt=""
      className="size-7 shrink-0 object-contain"
      onError={() => setFailed(logo)}
    />
  );
}

function MatchCard({ match }: { match: MatchSummary }) {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { rootMargin: "0px 120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const upcoming = match.status === "upcoming",
    live = match.status === "live";
  const { scoreboard, isError } = useScoreboard(visible && !upcoming ? match.id : "");
  useMatchStream(match.id, scoreboard?.cycleStart, visible && live && match.id.startsWith("sm-"));
  const current = scoreboard?.current;
  const result = getMatchResult(scoreboard);
  const winner = result?.winnerTeam;
  const detail =
    winner && result?.text.startsWith(winner + " won")
      ? result.text
          .slice(winner.length + 4)
          .replace(/\s*\(with [^)]* remaining\)/i, "")
          .trim()
      : null;
  const date = match.startedAt
    ? new Date(match.startedAt).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  const note = upcoming
    ? (date ?? "Start time to be confirmed")
    : !scoreboard
      ? isError
        ? "Score unavailable"
        : "Loading score…"
      : live && current
        ? current.targetRuns !== null
          ? current.battingTeam +
            " need " +
            Math.max(0, current.targetRuns - current.totalRuns) +
            " from " +
            Math.max(0, match.oversPerInnings * 6 - current.legalBalls) +
            " balls"
          : current.battingTeam + " batting first"
        : match.status === "completed"
          ? date
          : null;
  return (
    <li ref={ref} className="min-w-0 shrink-0 snap-start" style={{ width: "min(84vw, 370px)" }}>
      <Link
        prefetch={false}
        href={"/matches/" + encodeURIComponent(match.id)}
        className="flex h-full flex-col rounded-2xl border border-border/60 bg-card p-4 shadow-xs transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-sm focus-visible:-outline-offset-2 sm:p-5"
      >
        <p className="truncate text-xs text-muted-foreground">
          {matchFormatLabel(match.oversPerInnings)} · {match.venue || match.title}
        </p>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_30%] items-center gap-2">
          <div className="space-y-3">
            {[match.homeTeam, match.awayTeam].map((team) => {
              const brand = identity(match, team);
              const inning = scoreboard?.innings.find((i) => i.battingTeam === team);
              const batting = live && current?.battingTeam === team;
              return (
                <div
                  key={team}
                  className="flex min-h-8 items-center gap-1.5 text-sm sm:gap-2 sm:text-base"
                >
                  <Badge {...brand} />
                  <span title={team} aria-label={team} className="font-medium">
                    {brand.code}
                  </span>
                  {inning ? (
                    <>
                      <strong className={batting ? "text-primary" : "font-semibold"}>
                        {inning.totalRuns}-{inning.totalWickets}
                      </strong>
                      <span className="text-xs tabular-nums sm:text-sm">{inning.overs}</span>
                      {batting && (
                        <svg
                          role="img"
                          aria-label="Batting"
                          viewBox="0 0 16 16"
                          className="size-4 shrink-0 text-amber-500"
                        >
                          <path d="M1 12l8-8 3 3-8 8z" fill="currentColor" />
                          <path d="M10 6l5-5" stroke="currentColor" strokeWidth="2" />
                        </svg>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {match.status === "completed"
                        ? scoreboard
                          ? "Did not bat"
                          : "—"
                        : upcoming || scoreboard
                          ? "Yet to bat"
                          : "—"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex min-h-16 flex-col items-center justify-center border-l pl-2 text-center text-sm font-medium sm:text-base">
            {live ? (
              <span className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <span className="size-1.5 rounded-full bg-current ring-4 ring-red-500/10" />
                Live
              </span>
            ) : (
              <>
                <span className="text-primary">
                  {upcoming
                    ? "Upcoming"
                    : winner
                      ? identity(match, winner).code + " won"
                      : (result?.text ?? "Final")}
                </span>
                {detail && <span className="mt-1 text-xs">{detail}</span>}
              </>
            )}
          </div>
        </div>
        <p className="mt-auto min-h-5 truncate pt-3 text-xs font-medium text-amber-800 dark:text-amber-300 sm:text-sm">
          {note}
        </p>
      </Link>
    </li>
  );
}

const options = { all: "Top Matches", completed: "Results", upcoming: "Upcoming" };
type Filter = keyof typeof options | "live";

function formatRelative(date: Date | string | null | undefined) {
  if (!date) return null;
  const ms = Date.now() - new Date(date).getTime();
  if (Number.isNaN(ms)) return null;
  if (ms < 60_000) return "just now";
  if (ms < 3600_000) return `${Math.floor(ms / 60_000)}m ago`;
  if (ms < 86400_000) return `${Math.floor(ms / 3600_000)}h ago`;
  return `${Math.floor(ms / 86400_000)}d ago`;
}

function seriesTint(name: string) {
  const tones = [
    "from-rose-600 to-amber-600",
    "from-sky-600 to-indigo-700",
    "from-emerald-600 to-teal-700",
    "from-violet-600 to-fuchsia-700",
    "from-amber-600 to-orange-700",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return tones[Math.abs(hash) % tones.length]!;
}

function SeriesBadge({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!logoUrl || failed) {
    const letters = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
    return (
      <span
        aria-hidden
        className={`grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-[11px] font-bold tracking-tight text-white shadow-xs ${seriesTint(name)}`}
      >
        {letters || "CR"}
      </span>
    );
  }
  return (
    <Image
      unoptimized
      src={logoUrl}
      width={32}
      height={32}
      alt=""
      className="size-8 shrink-0 rounded-lg border border-border/50 bg-background object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export function TopMatches({ matches }: { matches: MatchSummary[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const seriesQuery = useSeries();
  const seriesList = (seriesQuery.data ?? []).filter((s) => s.matchCount > 0);
  const selectedSeries = selectedSeriesId
    ? seriesList.find((s) => s.id === selectedSeriesId) ?? null
    : null;
  const baseMatches = selectedSeriesId
    ? matches.filter((m) => m.seriesId === selectedSeriesId)
    : matches;
  const live = baseMatches.filter((m) => m.status === "live");
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    function measure() {
      if (!node) return;
      const start = node.scrollLeft <= 1;
      const end = node.scrollLeft + node.clientWidth >= node.scrollWidth - 1;
      setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, [filter, baseMatches.length, live.length]);
  function move(direction: number) {
    const node = rail.current;
    if (!node?.firstElementChild) return;
    node.scrollBy({
      left:
        direction *
        (node.firstElementChild.clientWidth + parseFloat(getComputedStyle(node).columnGap)),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const shown =
    filter === "all"
      ? [...live, ...baseMatches.filter((m) => m.status !== "live")]
      : baseMatches.filter((m) => m.status === filter);
  function choose(value: Filter) {
    rail.current?.scrollTo({ left: 0 });
    setFilter(value);
  }
  function chooseSeries(seriesId: string | null) {
    rail.current?.scrollTo({ left: 0 });
    setSelectedSeriesId(seriesId);
    setFilter("all");
    setMenuOpen(false);
  }
  const latestSyncMs = seriesList.reduce<number | null>((acc, item) => {
    if (!item.lastSyncedAt) return acc;
    const ms = new Date(item.lastSyncedAt).getTime();
    if (Number.isNaN(ms)) return acc;
    return acc === null || ms > acc ? ms : acc;
  }, null);
  const syncLabel = formatRelative(latestSyncMs === null ? null : new Date(latestSyncMs));
  const tab = "inline-flex min-h-11 items-center border-b-2 text-sm font-medium ";
  const active = "border-primary text-foreground",
    idle = "border-transparent text-muted-foreground hover:text-foreground";
  return (
    <section id="top-matches" aria-label="Match schedule" className="mb-5 min-w-0 sm:mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger
              aria-label="Filter by series or category"
              className={
                tab +
                "h-11 gap-1.5 border-b-2 px-0 text-sm font-semibold " +
                (filter === "live" ? idle : active)
              }
            >
              <span className="max-w-44 truncate">
                {selectedSeries ? selectedSeries.name : options[filter === "live" ? "all" : filter]}
              </span>
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 rounded-2xl p-2 shadow-xl">
              <div className="flex flex-col gap-0.5" role="menu" aria-label="Series and categories">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={!selectedSeriesId && filter === "all"}
                  onClick={() => chooseSeries(null)}
                  className={
                    "flex min-h-11 items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted " +
                    (!selectedSeriesId && filter === "all"
                      ? "font-semibold text-primary"
                      : "font-medium text-foreground")
                  }
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                    <Trophy aria-hidden className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">Top Matches</span>
                  {!selectedSeriesId && filter === "all" && (
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check aria-hidden className="size-3" />
                    </span>
                  )}
                </button>
                {seriesList.length > 0 && <div className="my-1 border-t border-border/60" />}
                <div className="max-h-72 overflow-y-auto">
                  {seriesList.map((s) => {
                    const isCurrent = selectedSeriesId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isCurrent}
                        onClick={() => chooseSeries(s.id)}
                        className={
                          "flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted " +
                          (isCurrent ? "bg-muted/80 font-semibold text-primary" : "font-medium")
                        }
                      >
                        <SeriesBadge logoUrl={s.logoUrl} name={s.name} />
                        <span className="min-w-0 flex-1 truncate">
                          {s.name}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            ({s.matchCount})
                          </span>
                        </span>
                        {s.liveCount > 0 && (
                          <span
                            aria-label={`${s.liveCount} live`}
                            className="size-1.5 shrink-0 rounded-full bg-red-500"
                          />
                        )}
                        {isCurrent && (
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                            <Check aria-hidden className="size-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="my-1 border-t border-border/60" />
                <div className="flex gap-1 px-1 pb-0.5">
                  {(["completed", "upcoming"] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        choose(key);
                        setMenuOpen(false);
                      }}
                      className={
                        "flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors " +
                        (filter === key
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground")
                      }
                    >
                      {options[key]}
                    </button>
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <button
            aria-pressed={filter === "live"}
            className={tab + (filter === "live" ? active : idle)}
            onClick={() => choose(filter === "live" ? "all" : "live")}
            type="button"
          >
            <span aria-hidden="true" className="mr-1.5 size-1.5 rounded-full bg-red-500" />
            Live ({live.length})
          </button>
          {syncLabel && (
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Updated {syncLabel}
            </span>
          )}
        </div>
        <div className="flex items-center">
          <Link
            href="/schedule"
            className="mr-2 hidden text-xs font-semibold text-primary hover:underline sm:inline-flex"
          >
            Cricket Schedule ›
          </Link>
          <a
            href="/offline-scorecards.html"
            aria-label="Saved scorecards"
            title="Saved scorecards"
            className="inline-flex size-10 items-center justify-center gap-2 text-sm font-medium text-primary hover:underline sm:mr-3 sm:w-auto"
          >
            <BookMarked aria-hidden className="size-4" />
            <span className="hidden sm:inline">Saved scorecards</span>
          </a>
          {shown.length > 1 && !(edges.start && edges.end) && (
            <div className="flex items-center">
              {[-1, 1].map((direction) => {
                const back = direction < 0;
                const Icon = back ? ChevronLeft : ChevronRight;
                return (
                  <button
                    key={direction}
                    type="button"
                    aria-label={back ? "Previous match" : "Next match"}
                    aria-controls="match-rail"
                    disabled={back ? edges.start : edges.end}
                    onClick={() => move(direction)}
                    className="grid size-10 place-items-center rounded-full text-muted-foreground enabled:hover:bg-card enabled:hover:text-primary disabled:opacity-30 sm:size-11"
                  >
                    <Icon size={19} aria-hidden />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {shown.length ? (
        <ul
          id="match-rail"
          ref={rail}
          aria-label="Match scores"
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {shown.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground" role="status">
          {filter === "live"
            ? "No matches are live right now."
            : filter === "completed"
              ? "No results yet."
              : "No upcoming matches scheduled."}{" "}
          <button onClick={() => choose("all")} className="font-semibold text-primary underline">
            Show all matches
          </button>
        </p>
      )}
    </section>
  );
}
