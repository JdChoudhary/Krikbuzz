"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, Info } from "lucide-react";

import {
  buildScorecard,
  type BattingRow,
  type BowlingRow,
  type FallOfWicket,
  type PartnershipBreak,
  type ScorecardData,
} from "../lib/scorecard";
import { didNotBatPlayers } from "../lib/pre-match";
import { cn } from "@/lib/utils";
import type { BallItem, Scoreboard } from "../lib/types";
import { OverSlots } from "./over-strip";

function BatIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="m15 4 5 5-9.5 9.5a2.1 2.1 0 0 1-3 0l-2-2a2.1 2.1 0 0 1 0-3L15 4Z" />
      <path d="m6.5 15.5-3 3" />
    </svg>
  );
}

function BallIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="8.5" />
      <path d="M5 9c2.5 1.5 5.2 2.2 7 9M19 15c-2.5-1.5-5.2-2.2-7-9" />
    </svg>
  );
}

function ExpandButton({
  expanded,
  label,
  controls,
  onToggle,
}: {
  expanded: boolean;
  label: string;
  controls: string;
  onToggle: () => void;
}) {
  return (
    <button
      aria-controls={controls}
      aria-expanded={expanded}
      aria-label={`${expanded ? "Hide" : "Show"} extra stats for ${label}`}
      className="grid min-h-11 min-w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
      onClick={onToggle}
      type="button"
    >
      <ChevronDown
        aria-hidden="true"
        className={`size-4 transition-transform duration-200 ${expanded ? "rotate-180 text-sky-600 dark:text-sky-400" : ""}`}
      />
    </button>
  );
}

function DetailChip({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/50 px-2 py-1.5">
      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-xs font-semibold text-foreground tabular-nums">{value}</dd>
    </div>
  );
}

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3
      className="text-sm font-bold uppercase tracking-wide text-foreground sm:text-base"
      id={id}
    >
      {children}
    </h3>
  );
}

function InningsTabs({
  scoreboard,
  activeInnings,
  onSelect,
}: {
  scoreboard: Scoreboard;
  activeInnings: number;
  onSelect: (inningsNumber: number) => void;
}) {
  const innings = [...scoreboard.innings].sort(
    (a, b) => a.inningsNumber - b.inningsNumber,
  );
  if (innings.length === 0) return null;
  return (
    <div
      aria-label="Innings"
      className="flex gap-2 overflow-x-auto px-4 pt-4 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="tablist"
    >
      {innings.map((inningsRow) => {
        const active = inningsRow.inningsNumber === activeInnings;
        const code = inningsRow.battingTeam
          .replace(/[^A-Za-z]/g, "")
          .slice(0, 3)
          .toUpperCase();
        return (
          <button
            aria-selected={active}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-lg border px-3 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 active:scale-[0.98] sm:text-sm",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background text-muted-foreground hover:text-foreground",
            )}
            key={inningsRow.inningsNumber}
            onClick={() => onSelect(inningsRow.inningsNumber)}
            role="tab"
            type="button"
          >
            {code} {inningsRow.totalRuns}-{inningsRow.totalWickets} ({inningsRow.overs})
          </button>
        );
      })}
    </div>
  );
}

