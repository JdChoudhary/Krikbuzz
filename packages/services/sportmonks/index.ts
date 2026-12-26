import { enqueueWicket } from "../push";
import { isDeepStrictEqual } from "node:util";
import defaultDb, { innings, matches, sql, eq, outbox } from "@repo/database";

import { buildScoreboard } from "../match";
import { ServiceError } from "../errors";
import { SportMonksClient } from "./client";
import { mapSportMonksFixture, type SportMonksMatchRecord } from "./model";

type Database = typeof defaultDb;
const DAY_MS = 86_400_000;
const INCLUDE = "localteam,visitorteam,venue,runs,scoreboards";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateWindow(from?: string, to?: string) {
  if (from && !ISO_DATE.test(from)) {
    throw new ServiceError("from must use YYYY-MM-DD.", 400, "INVALID_DATE");
  }
  if (to && !ISO_DATE.test(to)) {
    throw new ServiceError("to must use YYYY-MM-DD.", 400, "INVALID_DATE");
  }
  const today = Date.now();
  const start = from ?? new Date(today - DAY_MS).toISOString().slice(0, 10);
  const end = to ?? new Date(today + 7 * DAY_MS).toISOString().slice(0, 10);
  if (start > end) throw new ServiceError("from must be before to.", 400, "INVALID_DATE");
  return { from: start, to: end };
}

export interface SportMonksSyncResult {
  fixturesFound: number;
  imported: number;
  skipped: number;
  matches: Array<{ id: string; title: string; status: SportMonksMatchRecord["status"] }>;
}

export class SportMonksService {
  constructor(
    private readonly db: Database = defaultDb,
    private readonly client: SportMonksClient = new SportMonksClient(),
  ) {}

  get remaining() {
    return this.client.remaining;
  }
  async syncLive() {
    const requestedAt = Date.now();
    return this.save(await this.client.live(INCLUDE), requestedAt);
  }

  async syncFixtures(
    input: { fixtureId?: number; from?: string; to?: string } = {},
  ): Promise<SportMonksSyncResult> {
    const requestedAt = Date.now();
    let fixtures: unknown[];
    if (input.fixtureId !== undefined) {
      if (!Number.isInteger(input.fixtureId) || input.fixtureId <= 0) {
        throw new ServiceError("fixtureId must be a positive integer.", 400, "INVALID_FIXTURE_ID");
      }
      fixtures = [await this.client.fixture(input.fixtureId, INCLUDE)];
    } else {
      const { from, to } = dateWindow(input.from, input.to);
      fixtures = await this.client.fixtures({ include: INCLUDE, from, to });
    }

    return this.save(fixtures, requestedAt);
  }

  private async save(fixtures: unknown[], requestedAt: number): Promise<SportMonksSyncResult> {
    let imported = 0;
    let skipped = 0;
    const saved: SportMonksSyncResult["matches"] = [];
    for (const fixture of fixtures) {
      const record = mapSportMonksFixture(fixture);
      if (!record) {
        skipped += 1;
        continue;
      }
      await this.persist(record, requestedAt);
      imported += 1;
      saved.push({ id: record.id, title: record.title, status: record.status });
    }
    return { fixturesFound: fixtures.length, imported, skipped, matches: saved };
  }

  private async persist(record: SportMonksMatchRecord, requestedAt: number) {
    const { innings: rows, ...fields } = record;
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${record.id}))`);
      const [prior] = await tx
        .select()
        .from(matches)
        .where(eq(matches.id, record.id))
        .for("update");
      if (
        prior &&
        (prior.currentSeq !== 0 ||
          prior.seedOwned ||
          prior.updatedAt.getTime() > requestedAt ||
          (prior.status === "completed" && record.status !== "completed") ||
          (prior.status === "live" && record.status === "upcoming"))
      )
        return;
      const existing = prior
        ? await tx.select().from(innings).where(eq(innings.matchId, record.id))
        : [];
      if (existing.some((old) => !rows.some((row) => row.inningsNumber === old.inningsNumber)))
        return;
      if (
        prior &&
        sameFields(prior, fields) &&
        rows.every((row) => existing.some((old) => sameFields(old, row)))
      )
        return;
      const updatedAt = new Date();
      const values = {
        ...fields,
        updatedAt,
        completedAt: record.status === "completed" ? (prior?.completedAt ?? updatedAt) : null,
      };
      const [match] = await tx
        .insert(matches)
        .values(values)
        .onConflictDoUpdate({ target: matches.id, set: values })
        .returning();
      if (!match) throw new Error("Missing imported match");
      const saved = [];
      for (const row of rows) {
        const old = existing.find((i) => i.inningsNumber === row.inningsNumber);
        const value = {
          ...row,
          matchId: match.id,
          cycleStart: 0,
          updatedAt,
          completedAt: row.status === "completed" ? (old?.completedAt ?? updatedAt) : null,
        };
        const [inning] = await tx
          .insert(innings)
          .values(value)
          .onConflictDoUpdate({
            target: [innings.matchId, innings.cycleStart, innings.inningsNumber],
            set: value,
          })
          .returning();
        if (!inning) throw new Error("Missing imported innings");
        saved.push(inning);
        // Never notify for historical imports or an opening snapshot mid-match.
        if (
          prior?.status === "live" &&
          row.inningsNumber === record.currentInnings &&
          row.totalWickets > (old?.totalWickets ?? 0)
        ) {
          await enqueueWicket(
            tx,
            match.id,
            "Wicket! " + match.title,
            row.battingTeam +
              " " +
              row.totalRuns +
              "/" +
              row.totalWickets +
              " (" +
              Math.floor(row.legalBalls / 6) +
              "." +
              (row.legalBalls % 6) +
              " overs)",
          );
        }
      }
      if (prior || match.status === "live") {
        await tx.insert(outbox).values({
          matchId: match.id,
          destination: "broadcast",
          payload: {
            type: "score",
            matchId: match.id,
            revision: updatedAt.getTime(),
            scoreboard: buildScoreboard(match, saved),
          },
        });
      }
    });
  }
}

function sameFields<T extends object>(stored: T, fields: Partial<T>) {
  return (Object.keys(fields) as (keyof T)[]).every((key) =>
    isDeepStrictEqual(stored[key], fields[key]),
  );
}
