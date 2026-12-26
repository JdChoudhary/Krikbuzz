import defaultDb, { and, asc, desc, eq, innings, matches, sql } from "@repo/database";
import type { z } from "zod";

import { ServiceError } from "../errors";
import {
  DEMO_MATCH_ID,
  calculateRunRate,
  createMatchInputSchema,
  formatOvers,
  type CreateMatchInput,
  type InningsSummary,
  type LifecycleStatus,
  type MatchStatus,
  type NewMatch,
  type Scoreboard,
} from "./model";

type Database = typeof defaultDb;
type MatchRow = typeof matches.$inferSelect;
type InningsRow = typeof innings.$inferSelect;

/** The only legal lifecycle: upcoming -> live -> completed. */
const PREVIOUS_STATUS: Record<LifecycleStatus, MatchStatus> = {
  live: "upcoming",
  completed: "live",
};

const DEMO_MATCH: CreateMatchInput = {
  id: DEMO_MATCH_ID,
  title: "India vs Australia — Live Demo",
  venue: "Demo Stadium",
  homeTeam: "India",
  awayTeam: "Australia",
  status: "live",
};

const MAX_LIST_LIMIT = 200;

function parseOrThrow<S extends z.ZodType>(schema: S, value: unknown, code: string): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    throw new ServiceError(detail, 400, code);
  }
  return result.data;
}

/** Timestamps use the database clock so multiple API instances agree with each other. */
function toInsertValues(match: NewMatch) {
  return {
    id: match.id,
    title: match.title,
    venue: match.venue ?? null,
    homeTeam: match.homeTeam,
    awayTeam: match.awayTeam,
    status: match.status,
    oversPerInnings: match.oversPerInnings,
    totalInnings: match.totalInnings,
    startedAt: match.status === "upcoming" ? null : sql`now()`,
    completedAt: match.status === "completed" ? sql`now()` : null,
  };
}

function toInningsSummary(row: InningsRow): InningsSummary {
  return {
    id: row.id,
    inningsNumber: row.inningsNumber,
    battingTeam: row.battingTeam,
    bowlingTeam: row.bowlingTeam,
    totalRuns: row.totalRuns,
    totalWickets: row.totalWickets,
    legalBalls: row.legalBalls,
    overs: formatOvers(row.legalBalls),
    runRate: calculateRunRate(row.totalRuns, row.legalBalls),
    extras: row.extras,
    targetRuns: row.targetRuns,
    status: row.status,
  };
}

export class MatchService {
  /** The database is injectable so tests (and later, transactions) can swap it. */
  constructor(private readonly db: Database = defaultDb) {}

  async listMatches({ status, limit = 50 }: { status?: MatchStatus; limit?: number } = {}) {
    return this.db
      .select()
      .from(matches)
      .where(status ? eq(matches.status, status) : undefined)
      .orderBy(
        desc(sql`${matches.id} = ${DEMO_MATCH_ID}`),
        desc(sql`${matches.status} = 'live'`),
        desc(sql`coalesce(${matches.startedAt},${matches.createdAt})`),
        matches.id,
      )
      .limit(Math.min(Math.max(Math.trunc(limit), 1), MAX_LIST_LIMIT));
  }

  async getMatch(id: string): Promise<MatchRow | null> {
    const [match] = await this.db.select().from(matches).where(eq(matches.id, id)).limit(1);
    return match ?? null;
  }

  async requireMatch(id: string): Promise<MatchRow> {
    const match = await this.getMatch(id);
    if (!match) throw new ServiceError(`Match ${id} not found`, 404, "MATCH_NOT_FOUND");
    return match;
  }

