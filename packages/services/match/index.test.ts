import db, { innings, matches, sql, inArray, eq } from "@repo/database";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { ServiceError } from "../errors";
import { MatchService } from "./index";

const svc = new MatchService();
const base = { id: "m1", title: "A v B", homeTeam: "A", awayTeam: "B" };

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (e) {
    assert.ok(e instanceof ServiceError);
    return e as ServiceError;
  }
  throw new Error("expected the call to reject");
}

export function registerMatchTests(schema: string) {
  describe("Match service", () => {
    before(async () => {
      const [row] = await db
        .select({ schema: sql<string>`current_schema()` })
        .from(sql`(values(1)) as one(n)`);
      if (!/^feed_[a-f0-9]{32}$/.test(schema) || row?.schema !== schema)
        throw new Error("Use the isolated integration test runner");
    });
    after(async () => {
      if ((await db.$client.query("select current_schema() as name")).rows[0].name === schema)
        await db.delete(matches).where(inArray(matches.id, ["m1", "demo"]));
    });
    beforeEach(async () => {
      await db.delete(matches).where(inArray(matches.id, ["m1", "demo"]));
    });

    describe("createMatch", () => {
      it("applies defaults, trims, and leaves startedAt null for upcoming", async () => {
        const m = await svc.createMatch({ ...base, title: "  A v B " });
        assert.partialDeepStrictEqual(m, {
          title: "A v B",
          status: "upcoming",
          oversPerInnings: 20,
          totalInnings: 2,
          venue: null,
        });
        assert.equal(m.startedAt, null);
      });

      it("stamps startedAt when created live", async () => {
        const m = await svc.createMatch({ ...base, status: "live" });
        assert.ok(m.startedAt instanceof Date);
      });

      it("returns 409 for a duplicate id instead of leaking a DB error", async () => {
        await svc.createMatch(base);
        const err = await failure(svc.createMatch(base));
        assert.deepEqual([err.statusCode, err.code], [409, "MATCH_EXISTS"]);
      });

      it("returns 400 for invalid input", async () => {
        const err = await failure(svc.createMatch({ ...base, awayTeam: "a" }));
        assert.deepEqual([err.statusCode, err.code], [400, "INVALID_MATCH"]);
      });
    });

    describe("ensureDemoMatch", () => {
      it("is idempotent, including when called concurrently", async () => {
        const results = await Promise.all([
          svc.ensureDemoMatch(),
          svc.ensureDemoMatch(),
          svc.ensureDemoMatch(),
        ]);
        assert.deepEqual(new Set(results.map((r) => r.id)), new Set(["demo"]));
        assert.equal((await svc.listMatches()).length, 1);
        assert.equal(results[0]!.status, "live");
      });
    });

    describe("updateStatus", () => {
      it("walks upcoming -> live -> completed and stamps each time once", async () => {
        await svc.createMatch(base);
        const live = await svc.updateStatus("m1", "live");
        assert.equal(live.status, "live");
        assert.ok(live.startedAt instanceof Date);

        const done = await svc.updateStatus("m1", "completed");
        assert.equal(done.status, "completed");
        assert.ok(done.completedAt instanceof Date);
        assert.deepEqual(done.startedAt, live.startedAt);
      });

      it("is idempotent and keeps the original startedAt", async () => {
        await svc.createMatch(base);
        const first = await svc.updateStatus("m1", "live");
        const again = await svc.updateStatus("m1", "live");
        assert.deepEqual(again.startedAt, first.startedAt);
      });

      it("rejects illegal transitions with 409", async () => {
        await svc.createMatch(base);
        assert.equal(
          (await failure(svc.updateStatus("m1", "completed"))).code,
          "INVALID_TRANSITION",
        ); // upcoming -> completed
        await svc.updateStatus("m1", "live");
        await svc.updateStatus("m1", "completed");
        const err = await failure(svc.updateStatus("m1", "live")); // completed -> live
        assert.deepEqual([err.statusCode, err.code], [409, "INVALID_TRANSITION"]);
      });

      it("404s for a missing match and 400s for a bogus status", async () => {
        assert.equal((await failure(svc.updateStatus("nope", "live"))).statusCode, 404);
        // @ts-expect-error runtime guard for untyped callers
        assert.equal((await failure(svc.updateStatus("m1", "constructor"))).code, "INVALID_STATUS");
      });
    });

    describe("getScoreboard", () => {
      it("returns innings in order with derived overs and run rate, and picks the current one", async () => {
        await svc.createMatch({ ...base, status: "live" });
        // inserted out of order on purpose
        await db.insert(innings).values([
          {
            matchId: "m1",
            inningsNumber: 2,
            battingTeam: "B",
            bowlingTeam: "A",
            totalRuns: 10,
            legalBalls: 6,
            targetRuns: 46,
          },
          {
            matchId: "m1",
            inningsNumber: 1,
            battingTeam: "A",
            bowlingTeam: "B",
            totalRuns: 45,
            totalWickets: 3,
            legalBalls: 22,
            extras: 4,
            status: "completed",
          },
        ]);
        await db
          .update(matches)
          .set({ currentInnings: 2, currentSeq: 28 })
          .where(eq(matches.id, "m1"));

        const sb = await svc.getScoreboard("m1");
        assert.deepEqual(
          sb.innings.map((i) => i.inningsNumber),
          [1, 2],
        );
        assert.partialDeepStrictEqual(sb.innings[0], {
          overs: "3.4",
          runRate: 12.27,
          totalWickets: 3,
          extras: 4,
          status: "completed",
        });
        assert.partialDeepStrictEqual(sb.current, {
          inningsNumber: 2,
          overs: "1.0",
          runRate: 10,
          targetRuns: 46,
        });
        assert.partialDeepStrictEqual(sb, { matchId: "m1", currentSeq: 28, status: "live" });
      });

      it("handles a match with no innings yet", async () => {
        await svc.createMatch(base);
        const sb = await svc.getScoreboard("m1");
        assert.deepEqual(sb.innings, []);
        assert.equal(sb.current, null);
      });

      it("404s for an unknown match", async () => {
        assert.equal((await failure(svc.getScoreboard("nope"))).code, "MATCH_NOT_FOUND");
      });
    });
  });
}
