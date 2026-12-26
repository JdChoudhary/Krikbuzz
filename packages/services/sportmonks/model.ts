import type { ProviderInfo } from "@repo/database";
import type { MatchStatus } from "../match/model";

export type SportMonksFixture = Record<string, unknown>;

export interface SportMonksInningsRecord {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  extras: number;
  targetRuns: number | null;
  status: "in_progress" | "completed";
}

export interface SportMonksMatchRecord {
  id: string;
  title: string;
  providerInfo: ProviderInfo;
  venue: string | null;
  homeTeam: string;
  awayTeam: string;
  status: MatchStatus;
  currentInnings: number;
  totalInnings: number;
  oversPerInnings: number;
  startedAt: Date | null;
  innings: SportMonksInningsRecord[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Reads a SportMonks relation. v2 wraps many relations in `{ data: ... }`. */
function relation(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return asRecord(value[0]);
  const record = asRecord(value);
  if (!record) return null;
  if ("data" in record) return relation(record.data);
  return record;
}

function relationList(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const record = asRecord(item);
      return record ? [record] : [];
    });
  }
  const record = asRecord(value);
  if (record && "data" in record) return relationList(record.data);
  return record ? [record] : [];
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function parseOversToBalls(overs: number): number {
  if (!Number.isFinite(overs) || overs <= 0) return 0;
  const whole = Math.floor(overs);
  const balls = Math.min(5, Math.max(0, Math.round((overs - whole) * 10)));
  return whole * 6 + balls;
}

function formatConfig(type: string): { oversPerInnings: number; totalInnings: number } {
  const value = type.toLowerCase();
  if (value.includes("test") || value.includes("5day") || value.includes("first class")) {
    return { oversPerInnings: 90, totalInnings: 4 };
  }
  if (value.includes("odi") || value.includes("50 over")) {
    return { oversPerInnings: 50, totalInnings: 2 };
  }
  if (value.includes("t10")) return { oversPerInnings: 10, totalInnings: 2 };
  return { oversPerInnings: 20, totalInnings: 2 };
}

