"use client";

import { CalendarDays, CloudSun, Droplets, MapPin, Shield, Umbrella } from "lucide-react";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import { buildMatchPreview, type PlayerRole } from "../lib/pre-match";
import { matchFormatLabel } from "../lib/format";
import { teamCode } from "../lib/scorecard";
import type { Scoreboard } from "../lib/types";

const ROLE_ORDER: PlayerRole[] = ["Batter", "Wicketkeeper", "All-rounder", "Bowler"];

function FormChip({ result }: { result: "W" | "L" | "D" }) {
  return (
    <span
      aria-label={result === "W" ? "Win" : result === "L" ? "Loss" : "Draw"}
      className={cn(
        "grid size-6 place-items-center rounded-md text-[10px] font-bold text-white",
        result === "W" && "bg-emerald-500",
        result === "L" && "bg-red-500",
        result === "D" && "bg-muted-foreground",
      )}
    >
      {result}
    </span>
  );
}

function DetailCard({
  title,
  icon,
  children,
  className,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 shadow-sm sm:p-5", className)}>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function PreviewTag() {
  return (
    <span className="rounded-full border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
      Demo preview
    </span>
  );
}

export function PreMatchView({
  scoreboard,
  homeTeam,
  awayTeam,
  venue,
  startLabel,
}: {
  scoreboard: Scoreboard;
  homeTeam: string;
  awayTeam: string;
  venue: string | null;
  startLabel?: string | null;
}) {
  const preview = useMemo(
    () => buildMatchPreview(homeTeam, awayTeam),
    [homeTeam, awayTeam],
  );
  const [activeTeam, setActiveTeam] = useState<"home" | "away">("home");
  const active = activeTeam === "home" ? preview.home : preview.away;
  const activeName = activeTeam === "home" ? homeTeam : awayTeam;
  const [part, setPart] = useState<"all" | "pace" | "spin">("all");

  return (
    <div className="flex flex-col gap-4 sm:gap-6" id="match-info">
      <section
        aria-labelledby="pre-match-title"
        className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950 text-zinc-50 shadow-xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse at top, black, transparent 78%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-sky-500/15 blur-3xl"
        />

        <div className="relative p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-400">
              {scoreboard.title} · {matchFormatLabel(scoreboard.oversPerInnings)}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300 ring-1 ring-inset ring-amber-400/25">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-400" />
              {scoreboard.status === "completed" ? "Completed" : "Not started"}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:mt-8 sm:gap-6">
            <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-50 text-[11px] font-bold tracking-tight text-zinc-950 sm:size-12 sm:text-xs"
              >
                {teamCode(homeTeam)}
              </span>
              <h1
                className="min-w-0 text-base font-semibold leading-tight tracking-tight text-zinc-50 sm:text-2xl"
                id="pre-match-title"
              >
                {homeTeam}
              </h1>
            </div>

            <div className="text-center">
              <p className="text-lg font-semibold leading-tight tracking-tight text-amber-300 sm:text-2xl">
                {scoreboard.status === "completed" ? "Match ended" : "Yet to begin"}
              </p>
              {startLabel && (
                <p className="mt-1 text-[11px] text-zinc-400 sm:text-xs">{startLabel}</p>
              )}
            </div>

            <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row-reverse sm:text-right">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-[11px] font-bold tracking-tight text-zinc-200 sm:size-12 sm:text-xs"
              >
                {teamCode(awayTeam)}
              </span>
              <h2 className="min-w-0 text-base font-semibold leading-tight tracking-tight text-zinc-50 sm:text-2xl">
                {awayTeam}
              </h2>
            </div>
          </div>

          {venue && (
            <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-zinc-400 sm:text-sm">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              {venue}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
          <DetailCard
            icon={<CalendarDays aria-hidden="true" className="size-4 text-sky-500" />}
            title="Match info"
          >
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Format
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {matchFormatLabel(scoreboard.oversPerInnings)} · {scoreboard.totalInnings} innings
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Venue
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">{venue ?? "To be confirmed"}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Start
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {startLabel ?? "Scheduled time to be confirmed"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Toss
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">Not yet done</dd>
              </div>
            </dl>
          </DetailCard>

          <DetailCard
            icon={<Shield aria-hidden="true" className="size-4 text-sky-500" />}
            title="Team form"
          >
            <div className="mt-1 flex justify-end">
              <PreviewTag />
            </div>
            <ul className="mt-2 flex flex-col divide-y divide-border/70">
              {[
                { name: homeTeam, form: preview.home.form },
                { name: awayTeam, form: preview.away.form },
              ].map((team) => (
                <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0" key={team.name}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[9px] font-bold text-foreground"
                    >
                      {teamCode(team.name)}
                    </span>
                    <span className="truncate text-sm font-medium text-foreground">{team.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1" aria-label="Last 5 matches">
                    {team.form.map((result, index) => (
                      <FormChip key={`${team.name}-${index}`} result={result} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted-foreground">Last 5 matches</p>
          </DetailCard>

          <DetailCard
            icon={<CloudSun aria-hidden="true" className="size-4 text-sky-500" />}
            title="Weather and pitch report"
          >
            <div className="mt-1 flex justify-end">
              <PreviewTag />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 min-[400px]:grid-cols-3">
              <div className="rounded-xl border bg-background/60 px-3 py-2.5">
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Weather
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {preview.weather.temperatureC}°C
                </p>
                <p className="text-[11px] text-muted-foreground">{preview.weather.condition}</p>
              </div>
              <div className="rounded-xl border bg-background/60 px-3 py-2.5">
                <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  <Droplets aria-hidden="true" className="size-3" />
                  Humidity
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {preview.weather.humidityPercent}%
                </p>
              </div>
              <div className="rounded-xl border bg-background/60 px-3 py-2.5">
                <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  <Umbrella aria-hidden="true" className="size-3" />
                  Rain
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {preview.weather.rainChancePercent}%
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border bg-background p-0.5">
                  {(["all", "pace", "spin"] as const).map((item) => (
                    <button
                      aria-pressed={part === item}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                        part === item
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      key={item}
                      onClick={() => setPart(item)}
                      type="button"
                    >
                      {item === "all" ? "Overall" : item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Pace {preview.pitch.pacePercent}%
                  </span>
                  <span className="text-red-600 dark:text-red-400">
                    Spin {preview.pitch.spinPercent}%
                  </span>
                </div>
                <div
                  aria-label={`Pitch share: pace ${preview.pitch.pacePercent} percent, spin ${preview.pitch.spinPercent} percent`}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={preview.pitch.pacePercent}
                  className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                >
                  <div
                    className={cn(
                      "h-full bg-emerald-500 transition-[width] duration-300",
                      part === "spin" && "opacity-30",
                    )}
                    style={{ width: `${preview.pitch.pacePercent}%` }}
                  />
                  <div
                    className={cn(
                      "h-full bg-red-500 transition-[width] duration-300",
                      part === "pace" && "opacity-30",
                    )}
                    style={{ width: `${preview.pitch.spinPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {preview.pitch.note}
                </p>
              </div>
            </div>
          </DetailCard>
        </div>

        <DetailCard
          icon={<Shield aria-hidden="true" className="size-4 text-sky-500" />}
          title="Squads"
        >
          <div className="mt-1 flex justify-end">
            <PreviewTag />
          </div>
          <div
            aria-label="Choose squad"
            className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1"
            role="group"
          >
            {(["home", "away"] as const).map((side) => (
              <button
                aria-pressed={activeTeam === side}
                className={cn(
                  "min-h-9 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  activeTeam === side
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={side}
                onClick={() => setActiveTeam(side)}
                type="button"
              >
                {side === "home" ? homeTeam : awayTeam}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-3">
            {ROLE_ORDER.map((role) => {
              const players = active.squad.filter((player) => player.role === role);
              if (players.length === 0) return null;
              return (
                <div key={role}>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {role === "All-rounder" ? "All-rounders" : role === "Wicketkeeper" ? "Wicketkeepers" : `${role}s`}
                  </h4>
                  <ul className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {players.map((player) => (
                      <li
                        className="flex min-w-0 items-center gap-2 rounded-lg border bg-background/60 px-2 py-1.5"
                        key={player.name}
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[9px] font-bold text-foreground"
                        >
                          {player.name
                            .split(/\s+/)
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                          {player.name}
                          {player.captain && <span className="ml-1 text-[10px] text-amber-600 dark:text-amber-400">(C)</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <p className="sr-only">Showing squad for {activeName}</p>
        </DetailCard>
      </div>
    </div>
  );
}
