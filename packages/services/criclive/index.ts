import defaultDb, { innings, matches, outbox, series, sql, syncJobs } from "@repo/database";
import { slugify } from "../cricsheet/model";
import { buildScoreboard } from "../match";
import { CricLiveClient } from "./client";

export const CRICLIVE_LIVE_JOB_ID = "criclive_live";
export const CRICLIVE_SCHEDULE_JOB_ID = "criclive_schedule";

type LooseRecord = Record<string, unknown>;

function asArray(payload: unknown): LooseRecord[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  for (const key of ["data", "matches", "fixtures", "results", "items"]) {
    if (Array.isArray(payload[key])) return (payload[key] as unknown[]).filter(isRecord);
  }
  return [];
}

function isRecord(value: unknown): value is LooseRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function str(obj: LooseRecord, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return undefined;
}

function num(obj: LooseRecord, ...keys: string[]): number {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
  }
  return 0;
}

function oversToLegalBalls(oversValue: unknown): number {
  if (typeof oversValue === "number" && Number.isFinite(oversValue)) {
    const whole = Math.floor(oversValue);
    const part = Math.round((oversValue - whole) * 10);
    return whole * 6 + Math.min(5, Math.max(0, part));
  }
  if (typeof oversValue === "string") {
    const [w, p] = oversValue.trim().split(".");
    const whole = Number(w) || 0;
    const part = Number(p) || 0;
    return whole * 6 + Math.min(5, Math.max(0, part));
  }
  return 0;
}

function inferStatus(raw: string | undefined, fallback: "upcoming" | "live" | "completed") {
  if (!raw) return fallback;
  const s = raw.toLowerCase();
  if (/live|in.?progress|innings|stumps|tea|lunch|drink/.test(s)) return "live";
  if (/complete|finish|result|won|tie|draw|abandon|ended/.test(s)) return "completed";
  if (/upcoming|sched|preview|not.?started/.test(s)) return "upcoming";
  return fallback;
}

function inferFormat(raw: string | undefined): "test" | "odi" | "t20i" | "t20" | "other" {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("test")) return "test";
  if (s.includes("t20i")) return "t20i";
  if (s.includes("t20") || s.includes("bbl") || s.includes("ipl")) return "t20";
  if (s.includes("odi")) return "odi";
  return "other";
}

function extractTeamName(obj: LooseRecord, side: "home" | "away") {
  const keys =
    side === "home"
      ? ["team1", "homeTeam", "home_team", "teamA", "localteam"]
      : ["team2", "awayTeam", "away_team", "teamB", "visitorteam"];
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (isRecord(val)) {
      const n = str(val, "name", "teamName", "shortName", "code");
      if (n) return n;
    }
  }
  return side === "home" ? "Team A" : "Team B";
}

function extractTeamBrand(obj: LooseRecord, side: "home" | "away") {
  const keys =
    side === "home"
      ? ["team1", "homeTeam", "home_team", "teamA", "localteam"]
      : ["team2", "awayTeam", "away_team", "teamB", "visitorteam"];
  for (const key of keys) {
    const val = obj[key];
    if (isRecord(val)) {
      return {
        code: str(val, "code", "shortName", "short_name") ?? null,
        logo: str(val, "logo", "image", "flag", "imageUrl") ?? null,
      };
    }
  }
  return { code: null, logo: null };
}

export class CricLiveService {
  constructor(
    private readonly db: typeof defaultDb = defaultDb,
    readonly client: CricLiveClient = new CricLiveClient(defaultDb),
  ) {}

  get configured() {
    return this.client.configured;
  }

  getQuotaStatus() {
    return this.client.getQuotaStatus();
  }

  async syncSchedule() {
    try {
      const payload = await this.client.schedule(0);
      const items = asArray(payload);
      const saved = await this.persistFixtures(items, "upcoming");
      await this.markJob(CRICLIVE_SCHEDULE_JOB_ID, "ok", saved.length, null, 6 * 3600_000);
      return { fixturesFound: items.length, matches: saved };
    } catch (error) {
      const code = (error as { code?: string }).code;
      const msg = error instanceof Error ? error.message : "Schedule sync failed";
      await this.markJob(
        CRICLIVE_SCHEDULE_JOB_ID,
        code === "CRICLIVE_QUOTA_EXHAUSTED" ? "quota_exhausted" : "error",
        0,
        msg.slice(0, 300),
        3600_000,
      );
      throw error;
    }
  }

  async syncLive() {
    try {
      const payload = await this.client.liveMatches(0);
      const items = asArray(payload);
      const saved = await this.persistFixtures(items, "live");
      const liveIds = saved.filter((m) => m.status === "live").map((m) => m.id);
      await this.markJob(
        CRICLIVE_LIVE_JOB_ID,
        "ok",
        saved.length,
        null,
        liveIds.length ? 180_000 : 1_800_000,
      );
      return { fixturesFound: items.length, matches: saved, liveIds };
    } catch (error) {
      const code = (error as { code?: string }).code;
      const msg = error instanceof Error ? error.message : "Live sync failed";
      await this.markJob(
        CRICLIVE_LIVE_JOB_ID,
        code === "CRICLIVE_QUOTA_EXHAUSTED" ? "quota_exhausted" : "error",
        0,
        msg.slice(0, 300),
        3_600_000,
      );
      throw error;
    }
  }

  async syncLiveMatchDetails(externalId: string) {
    // Preserve 10 calls/day for core schedule & live-score polls.
    return this.client.commentary(externalId, 10);
  }