function BattingTable({
  rows,
  expanded,
  onToggle,
  live,
}: {
  rows: BattingRow[];
  expanded: string | null;
  onToggle: (name: string) => void;
  live: boolean;
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border bg-background/40">
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">
          Batting scorecard: runs, balls, fours, sixes and strike rate
        </caption>
        <thead>
          <tr className="border-b border-border/70 bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground sm:text-[11px]">
            <th className="w-auto px-2 py-2.5 font-medium sm:px-4" scope="col">
              Batter
            </th>
            <th
              className="w-7 px-0.5 py-2.5 text-right font-medium sm:w-10 sm:px-2"
              scope="col"
            >
              R
            </th>
            <th
              className="w-7 px-0.5 py-2.5 text-right font-medium sm:w-10 sm:px-2"
              scope="col"
            >
              B
            </th>
            <th className="w-6 py-2.5 text-center font-medium sm:w-9" scope="col">
              4s
            </th>
            <th className="w-6 py-2.5 text-center font-medium sm:w-9" scope="col">
              6s
            </th>
            <th
              className="w-10 py-2.5 pr-1 text-right font-medium sm:w-14 sm:pr-2"
              scope="col"
            >
              SR
            </th>
            <th className="w-7 py-2.5 sm:w-10" scope="col">
              <span className="sr-only">Extra statistics</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-5 text-center text-xs text-muted-foreground" colSpan={7}>
                No batter data yet. The first ball will fill this scorecard.
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const detailId = `batter-extra-${index}`;
              const isExpanded = expanded === row.name;
              const notOut = !row.dismissal && row.status !== "dismissed";
              const statusText = row.dismissal
                ? row.dismissal
                : live && row.status === "batting"
                  ? row.onStrike
                    ? "on strike"
                    : "batting"
                  : notOut
                    ? "NOT OUT"
                    : "not out";
              return (
                <Fragment key={row.name}>
                  <tr
                    className={`border-b border-border/40 transition-colors last:border-b-0 hover:bg-muted/30 ${
                      live && row.onStrike ? "bg-sky-500/5 dark:bg-sky-400/10" : ""
                    }`}
                  >
                    <th className="min-w-0 px-2 py-3 text-left align-middle font-normal sm:px-4" scope="row">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {live && row.onStrike && (
                          <BatIcon className="size-3 shrink-0 text-sky-500" />
                        )}
                        <span
                          className={cn(
                            "truncate text-[11px] font-semibold sm:text-sm",
                            live && row.onStrike
                              ? "text-sky-700 dark:text-sky-400"
                              : !row.dismissal && !live
                                ? "text-sky-700 dark:text-sky-400"
                                : "text-foreground",
                          )}
                        >
                          {row.name}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 truncate text-[10px] sm:text-xs",
                          notOut && !live
                            ? "font-medium text-sky-700 dark:text-sky-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {statusText}
                      </p>
                    </th>
                    <td className="px-0.5 py-3 text-right text-[11px] font-semibold text-foreground tabular-nums sm:px-2 sm:text-sm">
                      {row.runs}
                    </td>
                    <td className="px-0.5 py-3 text-right text-[11px] text-muted-foreground tabular-nums sm:px-2 sm:text-sm">
                      {row.balls}
                    </td>
                    <td className="py-3 text-center text-[11px] text-muted-foreground tabular-nums sm:text-sm">
                      {row.fours}
                    </td>
                    <td className="py-3 text-center text-[11px] text-muted-foreground tabular-nums sm:text-sm">
                      {row.sixes}
                    </td>
                    <td className="py-3 pr-1 text-right text-[11px] text-foreground tabular-nums sm:pr-2 sm:text-sm">
                      {row.strikeRate.toFixed(2)}
                    </td>
                    <td className="py-1 text-center">
                      <ExpandButton
                        controls={detailId}
                        expanded={isExpanded}
                        label={row.name}
                        onToggle={() => onToggle(row.name)}
                      />
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="border-b border-border/40 bg-background/50 last:border-b-0">
                      <td className="px-2 py-2 sm:px-4" colSpan={7} id={detailId}>
                        <dl className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                          <DetailChip label="Dots" value={row.extra.dots} />
                          <DetailChip label="1s" value={row.extra.ones} />
                          <DetailChip label="2s" value={row.extra.twos} />
                          <DetailChip label="3s" value={row.extra.threes} />
                          <DetailChip label="Boundary runs" value={row.extra.boundaryRuns} />
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

function ExtrasAndTotal({ data }: { data: ScorecardData }) {
  const extras = data.extrasBreakdown;
  const meta = data.inningsMeta;
  return (
    <div className="mt-3 flex flex-col gap-1.5 rounded-xl border bg-background/40 px-3 py-2.5 text-[11px] sm:text-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium text-foreground">Extras</span>
        <span className="text-muted-foreground tabular-nums">
          {extras.total} (b {extras.byes}, lb {extras.legByes}, w {extras.wides}, nb{" "}
          {extras.noBalls}, p {extras.penalties})
        </span>
      </div>
      {meta && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/50 pt-1.5">
          <span className="font-semibold text-foreground">Total</span>
          <span className="font-semibold text-foreground tabular-nums">
            {meta.totalRuns}/{meta.totalWickets}{" "}
            <span className="font-normal text-muted-foreground">({meta.overs} Ov)</span>
          </span>
        </div>
      )}
    </div>
  );
}

function DidNotBatCard({
  battingTeam,
  battedNames,
}: {
  battingTeam: string;
  battedNames: string[];
}) {
  const rows = useMemo(
    () => didNotBatPlayers(battingTeam, battedNames),
    [battingTeam, battedNames],
  );
  if (!rows) return null;
  return (
    <aside
      aria-labelledby="did-not-bat-heading"
      className="rounded-xl border bg-background/40 p-3.5 sm:p-4"
    >
      <h4
        className="text-xs font-bold uppercase tracking-wide text-foreground"
        id="did-not-bat-heading"
      >
        Did not bat
      </h4>
      <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1">
        {rows.map((row) => {
          const initials = row.name
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <li className="flex min-w-0 items-center gap-2" key={row.name}>
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
              >
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-foreground sm:text-xs">
                  {row.name}
                </p>
                <p className="text-[10px] text-muted-foreground tabular-nums">
                  Avg: {row.average.toFixed(2)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[10px] text-muted-foreground">
        Preview data. Averages are demo values.
      </p>
    </aside>
  );
}

function BowlingTable({
  rows,
  expanded,
  onToggle,
}: {
  rows: BowlingRow[];
  expanded: string | null;
  onToggle: (name: string) => void;
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border bg-background/40">
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">
          Bowling scorecard: overs, maidens, runs, wickets and economy
        </caption>
        <thead>
          <tr className="border-b border-border/70 bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground sm:text-[11px]">
            <th className="w-auto px-2 py-2.5 font-medium sm:px-4" scope="col">
              Bowler
            </th>
            <th
              className="w-8 px-0.5 py-2.5 text-right font-medium sm:w-12 sm:px-2"
              scope="col"
            >
              O
            </th>
            <th className="w-6 py-2.5 text-center font-medium sm:w-10" scope="col">
              M
            </th>
            <th
              className="w-8 px-0.5 py-2.5 text-right font-medium sm:w-10 sm:px-2"
              scope="col"
            >
              R
            </th>
            <th className="w-5 py-2.5 text-center font-medium sm:w-8" scope="col">
              W
            </th>
            <th
              className="w-10 py-2.5 pr-1 text-right font-medium sm:w-12 sm:pr-2"
              scope="col"
            >
              ER
            </th>
            <th className="w-7 py-2.5 sm:w-10" scope="col">
              <span className="sr-only">Extra statistics</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-5 text-center text-xs text-muted-foreground" colSpan={7}>
                No bowling data yet. The first ball will fill this scorecard.
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const detailId = `bowler-extra-${index}`;
              const isExpanded = expanded === row.name;
              return (
                <Fragment key={row.name}>
                  <tr
                    className={`border-b border-border/40 transition-colors last:border-b-0 hover:bg-muted/30 ${
                      row.current ? "bg-sky-500/5 dark:bg-sky-400/10" : ""
                    }`}
                  >
                    <th className="min-w-0 px-2 py-3 text-left align-middle font-normal sm:px-4" scope="row">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {row.current && <BallIcon className="size-3 shrink-0 text-sky-500" />}
                        <span
                          className={cn(
                            "truncate text-[11px] font-semibold sm:text-sm",
                            row.current ? "text-sky-700 dark:text-sky-400" : "text-foreground",
                          )}
                        >
                          {row.name}
                        </span>
                      </div>
                      {row.current && (
                        <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-xs">
                          bowling now
                        </p>
                      )}
                    </th>
                    <td className="px-0.5 py-3 text-right text-[11px] font-semibold text-foreground tabular-nums sm:px-2 sm:text-sm">
                      {row.overs}
                    </td>
                    <td className="py-3 text-center text-[11px] text-muted-foreground tabular-nums sm:text-sm">
                      {row.maidens}
                    </td>
                    <td className="px-0.5 py-3 text-right text-[11px] text-foreground tabular-nums sm:px-2 sm:text-sm">
                      {row.runsConceded}
                    </td>
                    <td className="py-3 text-center text-[11px] font-semibold text-foreground tabular-nums sm:text-sm">
                      {row.wickets}
                    </td>
                    <td className="py-3 pr-1 text-right text-[11px] text-foreground tabular-nums sm:pr-2 sm:text-sm">
                      {row.economy.toFixed(2)}
                    </td>
                    <td className="py-1 text-center">
                      <ExpandButton
                        controls={detailId}
                        expanded={isExpanded}
                        label={row.name}
                        onToggle={() => onToggle(row.name)}
                      />
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="border-b border-border/40 bg-background/50 last:border-b-0">
                      <td className="px-2 py-2 sm:px-4" colSpan={7} id={detailId}>
                        <dl className="grid grid-cols-2 gap-1.5 min-[360px]:grid-cols-4">
                          <DetailChip label="Dot balls" value={row.extra.dots} />
                          <DetailChip label="Wides" value={row.extra.wides} />
                          <DetailChip label="No-balls" value={row.extra.noBalls} />
                          <DetailChip label="Legal balls" value={row.legalBalls} />
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

function FallOfWicketsTable({ rows }: { rows: FallOfWicket[] }) {
  if (rows.length === 0) {
    return (
      <p className="mt-3 rounded-xl border border-dashed px-3 py-4 text-xs text-muted-foreground">
        No wickets have fallen yet.
      </p>
    );
  }
  return (
    <div className="mt-3 overflow-hidden rounded-xl border bg-background/40">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Fall of wickets: batter, team score and over</caption>
        <thead>
          <tr className="border-b border-border/70 bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground sm:text-[11px]">
            <th className="px-3 py-2.5 font-medium sm:px-4" scope="col">
              Batter
            </th>
            <th className="w-20 px-2 py-2.5 text-right font-medium sm:w-24 sm:px-3" scope="col">
              Score
            </th>
            <th className="w-16 px-2 py-2.5 text-right font-medium sm:w-20 sm:px-3" scope="col">
              Overs
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr className="border-b border-border/40 last:border-b-0" key={row.seq}>
              <th className="min-w-0 px-3 py-3 text-left align-middle font-normal sm:px-4" scope="row">
                <p className="truncate text-[11px] font-medium text-foreground sm:text-sm">
                  {row.player}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-xs">
                  {row.dismissal}
                </p>
              </th>
              <td className="px-2 py-3 text-right text-[11px] font-semibold text-foreground tabular-nums sm:px-3 sm:text-sm">
                {row.score}-{row.wickets}
              </td>
              <td className="px-2 py-3 text-right text-[11px] text-muted-foreground tabular-nums sm:px-3 sm:text-sm">
                {row.overs}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PartnershipSplitBar({ row }: { row: PartnershipBreak }) {
  const total = row.runs;
  const share1 =
    total > 0 && row.batter1 ? (row.batter1.runs / total) * 100 : row.batter2 ? 50 : 100;
  const share2 = 100 - share1;
  const label = [row.batter1, row.batter2]
    .filter((batter): batter is NonNullable<typeof batter> => Boolean(batter))
    .map((batter) => `${batter.name} ${batter.runs} runs`)
    .join(", ");
  return (
    <div
      aria-label={`Partnership split: ${label || "no runs"}`}
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
      role="img"
    >
      {total > 0 ? (
        <>
          <div className="h-full bg-emerald-500" style={{ width: `${share1}%` }} />
          <div className="h-full bg-rose-500" style={{ width: `${share2}%` }} />
        </>
      ) : (
        <div className="h-full w-full bg-muted-foreground/30" />
      )}
    </div>
  );
}

function PartnershipList({
  rows,
  live,
  currentSummary,
}: {
  rows: PartnershipBreak[];
  live: boolean;
  currentSummary: string | null;
}) {
  if (rows.length === 0) {
    return (
      <p className="mt-3 rounded-xl border border-dashed px-3 py-4 text-xs text-muted-foreground">
        Partnership details appear when two batters are at the crease.
      </p>
    );
  }
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
        <span>Batter 1</span>
        <span>Batter 2</span>
      </div>
      <ul className="mt-1 divide-y divide-border/60">
        {rows.map((row) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_minmax(92px,1.1fr)_minmax(0,1fr)] items-start gap-2 py-3 sm:gap-4"
            key={row.key}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                {row.batter1?.name ?? "—"}
              </p>
              {row.batter1 && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                  {row.batter1.runs}{" "}
                  <span className="text-muted-foreground/80">({row.batter1.balls})</span>
                </p>
              )}
            </div>
            <div className="flex flex-col items-center gap-1.5 pt-0.5">
              <p className="text-xs font-semibold text-amber-700 tabular-nums dark:text-amber-400 sm:text-sm">
                {row.runs}{" "}
                <span className="font-normal text-muted-foreground">({row.balls})</span>
              </p>
              <PartnershipSplitBar row={row} />
              {row.unbroken && (
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  unbroken
                </span>
              )}
            </div>
            <div className="min-w-0 text-right">
              <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                {row.batter2?.name ?? "—"}
              </p>
              {row.batter2 && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                  {row.batter2.runs}{" "}
                  <span className="text-muted-foreground/80">({row.batter2.balls})</span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {live && currentSummary && (
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">{currentSummary}</p>
      )}
    </div>
  );
}

function InfoCard({
  label,
  value,
  accent = false,
  muted = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="rounded-xl border bg-background/50 px-3 py-2.5">
      <dt className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd
        className={`mt-0.5 text-sm font-semibold tabular-nums sm:text-base ${
          accent
            ? "text-sky-600 dark:text-sky-400"
            : muted
              ? "text-muted-foreground"
              : "text-foreground"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export function LiveScorecard({
  offline = false,
  scoreboard,
  data,
  balls,
  loading = false,
  error = null,
}: {
  offline?: boolean;
  scoreboard: Scoreboard;
  data: ScorecardData;
  balls: BallItem[];
  loading?: boolean;
  error?: string | null;
}) {
  const [expandedBatter, setExpandedBatter] = useState<string | null>(null);
  const [expandedBowler, setExpandedBowler] = useState<string | null>(null);
  const [selectedInnings, setSelectedInnings] = useState<number | null>(null);

  const isCompleted = scoreboard.status === "completed";
  const inningsList = useMemo(
    () =>
      [...scoreboard.innings].sort((a, b) => a.inningsNumber - b.inningsNumber),
    [scoreboard.innings],
  );
  const activeInnings =
    selectedInnings !== null &&
    inningsList.some((innings) => innings.inningsNumber === selectedInnings)
      ? selectedInnings
      : scoreboard.currentInnings;
  const inningsData = useMemo(
    () =>
      activeInnings === scoreboard.currentInnings
        ? data
        : buildScorecard(scoreboard, balls, activeInnings),
    [activeInnings, balls, data, scoreboard],
  );
  const current = scoreboard.current;
  const meta = inningsData.inningsMeta;
  const live = scoreboard.status === "live";
  const battedNames = useMemo(
    () => inningsData.batting.map((row) => row.name),
    [inningsData.batting],
  );

  if (isCompleted && scoreboard.providerInfo) {
    const info = scoreboard.providerInfo;
    return (
      <section aria-label="Final scorecard" className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">{info.result ?? "Final scorecard"}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {inningsList.map((row) => (
            <div key={row.id} className="rounded-xl border p-4">
              <h3 className="font-medium">{row.battingTeam}</h3>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {row.totalRuns}/{row.totalWickets}{" "}
                <span className="text-sm font-normal text-muted-foreground">{row.overs} overs</span>
              </p>
              <p className="mt-2 text-sm tabular-nums">
                Run rate {row.runRate.toFixed(2)}
                {info.extrasAvailable.includes(row.inningsNumber) && <> · Extras {row.extras}</>}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Sportmonks innings totals. Individual player figures are unavailable here.</p>
      </section>
    );
  }

  const battingSection = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading id="batting-heading">Batting</SectionHeading>
        {meta && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {meta.battingTeam} · {meta.totalRuns}/{meta.totalWickets} ({meta.overs})
          </span>
        )}
      </div>
      <BattingTable
        expanded={expandedBatter}
        live={live}
        onToggle={(name) =>
          setExpandedBatter((currentName) => (currentName === name ? null : name))
        }
        rows={inningsData.batting}
      />
      <ExtrasAndTotal data={inningsData} />
    </>
  );

  const bowlingSection = (
    <>
      <div className="flex items-center justify-between gap-2">
        <SectionHeading id="bowling-heading">Bowling</SectionHeading>
        {meta && (
          <span className="text-[11px] text-muted-foreground">{meta.bowlingTeam}</span>
        )}
      </div>
      <BowlingTable
        expanded={expandedBowler}
        onToggle={(name) =>
          setExpandedBowler((currentName) => (currentName === name ? null : name))
        }
        rows={inningsData.bowling}
      />
    </>
  );

  return (
    <section
      aria-labelledby="live-scorecard-heading"
      className="scroll-mt-32 overflow-hidden rounded-2xl border bg-card shadow-sm"
      id="scorecard"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5 sm:px-5">
        <div>
          <h2
            className="text-sm font-semibold tracking-tight sm:text-base"
            id="live-scorecard-heading"
          >
            {offline ? "Saved scorecard" : isCompleted ? "Scorecard" : "Live scorecard"}
          </h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {isCompleted
              ? `${scoreboard.title} · select an innings`
              : current
                ? `${current.battingTeam} batting · ${current.inningsNumber === 1 ? "1st" : "2nd"} innings`
                : "Waiting for the innings to start"}
          </p>
        </div>
        {current && !isCompleted && (
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/70 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-sky-500" />
            <span>Score</span>
            <span className="font-semibold text-foreground tabular-nums">
              {current.totalRuns}/{current.totalWickets}
            </span>
            <span className="tabular-nums">({current.overs})</span>
          </span>
        )}
      </header>

      {error && (
        <p
          className="border-b border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs font-medium text-destructive sm:px-5"
          role="alert"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div
          aria-label="Loading scorecard"
          className="flex flex-col gap-2 p-4 sm:p-5"
          role="status"
        >
          {[0, 1, 2, 3].map((row) => (
            <div className="h-12 animate-pulse rounded-xl bg-muted" key={row} />
          ))}
        </div>
      ) : !meta ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground sm:px-5">
          Batting, partnership and bowling details will appear when the innings starts.
        </p>
      ) : (
        <>
          {!isCompleted && inningsList.length > 1 && (
            <InningsTabs
              activeInnings={activeInnings}
              onSelect={setSelectedInnings}
              scoreboard={scoreboard}
            />
          )}

          {isCompleted ? (
            <>
              <InningsTabs
                activeInnings={activeInnings}
                onSelect={setSelectedInnings}
                scoreboard={scoreboard}
              />
              <div className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_250px] lg:items-start">
                <section aria-labelledby="batting-heading" className="min-w-0">
                  {battingSection}
                </section>
                <DidNotBatCard
                  battedNames={battedNames}
                  battingTeam={meta.battingTeam}
                />
              </div>

              <section
                aria-labelledby="bowling-heading"
                className="border-t border-border/70 px-4 py-4 sm:px-5"
              >
                {bowlingSection}
              </section>

              <section
                aria-labelledby="fow-heading"
                className="border-t border-border/70 px-4 py-4 sm:px-5"
              >
                <SectionHeading id="fow-heading">Fall of wickets</SectionHeading>
                <FallOfWicketsTable rows={inningsData.fallOfWickets} />
              </section>

              <section
                aria-labelledby="partnership-heading"
                className="border-t border-border/70 px-4 py-4 sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionHeading id="partnership-heading">
                    Partnership
                  </SectionHeading>
                  <span className="text-[11px] text-muted-foreground">
                    {inningsData.partnerships.length} partnership
                    {inningsData.partnerships.length === 1 ? "" : "s"}
                  </span>
                </div>
                <PartnershipList
                  currentSummary={null}
                  live={false}
                  rows={inningsData.partnerships}
                />
              </section>
            </>
          ) : (
            <>
              <div className="md:grid md:grid-cols-2">
                <section
                  aria-labelledby="batting-heading"
                  className="px-4 pb-4 pt-4 sm:px-5 sm:pb-5 md:border-r md:border-border/70"
                >
                  {battingSection}
                  <div className="mt-3 flex flex-col gap-2 rounded-xl border bg-background/40 px-3 py-2.5 text-[11px] sm:text-xs">
                    <p className="text-sky-700 dark:text-sky-400">
                      P&apos;ship:{" "}
                      <span className="font-semibold tabular-nums">
                        {inningsData.partnership.runs} ({inningsData.partnership.balls})
                      </span>{" "}
                      <span className="text-muted-foreground">
                        · {inningsData.partnership.players.join(" & ") || "—"}
                      </span>
                    </p>
                    <p className="min-w-0 text-muted-foreground">
                      Last wkt:{" "}
                      {inningsData.lastWicket ? (
                        <span className="text-foreground">
                          {inningsData.lastWicket.player}{" "}
                          {inningsData.lastWicket.dismissal} ·{" "}
                          <span className="font-semibold tabular-nums">
                            {inningsData.lastWicket.score}/{inningsData.lastWicket.wickets}
                          </span>{" "}
                          ({inningsData.lastWicket.overs})
                        </span>
                      ) : (
                        <span className="text-foreground">None yet</span>
                      )}
                    </p>
                  </div>
                </section>

                <section
                  aria-labelledby="bowling-heading"
                  className="border-t border-border/70 px-4 pb-4 pt-4 sm:px-5 sm:pb-5 md:border-t-0"
                >
                  {bowlingSection}
                </section>
              </div>

              {inningsData.fallOfWickets.length > 0 && (
                <section
                  aria-labelledby="fow-heading"
                  className="border-t border-border/70 px-4 py-4 sm:px-5"
                >
                  <SectionHeading id="fow-heading">Fall of wickets</SectionHeading>
                  <FallOfWicketsTable rows={inningsData.fallOfWickets} />
                </section>
              )}

              <section
                aria-labelledby="partnership-heading"
                className="border-t border-border/70 px-4 py-4 sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionHeading id="partnership-heading">Partnership</SectionHeading>
                  <p className="text-[11px] text-muted-foreground">
                    P&apos;ship:{" "}
                    <span className="font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                      {inningsData.partnership.runs} ({inningsData.partnership.balls})
                    </span>{" "}
                    · {inningsData.partnership.durationMinutes} min
                  </p>
                </div>
                <PartnershipList
                  currentSummary={`Unbroken stand: ${inningsData.partnership.runs} runs from ${inningsData.partnership.balls} balls.`}
                  live
                  rows={inningsData.partnerships}
                />
              </section>

              <section
                aria-labelledby="match-info-heading"
                className="border-t border-border/70 px-4 pb-4 pt-4 sm:px-5 sm:pb-5"
              >
                <div className="flex items-center gap-1.5">
                  <Info aria-hidden="true" className="size-3.5 text-sky-500" />
                  <h3
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    id="match-info-heading"
                  >
                    Match info
                  </h3>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 lg:grid-cols-5">
                  <InfoCard
                    accent
                    label="CRR"
                    value={inningsData.matchInfo.crr.toFixed(2)}
                  />
                  <InfoCard
                    label="RRR"
                    muted={inningsData.matchInfo.rrr === null}
                    value={
                      inningsData.matchInfo.rrr !== null
                        ? inningsData.matchInfo.rrr.toFixed(2)
                        : "—"
                    }
                  />
                  <InfoCard
                    label="Target"
                    muted={inningsData.matchInfo.target === null}
                    value={inningsData.matchInfo.target ?? "—"}
                  />
                  <InfoCard
                    label="Runs required"
                    muted={inningsData.matchInfo.runsRequired === null}
                    value={inningsData.matchInfo.runsRequired ?? "—"}
                  />
                  <InfoCard
                    label="Balls remaining"
                    muted={inningsData.matchInfo.ballsRemaining === null}
                    value={inningsData.matchInfo.ballsRemaining ?? "—"}
                  />
                </dl>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border bg-background/40 px-3 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Last wicket
                    </p>
                    {inningsData.lastWicket ? (
                      <>
                        <p className="mt-1 text-xs font-medium text-foreground sm:text-sm">
                          {inningsData.lastWicket.player}{" "}
                          <span className="font-normal text-muted-foreground">
                            {inningsData.lastWicket.dismissal}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          {inningsData.lastWicket.score}/{inningsData.lastWicket.wickets} at{" "}
                          {inningsData.lastWicket.overs} overs
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        No wicket has fallen yet.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border bg-background/40 px-3 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Last over
                      </p>
                      {inningsData.lastOver && (
                        <p className="text-[11px] font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                          Over {inningsData.lastOver.number + 1} ·{" "}
                          {inningsData.lastOver.runs} run
                          {inningsData.lastOver.runs === 1 ? "" : "s"}
                        </p>
                      )}
                    </div>
                    {inningsData.lastOver ? (
                      <div className="mt-2">
                        <OverSlots
                          ariaLabel={`Over ${inningsData.lastOver.number + 1} ball-by-ball summary`}
                          over={inningsData.lastOver}
                        />
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        No completed over yet. The current over is shown above.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