  async createMatch(input: CreateMatchInput): Promise<MatchRow> {
    const values = toInsertValues(parseOrThrow(createMatchInputSchema, input, "INVALID_MATCH"));
    // ON CONFLICT lets the unique key arbitrate: a duplicate id is a 409, not a raw 23505 -> 500.
    const [created] = await this.db
      .insert(matches)
      .values(values)
      .onConflictDoNothing({ target: matches.id })
      .returning();
    if (!created) throw new ServiceError(`Match ${values.id} already exists`, 409, "MATCH_EXISTS");
    return created;
  }

  /**
   * Creates the fixed `demo` match if missing. Safe to call from several instances at
   * once: a check-then-insert would let two boot sequences collide, this cannot.
   */
  async ensureDemoMatch(): Promise<MatchRow> {
    const values = toInsertValues(
      parseOrThrow(createMatchInputSchema, DEMO_MATCH, "INVALID_MATCH"),
    );
    await this.db.insert(matches).values(values).onConflictDoNothing({ target: matches.id });
    return this.requireMatch(DEMO_MATCH_ID);
  }

  /**
   * upcoming -> live -> completed, enforced inside the UPDATE itself so two concurrent
   * callers cannot both win. Repeating the current status is a no-op, not an error.
   */
  async updateStatus(id: string, status: LifecycleStatus): Promise<MatchRow> {
    // hasOwn: a plain `in`/index lookup would accept keys like "constructor".
    if (!Object.hasOwn(PREVIOUS_STATUS, status)) {
      throw new ServiceError(`Invalid match status: ${status}`, 400, "INVALID_STATUS");
    }

    const [updated] = await this.db
      .update(matches)
      .set(
        status === "live"
          ? // coalesce keeps the original kick-off time if a retry arrives later
            { status, startedAt: sql`coalesce(${matches.startedAt}, now())` }
          : { status, completedAt: sql`now()` },
      )
      .where(and(eq(matches.id, id), eq(matches.status, PREVIOUS_STATUS[status])))
      .returning();
    if (updated) return updated;

    // Nothing updated: either the match is missing, already there, or in the wrong state.
    const current = await this.requireMatch(id);
    if (current.status === status) return current;
    throw new ServiceError(
      `Cannot move match ${id} from ${current.status} to ${status}`,
      409,
      "INVALID_TRANSITION",
    );
  }

  /**
   * One statement, so the match row (including currentSeq) and its innings counters come
   * from the same snapshot. Two separate queries could straddle a ball being written and
   * return a scoreboard that disagrees with currentSeq.
   */
  async getScoreboard(matchId: string): Promise<Scoreboard> {
    const rows = await this.db
      .select({ match: matches, innings })
      .from(matches)
      .leftJoin(
        innings,
        and(eq(innings.matchId, matches.id), eq(innings.cycleStart, matches.cycleStart)),
      )
      .where(eq(matches.id, matchId))
      .orderBy(asc(innings.inningsNumber));

    const match = rows[0]?.match;
    if (!match) throw new ServiceError(`Match ${matchId} not found`, 404, "MATCH_NOT_FOUND");

    return buildScoreboard(
      match,
      rows.flatMap((row) => (row.innings ? [row.innings] : [])),
    );
  }
}

export function buildScoreboard(match: MatchRow, rows: InningsRow[]): Scoreboard {
  const summaries = rows.map((row) => {
    const innings = toInningsSummary(row);
    const code = match.providerInfo?.[row.battingTeam === match.homeTeam ? "home" : "away"].code;
    return code ? { ...innings, battingCode: code } : innings;
  });
  return {
    ...(match.id.startsWith("sm-") ? { revision: match.updatedAt.getTime() } : {}),
    ...(match.providerInfo ? { providerInfo: match.providerInfo } : {}),
    matchId: match.id,
    title: match.title,
    status: match.status,
    currentInnings: match.currentInnings,
    totalInnings: match.totalInnings,
    oversPerInnings: match.oversPerInnings,
    currentSeq: match.currentSeq,
    cycleStart: match.cycleStart,
    innings: summaries,
    current: summaries.find((s) => s.inningsNumber === match.currentInnings) ?? null,
  };
}
