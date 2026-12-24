import db, { and, asc, ballCommentary, balls, desc, eq, gt, inArray, sql } from "@repo/database";
import { compose, type Model } from "./provider";

type Ball = typeof balls.$inferSelect;
function clean(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function deliveryPhrases(ball: Ball) {
  const bowler = clean(ball.bowler || "The bowler");
  const batter = clean(ball.striker || "the batter");
  const lead = [bowler + " to " + batter + ".", batter + " faces " + bowler + "."];
  const runs = ball.runs === 0 ? "No run." : ball.runs === 1 ? "One run." : ball.runs + " runs.";
  const type = {
    legal: "",
    wide: "Wide! ",
    no_ball: "No-ball! ",
    bye: "Byes. ",
    leg_bye: "Leg byes. ",
  }[ball.deliveryType];
  const wicket = ball.isWicket
    ? "Wicket! " + (ball.dismissedPlayer ? clean(ball.dismissedPlayer) + " is out. " : "")
    : "";
  const outcome = type + wicket + runs;
  const alternatives = [outcome];
  if (!type && !wicket) {
    if (!ball.runs) alternatives.push("A dot ball.");
    else alternatives.push(ball.runs === 1 ? "A single." : ball.runs + " runs added.");
  }
  return [lead, alternatives];
}

export async function listCommentary(matchId: string, since?: number, limit = 50) {
  const rows = await db
    .select({ ball: balls, content: ballCommentary.content, model: ballCommentary.model })
    .from(balls)
    .leftJoin(ballCommentary, eq(ballCommentary.ballId, balls.id))
    .where(and(eq(balls.matchId, matchId), since === undefined ? undefined : gt(balls.seq, since)))
    .orderBy(since === undefined ? desc(balls.seq) : asc(balls.seq))
    .limit(limit);
  if (since === undefined) rows.reverse();
  return rows.map(({ ball, content, model }) => ({
    ballId: ball.id,
    seq: ball.seq,
    innings: ball.inningsNumber,
    over: ball.overNumber,
    ballInOver: ball.ballInOver,
    content:
      content ||
      deliveryPhrases(ball)
        .map((p) => p[0])
        .join(" "),
    model: model ?? "template",
  }));
}

// The lease expires if a replica stops mid-request. Set millisecond precision
// so the returned timestamp can fence a late response through the JS driver.
export async function processCommentary(model: Model) {
  const jobs = await db.transaction(async (tx) => {
    const due = tx
      .select({ id: ballCommentary.id })
      .from(ballCommentary)
      .where(and(eq(ballCommentary.status, "pending"), sql`${ballCommentary.updatedAt} <= now()`))
      .orderBy(asc(ballCommentary.createdAt), asc(ballCommentary.id))
      .limit(4)
      .for("update", { skipLocked: true });
    return tx
      .update(ballCommentary)
      .set({ updatedAt: sql`date_trunc('milliseconds',now()) + interval '15 seconds'` })
      .where(sql`${ballCommentary.id} in (${due})`)
      .returning();
  });
  if (!jobs.length) return;
  const deliveries = await db
    .select()
    .from(balls)
    .where(
      inArray(
        balls.id,
        jobs.map((job) => job.ballId),
      ),
    );
  await Promise.all(
    jobs.map(async (job) => {
      const ball = deliveries.find((row) => row.id === job.ballId);
      if (!ball) return;
      const line = await compose(
        model,
        "Write a concise ball-by-ball commentary line.",
        deliveryPhrases(ball),
      );
      await db
        .update(ballCommentary)
        .set({ ...line, status: "ready", updatedAt: sql`now()` })
        .where(
          and(
            eq(ballCommentary.id, job.id),
            eq(ballCommentary.status, "pending"),
            eq(ballCommentary.updatedAt, job.updatedAt),
          ),
        );
    }),
  );
}

// Older writers may commit balls without enqueuing a line.
export async function backfillCommentary() {
  await db.execute(sql`insert into ${ballCommentary} (match_id,ball_id)
 select b.match_id,b.id from ${balls} b
 where not exists (select 1 from ${ballCommentary} c where c.ball_id=b.id)
 order by b.created_at limit 100 on conflict (ball_id) do nothing`);
}
