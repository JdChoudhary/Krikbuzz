import db, { and, asc, eq, lte, outbox, sql } from "@repo/database";
import { eventSchema, type MatchEvent } from "@repo/realtime";

export const BATCH_SIZE = 50;

// Lease due broadcasts without holding a database connection over Redis I/O.
export async function claimBroadcasts() {
  return db.transaction(async (tx) => {
    const due = tx
      .select({ id: outbox.id })
      .from(outbox)
      .where(and(eq(outbox.destination, "broadcast"), lte(outbox.availableAt, sql`now()`)))
      .orderBy(asc(outbox.availableAt), asc(outbox.id))
      .limit(BATCH_SIZE)
      .for("update", { skipLocked: true });
    return tx
      .update(outbox)
      .set({
        attempts: sql`${outbox.attempts} + 1`,
        availableAt: sql`now() + interval '30 seconds'`,
      })
      .where(sql`${outbox.id} in (${due})`)
      .returning();
  });
}

export async function dispatchBroadcast(
  row: typeof outbox.$inferSelect,
  publish: (event: MatchEvent) => Promise<void>,
) {
  // An expired lease must never acknowledge a later worker's claim.
  const owned = and(eq(outbox.id, row.id), eq(outbox.attempts, row.attempts));
  try {
    const event = eventSchema.parse(row.payload);
    if (event.matchId !== row.matchId) throw new Error("Mismatched broadcast topic");
    await publish(event);
    await db.delete(outbox).where(owned);
  } catch {
    const retrySeconds = Math.min(60, 2 ** row.attempts);
    console.warn("Retrying broadcast", row.id, row.attempts);
    await db
      .update(outbox)
      .set({ availableAt: sql`now() + ${retrySeconds}::int * interval '1 second'` })
      .where(owned);
  }
}
