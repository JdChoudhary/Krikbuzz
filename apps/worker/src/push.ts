import db, {
  and,
  eq,
  lte,
  gt,
  inArray,
  asc,
  outbox,
  pushSubscriptions as devices,
  wicketFollows as follows,
  sql,
} from "@repo/database";
import { allowedEndpoint } from "@repo/services";
import webpush from "web-push";
import { z } from "zod";
import { setTimeout as wait } from "node:timers/promises";

const pageSize = 25;
const ttl = 120;
const jobSchema = z.object({
  type: z.literal("wicket"),
  title: z.string(),
  body: z.string(),
  cursor: z.string().uuid().optional(),
  retry: z.array(z.string().uuid()).optional(),
  round: z.number().default(0),
  eventId: z.string().optional(),
});
type Send = (
  device: webpush.PushSubscription,
  payload: string,
  options: webpush.RequestOptions,
) => Promise<unknown>;

export async function deliverPage(send: Send = webpush.sendNotification.bind(webpush)) {
  const job = await db.transaction(async (tx) => {
    const [due] = await tx
      .select({ id: outbox.id })
      .from(outbox)
      .where(
        and(
          eq(outbox.destination, "job"),
          sql`${outbox.payload}->>'type'='wicket'`,
          lte(outbox.availableAt, sql`now()`),
        ),
      )
      .orderBy(asc(outbox.availableAt), asc(outbox.id))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!due) return;
    const [claimed] = await tx
      .update(outbox)
      .set({ availableAt: sql`now()+interval '30 seconds'`, attempts: sql`${outbox.attempts}+1` })
      .where(eq(outbox.id, due.id))
      .returning();
    return claimed;
  });
  if (!job) return false;
  const owned = and(eq(outbox.id, job.id), eq(outbox.attempts, job.attempts));
  const parsed = jobSchema.safeParse(job.payload);
  const remaining = ttl - Math.floor((Date.now() - job.createdAt.getTime()) / 1000);
  if (!parsed.success || remaining <= 0) {
    await db.delete(outbox).where(owned);
    return true;
  }
  const data = parsed.data;
  const eventId = data.eventId ?? job.id;
  const payload = JSON.stringify({
    type: "wicket",
    eventId,
    matchId: job.matchId,
    title: data.title,
    body: data.body,
  });
  const recipients = await db
    .select({
      id: devices.id,
      endpoint: devices.endpoint,
      auth: devices.auth,
      p256dh: devices.p256dh,
    })
    .from(follows)
    .innerJoin(devices, eq(follows.subscriptionId, devices.id))
    .where(
      and(
        eq(follows.matchId, job.matchId),
        sql`${follows.createdAt} <= (select created_at from ${outbox} where id=${job.id})`,
        data.retry
          ? inArray(devices.id, data.retry)
          : data.cursor
            ? gt(devices.id, data.cursor)
            : undefined,
      ),
    )
    .orderBy(asc(devices.id))
    .limit(pageSize);
  const expired: string[] = [],
    retry: string[] = [];
  await Promise.all(
    recipients.map(async ({ id, endpoint, p256dh, auth }) => {
      if (!allowedEndpoint(endpoint)) {
        expired.push(id);
        return;
      }
      try {
        await send({ endpoint, keys: { auth, p256dh } }, payload, {
          TTL: Math.min(ttl, remaining),
          urgency: "high",
          timeout: 5000,
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 410 || status === 404) expired.push(id);
        else if (!status || status === 429 || status === 408 || status >= 500) retry.push(id);
        else console.warn("Push provider rejected a delivery", status);
      }
    }),
  );
  await db.transaction(async (tx) => {
    const [lease] = await tx.select({ id: outbox.id }).from(outbox).where(owned).for("update");
    if (!lease) return;
    if (expired.length) await tx.delete(devices).where(inArray(devices.id, expired));
    if (retry.length && data.round < 3) {
      await tx
        .insert(outbox)
        .values({
          matchId: job.matchId,
          destination: "job",
          createdAt: job.createdAt,
          availableAt: new Date(Date.now() + 5000 * 2 ** data.round),
          payload: { ...data, eventId, retry, round: data.round + 1 },
        });
    }
    if (!data.retry && recipients.length === pageSize) {
      await tx
        .update(outbox)
        .set({ availableAt: sql`now()`, payload: { ...data, cursor: recipients.at(-1)!.id } })
        .where(owned);
    } else await tx.delete(outbox).where(owned);
  });
  return true;
}

export function startPush() {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (!subject || !pub || !priv)
    throw new Error("Set VAPID_SUBJECT, VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY for push");
  webpush.setVapidDetails(subject, pub, priv);
  let stopped = false;
  const running = (async () => {
    while (!stopped) {
      try {
        if (!(await deliverPage())) await wait(750);
      } catch {
        console.warn("Wicket notification delivery deferred");
        await wait(2000);
      }
    }
  })();
  return async () => {
    stopped = true;
    await running;
  };
}