export function mapSportMonksStatus(fixture: { status?: unknown; live?: unknown }): MatchStatus {
  const status = typeof fixture.status === "string" ? fixture.status.trim().toLowerCase() : "";
  if (!status) return fixture.live === true || fixture.live === 1 ? "live" : "upcoming";
  // SportMonks sets live=true for not-started fixtures too (status "NS"), so
  // read the status label first and use the live flag only for an empty label.
  if (
    status === "ns" ||
    ["not started", "upcoming", "scheduled", "yet to begin"].some((word) => status.includes(word))
  ) {
    return "upcoming";
  }
  if (
    ["finished", "aban.", "abandoned", "no result", "cancelled", "canceled", "completed"].some(
      (word) => status.includes(word),
    )
  ) {
    return "completed";
  }
  if (
    [
      "innings",
      "live",
      "stumps",
      "rain",
      "delay",
      "drinks",
      "lunch",
      "tea",
      "session",
      "break",
    ].some((word) => status.includes(word))
  ) {
    return "live";
  }
  return "upcoming";
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function teamBrand(team: Record<string, unknown> | null) {
  const logo = text(team?.image_path);
  const code = text(team?.code);
  return {
    code: code && /^[a-z0-9 -]{1,10}$/i.test(code) ? code : null,
    logo:
      logo &&
      /^https:\/\/cdn\.sportmonks\.com\/images\/cricket\/teams\/[0-9]+\/[0-9]+\.(png|webp|jpg)$/i.test(
        logo,
      )
        ? logo
        : null,
  };
}

export function mapSportMonksFixture(input: unknown): SportMonksMatchRecord | null {
  const fixture = asRecord(input);
  if (!fixture) return null;
  const fixtureId = numberValue(fixture.id);
  if (fixtureId === null || !Number.isSafeInteger(fixtureId) || fixtureId <= 0) return null;

  const localTeam = relation(fixture.localteam);
  const visitorTeam = relation(fixture.visitorteam);
  const homeTeam = text(localTeam?.name)?.slice(0, 60);
  const awayTeam = text(visitorTeam?.name)?.slice(0, 60);
  if (!homeTeam || !awayTeam || homeTeam.toLowerCase() === awayTeam.toLowerCase()) return null;

  const localTeamId = numberValue(localTeam?.id) ?? numberValue(fixture.localteam_id);
  const visitorTeamId = numberValue(visitorTeam?.id) ?? numberValue(fixture.visitorteam_id);
  const venue = relation(fixture.venue)?.name;
  const status = mapSportMonksStatus(fixture);
  const format = formatConfig(text(fixture.type) ?? "");
  const startedAt = parseDate(fixture.starting_at);

  const runRows = new Map<number, Record<string, unknown>>();
  for (const row of relationList(fixture.runs)) {
    const inning = numberValue(row.inning);
    if (inning !== null && Number.isInteger(inning) && inning >= 1) {
      runRows.set(inning, row);
    }
  }
  const sortedRuns = [...runRows.entries()].sort(([a], [b]) => a - b);
  const currentInnings = sortedRuns.at(-1)?.[0] ?? 1;

  const extrasAvailable: number[] = [];
  const boards = relationList(fixture.scoreboards);
  const result =
    status === "completed"
      ? ((text(fixture.note) ?? text(fixture.status))?.replace(/\x60+$/, "") ?? null)
      : null;
  const winnerId = numberValue(fixture.winner_team_id);
  const winner =
    winnerId === null
      ? null
      : winnerId === localTeamId
        ? homeTeam
        : winnerId === visitorTeamId
          ? awayTeam
          : null;
  let previousScore: number | null = null;
  const innings = sortedRuns.map(([inningsNumber, row]) => {
    const battingTeamId = numberValue(row.team_id);
    const battingIsVisitor =
      battingTeamId !== null &&
      visitorTeamId !== null &&
      battingTeamId === visitorTeamId &&
      battingTeamId !== localTeamId;
    const battingTeam = battingIsVisitor ? awayTeam : homeTeam;
    const bowlingTeam = battingTeam === homeTeam ? awayTeam : homeTeam;
    const totalRuns = Math.max(0, Math.trunc(numberValue(row.score) ?? 0));
    const totalWickets = Math.min(10, Math.max(0, Math.trunc(numberValue(row.wickets) ?? 0)));
    const legalBalls = parseOversToBalls(numberValue(row.overs) ?? 0);
    const extra = boards.find(
      (b) =>
        b.type === "extra" &&
        b.scoreboard === "S" + inningsNumber &&
        numberValue(b.team_id) === battingTeamId,
    );
    if (extra) extrasAvailable.push(inningsNumber);
    const extras = ["wide", "noball_runs", "bye", "leg_bye", "penalty"].reduce(
      (sum, key) => sum + Math.max(0, Math.trunc(numberValue(extra?.[key]) ?? 0)),
      0,
    );
    const targetRuns =
      inningsNumber === 2 &&
      format.totalInnings === 2 &&
      previousScore !== null &&
      !/DLS|D\/L/i.test(result ?? "")
        ? previousScore + 1
        : null;
    const completed = status === "completed" || inningsNumber < currentInnings;
    previousScore = totalRuns;
    return {
      inningsNumber,
      battingTeam,
      bowlingTeam,
      totalRuns,
      totalWickets,
      legalBalls,
      extras,
      targetRuns,
      status: completed ? ("completed" as const) : ("in_progress" as const),
    };
  });

  const safeVenue = text(venue)?.slice(0, 120) ?? null;
  return {
    id: `sm-${fixtureId}`,
    title: (homeTeam + " vs " + awayTeam).slice(0, 120),
    providerInfo: {
      home: teamBrand(localTeam),
      away: teamBrand(visitorTeam),
      winner,
      result,
      extrasAvailable,
    },
    venue: safeVenue,
    homeTeam,
    awayTeam,
    status,
    currentInnings,
    totalInnings: format.totalInnings,
    oversPerInnings: format.oversPerInnings,
    startedAt,
    innings,
  };
}
