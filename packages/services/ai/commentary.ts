import db, {
  and,
  asc,
  ballCommentary,
  balls,
  desc,
  eq,
  gt,
  inArray,
  matches,
  sql,
} from "@repo/database";
import type { Model } from "./provider";

import { generateCommentary, reuseCommentary } from "./generate-commentary";
import { localizedFallbackLine, type CommentaryLanguage } from "./delivery-phrases";
export {
  COMMENTARY_LANGUAGES,
  deliveryPhrases,
  localizedFallbackLine,
  type CommentaryLanguage,
} from "./delivery-phrases";

export async function listCommentary(
  matchId: string,
  since?: number,
  limit = 50,
  lang: CommentaryLanguage = "en",
) {
  const rows = await db
    .select({
      ball: balls,
      content: ballCommentary.content,
      translations: ballCommentary.translations,
      model: ballCommentary.model,
    })
    .from(balls)
    .innerJoin(matches, eq(matches.id, balls.matchId))
    .leftJoin(ballCommentary, eq(ballCommentary.ballId, balls.id))
    .where(
      and(
        eq(balls.matchId, matchId),
        since === undefined ? eq(balls.cycleStart, matches.cycleStart) : gt(balls.seq, since),
      ),
    )
    .orderBy(since === undefined ? desc(balls.seq) : asc(balls.seq))
    .limit(limit);
  if (since === undefined) rows.reverse();
  return rows.map(({ ball, content, translations, model }) => {
    const localized =
      translations?.[lang] ||
      (lang === "en" ? content : undefined) ||
      localizedFallbackLine(ball, lang);
    return {
      ballId: ball.id,
      seq: ball.seq,
      innings: ball.inningsNumber,
      over: ball.overNumber,
      ballInOver: ball.ballInOver,
      content: localized,
      lang,
      model: lang !== "en" && model?.startsWith("cached:") ? "template" : (model ?? "template"),
    };
  });
}

// Per-model rate pacing & exponential 429 cooldown. Processing 1 job at a time
// avoids bursting past free-tier RPM limits when multiple balls are pending.
type ThrottleState = { nextAllowedAt: number; streak: number };
const throttle = new WeakMap<NonNullable<Model>, ThrottleState>();

function commentaryMinIntervalMs() {
  const parsed = Number(process.env.COMMENTARY_MIN_INTERVAL_MS);
  if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  return 600000;
}