  private async persistFixtures(
    items: LooseRecord[],
    defaultStatus: "upcoming" | "live" | "completed",
  ) {
    const now = new Date();
    const out: Array<{ id: string; externalId: string; status: "upcoming" | "live" | "completed" }> =
      [];

    for (const item of items) {
      const externalId = str(item, "id", "matchId", "match_id", "fixtureId");
      if (!externalId) continue;
      const matchId = `cl-${slugify(externalId)}`;
      const homeTeam = extractTeamName(item, "home");
      const awayTeam = extractTeamName(item, "away");
      const seriesObj = isRecord(item.series) ? item.series : undefined;
      const seriesName =
        (seriesObj ? str(seriesObj, "name", "title") : undefined) ??
        str(item, "seriesName", "series_name", "tournament", "league") ??
        `${homeTeam} vs ${awayTeam}`;
      const seriesExternalId = seriesObj ? str(seriesObj, "id", "seriesId") : undefined;
      const seriesId = `cl-${slugify(seriesExternalId ?? seriesName)}`;
      const format = inferFormat(str(item, "format", "matchType", "match_type") ?? seriesName);
      const status = inferStatus(str(item, "status", "state", "matchStatus"), defaultStatus);
      const title = str(item, "title", "name") ?? `${homeTeam} vs ${awayTeam}`;
      const venue = str(item, "venue", "stadium", "ground") ?? null;
      const startRaw = str(item, "startTime", "start_time", "date", "dateTimeGMT");
      const parsedStart = startRaw ? new Date(startRaw) : null;
      const startedAt = parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null;
      const oversPerInnings = format === "odi" ? 50 : 20;

      await this.db.transaction(async (tx) => {
        await tx
          .insert(series)
          .values({
            id: seriesId,
            name: seriesName,
            source: "criclive",
            format,
            status,
            externalId: seriesExternalId ?? null,
            logoUrl: seriesObj ? (str(seriesObj, "logo", "image") ?? null) : null,
            lastSyncedAt: now,
          })
          .onConflictDoUpdate({
            target: series.id,
            set: {
              name: seriesName,
              status,
              lastSyncedAt: now,
              updatedAt: now,
            },
          });

        const [match] = await tx
          .insert(matches)
          .values({
            id: matchId,
            seriesId,
            title,
            venue,
            homeTeam,
            awayTeam,
            status,
            oversPerInnings,
            totalInnings: 2,
            currentInnings: 1,
            startedAt,
            completedAt: status === "completed" ? now : null,
            providerInfo: {
              home: extractTeamBrand(item, "home"),
              away: extractTeamBrand(item, "away"),
              result: str(item, "result", "statusText", "note") ?? null,
              winner: str(item, "winner") ?? null,
              extrasAvailable: [],
            },
          })
          .onConflictDoUpdate({
            target: matches.id,
            set: {
              seriesId,
              title,
              venue,
              status,
              updatedAt: now,
              ...(status === "completed" ? { completedAt: now } : {}),
            },
          })
          .returning();

        const rawInnings = Array.isArray(item.score)
          ? item.score.filter(isRecord)
          : Array.isArray(item.innings)
            ? item.innings.filter(isRecord)
            : [];
        const savedInnings = [];
        for (let i = 0; i < Math.min(rawInnings.length, 2); i++) {
          const r = rawInnings[i]!;
          const battingTeam = str(r, "team", "battingTeam", "inning") ?? (i === 0 ? homeTeam : awayTeam);
          const bowlingTeam = battingTeam === homeTeam ? awayTeam : homeTeam;
          const totalRuns = num(r, "r", "runs", "totalRuns");
          const totalWickets = num(r, "w", "wickets", "totalWickets");
          const legalBalls = oversToLegalBalls(r.o ?? r.overs);
          const [inn] = await tx
            .insert(innings)
            .values({
              matchId,
              cycleStart: 0,
              inningsNumber: i + 1,
              battingTeam,
              bowlingTeam,
              totalRuns,
              totalWickets,
              legalBalls,
              extras: num(r, "extras"),
              status: status === "completed" ? "completed" : "in_progress",
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [innings.matchId, innings.cycleStart, innings.inningsNumber],
              set: {
                battingTeam,
                bowlingTeam,
                totalRuns,
                totalWickets,
                legalBalls,
                status: status === "completed" ? "completed" : "in_progress",
                updatedAt: now,
              },
            })
            .returning();
          if (inn) savedInnings.push(inn);
        }

        if (match && status === "live") {
          await tx.insert(outbox).values({
            matchId,
            destination: "broadcast",
            payload: {
              type: "score",
              matchId,
              revision: now.getTime(),
              scoreboard: buildScoreboard(match, savedInnings),
            },
          });
        }
      });

      out.push({ id: matchId, externalId, status });
    }

    return out;
  }

  private async markJob(
    id: string,
    status: "ok" | "error" | "quota_exhausted",
    recordsProcessed: number,
    lastError: string | null,
    nextInMs: number,
  ) {
    const now = new Date();
    await this.db
      .insert(syncJobs)
      .values({
        id,
        source: "criclive",
        status,
        recordsProcessed,
        lastError,
        lastSyncedAt: status === "ok" ? now : null,
        nextSyncAt: new Date(now.getTime() + nextInMs),
      })
      .onConflictDoUpdate({
        target: syncJobs.id,
        set: {
          status,
          recordsProcessed,
          lastError,
          ...(status === "ok" ? { lastSyncedAt: now } : {}),
          nextSyncAt: new Date(now.getTime() + nextInMs),
          updatedAt: now,
        },
      });
  }
}
