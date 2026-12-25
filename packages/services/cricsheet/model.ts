import { z } from "zod";

export const DEFAULT_CRICSHEET_URL =
  "https://cricsheet.org/downloads/recently_played_30_json.zip";

export const STATS_REFRESH_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000; // Monthly (30 days)

export const cricsheetDeliverySchema = z.object({
  batter: z.string(),
  bowler: z.string(),
  non_striker: z.string().optional(),
  runs: z.object({
    batter: z.number().int().nonnegative(),
    extras: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  }),
  extras: z
    .object({
      wides: z.number().int().nonnegative().optional(),
      noballs: z.number().int().nonnegative().optional(),
      byes: z.number().int().nonnegative().optional(),
      legbyes: z.number().int().nonnegative().optional(),
      penalty: z.number().int().nonnegative().optional(),
    })
    .optional(),
  wickets: z
    .array(
      z.object({
        player_out: z.string(),
        kind: z.string(),
      }),
    )
    .optional(),
});

export const cricsheetMatchSchema = z.object({
  meta: z.object({
    data_version: z.string().optional(),
    created: z.string().optional(),
    revision: z.number().optional(),
  }),
  info: z.object({
    balls_per_over: z.number().int().positive().default(6),
    dates: z.array(z.string()).default([]),
    match_type: z.string().default("T20"),
    team_type: z.string().optional(),
    gender: z.string().optional(),
    season: z.union([z.string(), z.number()]).optional(),
    venue: z.string().optional(),
    city: z.string().optional(),
    overs: z.number().int().positive().optional(),
    teams: z.array(z.string()).min(2),
    event: z
      .object({
        name: z.string().optional(),
        match_number: z.number().optional(),
      })
      .optional(),
    outcome: z
      .object({
        winner: z.string().optional(),
        result: z.string().optional(),
        by: z
          .object({
            runs: z.number().optional(),
            wickets: z.number().optional(),
          })
          .optional(),
      })
      .optional(),
    players: z.record(z.string(), z.array(z.string())).optional(),
    registry: z
      .object({
        people: z.record(z.string(), z.string()).optional(),
      })
      .optional(),
  }),
  innings: z
    .array(
      z.object({
        team: z.string(),
        overs: z
          .array(
            z.object({
              over: z.number().int().nonnegative(),
              deliveries: z.array(cricsheetDeliverySchema),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});

export type CricsheetMatch = z.infer<typeof cricsheetMatchSchema>;
export type StatFormat = "test" | "odi" | "t20i" | "t20";

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function normalizeFormat(
  matchType: string,
  teamType?: string,
): { seriesFormat: StatFormat | "other"; statFormat: StatFormat } {
  const mt = matchType.toLowerCase();
  if (mt === "test" || mt === "mdm") return { seriesFormat: "test", statFormat: "test" };
  if (mt === "odi" || mt === "odm") return { seriesFormat: "odi", statFormat: "odi" };
  if (mt === "t20i" || (mt === "t20" && teamType === "international")) {
    return { seriesFormat: "t20i", statFormat: "t20i" };
  }
  return { seriesFormat: "t20", statFormat: "t20" };
}

export function formatOutcomeText(outcome: CricsheetMatch["info"]["outcome"]): string | null {
  if (!outcome) return null;
  if (outcome.winner) {
    if (outcome.by?.runs) return `${outcome.winner} won by ${outcome.by.runs} runs`;
    if (outcome.by?.wickets) return `${outcome.winner} won by ${outcome.by.wickets} wickets`;
    return `${outcome.winner} won`;
  }
  return outcome.result ?? null;
}

export interface PlayerAccumulator {
  playerId: string;
  name: string;
  registryId: string | null;
  country: string | null;
  matches: Set<string>;
  inningsBatted: number;
  notOuts: number;
  runs: number;
  ballsFaced: number;
  highScore: number;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  bestWickets: number;
  bestRuns: number;
  fiveWickets: number;
}

const BOWLER_WICKETS = new Set([
  "bowled",
  "caught",
  "lbw",
  "stumped",
  "hit wicket",
  "caught and bowled",
]);

function getAcc(
  map: Map<string, PlayerAccumulator>,
  playerId: string,
  name: string,
  registryId: string | null,
  country: string | null,
) {
  let acc = map.get(playerId);
  if (!acc) {
    acc = {
      playerId,
      name,
      registryId,
      country,
      matches: new Set(),
      inningsBatted: 0,
      notOuts: 0,
      runs: 0,
      ballsFaced: 0,
      highScore: 0,
      fours: 0,
      sixes: 0,
      fifties: 0,
      hundreds: 0,
      wickets: 0,
      ballsBowled: 0,
      runsConceded: 0,
      bestWickets: 0,
      bestRuns: Number.POSITIVE_INFINITY,
      fiveWickets: 0,
    };
    map.set(playerId, acc);
  }
  return acc;
}

export interface ParsedCricsheetBatch {
  series: Array<{
    id: string;
    name: string;
    season: string | null;
    format: StatFormat | "other";
    startDate: Date | null;
  }>;
  matches: Array<{
    id: string;
    seriesId: string;
    title: string;
    venue: string | null;
    homeTeam: string;
    awayTeam: string;
    oversPerInnings: number;
    totalInnings: number;
    currentInnings: number;
    startedAt: Date | null;
    completedAt: Date | null;
    result: string | null;
    winner: string | null;
    innings: Array<{
      inningsNumber: number;
      battingTeam: string;
      bowlingTeam: string;
      totalRuns: number;
      totalWickets: number;
      legalBalls: number;
      extras: number;
      targetRuns: number | null;
    }>;
  }>;
  statsByFormat: Map<StatFormat | "all", Map<string, PlayerAccumulator>>;
  players: Map<string, { id: string; name: string; registryId: string | null; country: string | null }>;
}

export function aggregateCricsheetMatches(
  items: Array<{ fileId: string; data: CricsheetMatch }>,
): ParsedCricsheetBatch {
  const seriesMap = new Map<string, ParsedCricsheetBatch["series"][number]>();
  const matchesOut: ParsedCricsheetBatch["matches"] = [];
  const players = new Map<
    string,
    { id: string; name: string; registryId: string | null; country: string | null }
  >();
  const statsByFormat = new Map<StatFormat | "all", Map<string, PlayerAccumulator>>();

  const formatMap = (fmt: StatFormat | "all") => {
    let m = statsByFormat.get(fmt);
    if (!m) {
      m = new Map();
      statsByFormat.set(fmt, m);
    }
    return m;
  };

  for (const { fileId, data } of items) {
    const info = data.info;
    const [homeTeam, awayTeam] = info.teams as [string, string];
    const { seriesFormat, statFormat } = normalizeFormat(info.match_type, info.team_type);
    const season = info.season !== undefined ? String(info.season) : null;
    const rawSeriesName =
      info.event?.name?.trim() || `${homeTeam} vs ${awayTeam} ${season ?? ""}`.trim();
    const seriesId = `cs-${slugify(rawSeriesName + (season && !rawSeriesName.includes(season) ? `-${season}` : ""))}`;
    const firstDate = info.dates[0] ? new Date(`${info.dates[0]}T00:00:00Z`) : null;
    const validDate = firstDate && !Number.isNaN(firstDate.getTime()) ? firstDate : null;

    if (!seriesMap.has(seriesId)) {
      seriesMap.set(seriesId, {
        id: seriesId,
        name: rawSeriesName,
        season,
        format: seriesFormat,
        startDate: validDate,
      });
    }

    const matchId = `cs-${slugify(fileId)}`;
    const registry = info.registry?.people ?? {};
    const teamOfPlayer = new Map<string, string>();
    for (const [teamName, roster] of Object.entries(info.players ?? {})) {
      for (const playerName of roster) teamOfPlayer.set(playerName, teamName);
    }

    const playerIdFor = (name: string) => {
      const reg = registry[name]?.trim() || null;
      const id = reg ? `cr-${reg}` : `cn-${slugify(name)}`;
      const country = info.team_type === "international" ? (teamOfPlayer.get(name) ?? null) : null;
      if (!players.has(id)) players.set(id, { id, name, registryId: reg, country });
      return { id, registryId: reg, country };
    };

    const inningsOut: ParsedCricsheetBatch["matches"][number]["innings"] = [];
    const seenInMatch = new Set<string>();
    let firstInningsTotal: number | null = null;

    data.innings.forEach((inn, idx) => {
      const battingTeam = inn.team;
      const bowlingTeam = battingTeam === homeTeam ? awayTeam : homeTeam;
      let totalRuns = 0;
      let totalWickets = 0;
      let legalBalls = 0;
      let extras = 0;

      const batRuns = new Map<string, number>();
      const batBalls = new Map<string, number>();
      const batFours = new Map<string, number>();
      const batSixes = new Map<string, number>();
      const dismissed = new Set<string>();
      const bowlBalls = new Map<string, number>();
      const bowlRuns = new Map<string, number>();
      const bowlWickets = new Map<string, number>();

      for (const over of inn.overs) {
        for (const d of over.deliveries) {
          const wides = d.extras?.wides ?? 0;
          const noballs = d.extras?.noballs ?? 0;
          const byes = d.extras?.byes ?? 0;
          const legbyes = d.extras?.legbyes ?? 0;
          const isLegal = wides === 0 && noballs === 0;

          totalRuns += d.runs.total;
          extras += d.runs.extras;
          if (isLegal) legalBalls += 1;

          const b = playerIdFor(d.batter);
          const bo = playerIdFor(d.bowler);
          seenInMatch.add(b.id);
          seenInMatch.add(bo.id);

          batRuns.set(b.id, (batRuns.get(b.id) ?? 0) + d.runs.batter);
          if (wides === 0) batBalls.set(b.id, (batBalls.get(b.id) ?? 0) + 1);
          if (d.runs.batter === 4) batFours.set(b.id, (batFours.get(b.id) ?? 0) + 1);
          if (d.runs.batter === 6) batSixes.set(b.id, (batSixes.get(b.id) ?? 0) + 1);

          if (isLegal) bowlBalls.set(bo.id, (bowlBalls.get(bo.id) ?? 0) + 1);
          const bowlerConceded = d.runs.total - byes - legbyes - (d.extras?.penalty ?? 0);
          bowlRuns.set(bo.id, (bowlRuns.get(bo.id) ?? 0) + Math.max(0, bowlerConceded));

          for (const w of d.wickets ?? []) {
            totalWickets += 1;
            const out = playerIdFor(w.player_out);
            dismissed.add(out.id);
            if (BOWLER_WICKETS.has(w.kind.toLowerCase())) {
              bowlWickets.set(bo.id, (bowlWickets.get(bo.id) ?? 0) + 1);
            }
          }
        }
      }

      const targetRuns = idx === 1 && firstInningsTotal !== null ? firstInningsTotal + 1 : null;
      if (idx === 0) firstInningsTotal = totalRuns;

      inningsOut.push({
        inningsNumber: idx + 1,
        battingTeam,
        bowlingTeam,
        totalRuns,
        totalWickets,
        legalBalls,
        extras,
        targetRuns,
      });

      const applyBatting = (target: Map<string, PlayerAccumulator>) => {
        for (const [id, runs] of batRuns) {
          const p = players.get(id)!;
          const acc = getAcc(target, id, p.name, p.registryId, p.country);
          acc.inningsBatted += 1;
          if (!dismissed.has(id)) acc.notOuts += 1;
          acc.runs += runs;
          acc.ballsFaced += batBalls.get(id) ?? 0;
          acc.fours += batFours.get(id) ?? 0;
          acc.sixes += batSixes.get(id) ?? 0;
          if (runs > acc.highScore) acc.highScore = runs;
          if (runs >= 100) acc.hundreds += 1;
          else if (runs >= 50) acc.fifties += 1;
        }
      };

      const applyBowling = (target: Map<string, PlayerAccumulator>) => {
        for (const [id, balls] of bowlBalls) {
          const p = players.get(id)!;
          const acc = getAcc(target, id, p.name, p.registryId, p.country);
          const wk = bowlWickets.get(id) ?? 0;
          const rc = bowlRuns.get(id) ?? 0;
          acc.ballsBowled += balls;
          acc.runsConceded += rc;
          acc.wickets += wk;
          if (wk >= 5) acc.fiveWickets += 1;
          if (wk > acc.bestWickets || (wk === acc.bestWickets && rc < acc.bestRuns)) {
            acc.bestWickets = wk;
            acc.bestRuns = rc;
          }
        }
      };

      applyBatting(formatMap(statFormat));
      applyBatting(formatMap("all"));
      applyBowling(formatMap(statFormat));
      applyBowling(formatMap("all"));
    });

    for (const id of seenInMatch) {
      const p = players.get(id)!;
      getAcc(formatMap(statFormat), id, p.name, p.registryId, p.country).matches.add(matchId);
      getAcc(formatMap("all"), id, p.name, p.registryId, p.country).matches.add(matchId);
    }

    matchesOut.push({
      id: matchId,
      seriesId,
      title: `${homeTeam} vs ${awayTeam}${info.event?.name ? ` — ${info.event.name}` : ""}`,
      venue: info.venue ?? info.city ?? null,
      homeTeam,
      awayTeam,
      oversPerInnings: info.overs ?? (statFormat === "odi" ? 50 : 20),
      totalInnings: Math.min(Math.max(inningsOut.length, 1), 2),
      currentInnings: Math.min(Math.max(inningsOut.length, 1), 2),
      startedAt: validDate,
      completedAt: validDate,
      result: formatOutcomeText(info.outcome),
      winner: info.outcome?.winner ?? null,
      innings: inningsOut.slice(0, 2),
    });
  }

  return { series: [...seriesMap.values()], matches: matchesOut, statsByFormat, players };
}