export async function processCommentary(model: Model) {
  const now = Date.now();
  const state = model ? (throttle.get(model) ?? { nextAllowedAt: 0, streak: 0 }) : undefined;
  if (state && state.nextAllowedAt > now) return;
  const jobs = await db.transaction(async (tx) => {
    const due = tx
      .select({ id: ballCommentary.id })
      .from(ballCommentary)
      .where(and(eq(ballCommentary.status, "pending"), sql`${ballCommentary.updatedAt} <= now()`))
      // After downtime, serve the live feed before catching up on older deliveries.
      .orderBy(desc(ballCommentary.createdAt), desc(ballCommentary.id))
      .limit(model ? 1 : 4)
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
  if (model && state) {
    throttle.set(model, {
      nextAllowedAt: Date.now() + commentaryMinIntervalMs(),
      streak: state.streak,
    });
  }
  await Promise.all(
    jobs.map(async (job) => {
      const ball = deliveries.find((row) => row.id === job.ballId);
      if (!ball) return;
      const line = await generateCommentary(model, ball, {
        functionId: "match.commentary",
        traceName: "match.commentary",
        sessionId: "match:" + ball.matchId,
        tags: ["match", "commentary"],
        metadata: {
          matchId: ball.matchId,
          ballId: ball.id,
          seq: String(ball.seq),
          innings: String(ball.inningsNumber),
        },
      });
      if (!line) {
        if (model) {
          const prev = throttle.get(model)?.streak ?? 0;
          const nextStreak = Math.min(prev + 1, 3);
          const backoffMs = Math.min(60_000, 15_000 * 2 ** (nextStreak - 1));
          throttle.set(model, { nextAllowedAt: Date.now() + backoffMs, streak: nextStreak });
        }
        return;
      }
      if (model) {
        throttle.set(model, {
          nextAllowedAt: Math.max(
            throttle.get(model)?.nextAllowedAt ?? 0,
            Date.now() + commentaryMinIntervalMs(),
          ),
          streak: 0,
        });
      }
      await db
        .update(ballCommentary)
        .set({
          content: line.content,
          translations: line.translations,
          model: line.model,
          status: "ready",
          updatedAt: sql`now()`,
        })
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

// Persist live lines independently of network requests. Locks cover only the local batch.
export async function writeCachedCommentary() {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: ballCommentary.id, ball: balls })
      .from(ballCommentary)
      .innerJoin(balls, eq(balls.id, ballCommentary.ballId))
      .where(and(eq(ballCommentary.status, "pending"), sql`${ballCommentary.updatedAt} <= now()`))
      .orderBy(desc(ballCommentary.createdAt))
      .limit(200)
      .for("update", { of: ballCommentary, skipLocked: true });
    if (!rows.length) return 0;
    const lines = rows.map(({ id, ball }) => {
      const line = reuseCommentary(ball);
      return {
        id,
        model: line?.model ?? "template",
        translations: line?.translations ?? { en: localizedFallbackLine(ball, "en") },
      };
    });
    await tx.execute(sql`update ${ballCommentary} c set content=x.translations->>'en',translations=x.translations,
 model=x.model,status='ready',updated_at=now()
 from jsonb_to_recordset(${JSON.stringify(lines)}::jsonb) as x(id uuid,model text,translations jsonb)
 where c.id=x.id`);
    return rows.length;
  });
}

// A separate, low-frequency lane upgrades unusual outcomes first. Never replace
// a verified call with an error, invalid output or a template.
export async function refreshCommentary(model: Model) {
  if (!model) return;
  const interval = Math.max(180000, commentaryMinIntervalMs());
  const job = await db.transaction(async (tx) => {
    const lock = await tx.execute(sql`select pg_try_advisory_xact_lock(721483905) as acquired`);
    if (Array.isArray(lock) || !lock.rows[0]?.acquired) return;
    const [recent] = await tx
      .select({ id: ballCommentary.id })
      .from(ballCommentary)
      .where(
        sql`(${ballCommentary.model}=${model.name} or ${ballCommentary.error}='refresh')
 and ${ballCommentary.updatedAt} > now() - ${interval} * interval '1 millisecond'`,
      )
      .limit(1);
    if (recent) return;
    const [row] = await tx
      .select({ id: ballCommentary.id, ball: balls })
      .from(ballCommentary)
      .innerJoin(balls, eq(balls.id, ballCommentary.ballId))
      .where(
        sql`${ballCommentary.status}='ready' and (${ballCommentary.model} like 'cached:%' or ${ballCommentary.model}='template')
 and ${ballCommentary.createdAt} > now() - interval '1 hour'`,
      )
      .orderBy(desc(sql`${ballCommentary.model}='template'`), desc(ballCommentary.createdAt))
      .limit(1)
      .for("update", { of: ballCommentary, skipLocked: true });
    if (!row) return;
    await tx
      .update(ballCommentary)
      .set({ error: "refresh", updatedAt: sql`now()` })
      .where(eq(ballCommentary.id, row.id));
    return row;
  });
  if (!job) return;
  const line = await generateCommentary(model, job.ball, {
    functionId: "match.commentary",
    traceName: "match.commentary",
  });
  if (!line || line.model === "template") return;
  await db
    .update(ballCommentary)
    .set({ ...line, error: null, updatedAt: sql`now()` })
    .where(eq(ballCommentary.id, job.id));
}
