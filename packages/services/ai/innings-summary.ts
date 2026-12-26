import db, {
  and,
  asc,
  balls,
  eq,
  innings,
  inningsSummaries,
  sql,
} from "@repo/database";
import { ServiceError } from "../errors";
import { generateInningsSummary } from "./innings-summary-facts";
import type { Model } from "./provider";

export { buildInningsFacts, generateInningsSummary } from "./innings-summary-facts";

export async function summarizeInnings(matchId: string, inningsId: string, model: Model) {
  const [inningsRow] = await db
    .select()
    .from(innings)
    .where(and(eq(innings.matchId, matchId), eq(innings.id, inningsId)))
    .limit(1);
  if (!inningsRow) throw new ServiceError("Innings not found", 404, "INNINGS_NOT_FOUND");
  const rows = await db
    .select()
    .from(balls)
    .where(and(eq(balls.matchId, matchId), eq(balls.inningsId, inningsId)))
    .orderBy(asc(balls.seq));
  const generated = await generateInningsSummary(model, inningsRow, rows);
  const [saved] = await db
    .insert(inningsSummaries)
    .values({
      matchId,
      inningsId,
      summary: generated.summary,
      highlights: generated.highlights,
      status: "ready",
      model: generated.model,
      error: null,
    })
    .onConflictDoUpdate({
      target: inningsSummaries.inningsId,
      set: {
        summary: generated.summary,
        highlights: generated.highlights,
        status: "ready",
        model: generated.model,
        error: null,
        updatedAt: sql`now()`,
      },
    })
    .returning();
  return saved!;
}

export async function processInningsSummaries(model: Model) {
  const jobs = await db.transaction(async (tx) => {
    const due = tx
      .select({ id: inningsSummaries.id })
      .from(inningsSummaries)
      .where(
        and(
          eq(inningsSummaries.status, "pending"),
          sql`${inningsSummaries.updatedAt} <= now()`,
        ),
      )
      .orderBy(asc(inningsSummaries.createdAt), asc(inningsSummaries.id))
      .limit(4)
      .for("update", { skipLocked: true });
    return tx
      .update(inningsSummaries)
      .set({ updatedAt: sql`date_trunc('milliseconds',now()) + interval '15 seconds'` })
      .where(sql`${inningsSummaries.id} in (${due})`)
      .returning();
  });
  if (!jobs.length) return;
  await Promise.all(
    jobs.map(async (job) => {
      try {
        const [inningsRow] = await db
          .select()
          .from(innings)
          .where(
            and(
              eq(innings.id, job.inningsId),
              eq(innings.matchId, job.matchId),
              eq(innings.status, "completed"),
            ),
          )
          .limit(1);
        if (!inningsRow) {
          await db
            .update(inningsSummaries)
            .set({ status: "failed", error: "Innings not completed", updatedAt: sql`now()` })
            .where(and(eq(inningsSummaries.id, job.id), eq(inningsSummaries.status, "pending")));
          return;
        }
        const rows = await db
          .select()
          .from(balls)
          .where(and(eq(balls.matchId, job.matchId), eq(balls.inningsId, job.inningsId)))
          .orderBy(asc(balls.seq));
        const generated = await generateInningsSummary(model, inningsRow, rows);
        await db
          .update(inningsSummaries)
          .set({ ...generated, status: "ready", error: null, updatedAt: sql`now()` })
          .where(
            and(
              eq(inningsSummaries.id, job.id),
              eq(inningsSummaries.status, "pending"),
              eq(inningsSummaries.updatedAt, job.updatedAt),
            ),
          );
      } catch (error) {
        await db
          .update(inningsSummaries)
          .set({
            status: "failed",
            error: error instanceof Error ? error.message.slice(0, 200) : "Summary failed",
            updatedAt: sql`now()`,
          })
          .where(
            and(
              eq(inningsSummaries.id, job.id),
              eq(inningsSummaries.status, "pending"),
              eq(inningsSummaries.updatedAt, job.updatedAt),
            ),
          );
      }
    }),
  );
}

// Older writers or seeded fixtures may complete innings without enqueuing a summary.
export async function backfillInningsSummaries() {
  await db.execute(sql`insert into ${inningsSummaries} (match_id,innings_id)
 select i.match_id,i.id from ${innings} i
 where i.status='completed' and i.match_id not like 'sm-%'
   and not exists (select 1 from ${inningsSummaries} s where s.innings_id=i.id)
 order by i.completed_at nulls last, i.id limit 50
 on conflict (innings_id) do nothing`);
}
