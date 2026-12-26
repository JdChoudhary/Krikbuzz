import db, {
  and,
  eq,
  matches,
  pushSubscriptions as devices,
  wicketFollows as follows,
  outbox,
  sql,
} from "@repo/database";
import { z } from "zod";
import { ServiceError } from "../errors";
import { ECDH } from "node:crypto";

// These are the only destinations the worker may POST to, including on retries.
export function allowedEndpoint(value: string) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      url.pathname === "/"
    )
      return false;
    const host = url.hostname;
    return (
      host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" ||
      host === "web.push.apple.com" ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com")
    );
  } catch {
    return false;
  }
}
export const deviceSchema = z.object({
  endpoint: z.string().max(2048).refine(allowedEndpoint, "Unsupported push provider"),
  auth: z.string().regex(/^[\w-]{22}$/),
  p256dh: z
    .string()
    .regex(/^[\w-]{87}$/)
    .refine((value) => {
      try {
        const bytes = Buffer.from(value, "base64url");
        return (
          bytes.length === 65 &&
          bytes[0] === 4 &&
          ECDH.convertKey(bytes, "prime256v1").length === 65
        );
      } catch {
        return false;
      }
    }),
});
export const pushInput = z.object({
  matchId: z.string().min(1).max(256),
  device: deviceSchema,
  action: z.enum(["status", "enable", "disable"]),
});

export async function managePush(
  userId: string,
  { matchId, device, action }: z.infer<typeof pushInput>,
) {
  return db.transaction(async (tx) => {
    const [match] = await tx
      .select({ status: matches.status })
      .from(matches)
      .where(eq(matches.id, matchId));
    if (!match) throw new ServiceError("Match not found", 404);
    const owner = and(
      eq(devices.userId, userId),
      eq(devices.endpoint, device.endpoint),
      eq(devices.auth, device.auth),
      eq(devices.p256dh, device.p256dh),
    );
    if (action === "enable") {
      if (!process.env.VAPID_PUBLIC_KEY) throw new ServiceError("Push unavailable", 503);
      if (match.status === "completed" && matchId !== "demo")
        throw new ServiceError("Match has ended", 409);
      const [row] = await tx
        .insert(devices)
        .values({ ...device, userId })
        .onConflictDoUpdate({
          target: devices.endpoint,
          set: { updatedAt: new Date() },
          setWhere: owner,
        })
        .returning({ id: devices.id });
      if (!row)
        throw new ServiceError(
          "This browser is registered to another account. Disable alerts there first.",
          409,
        );
      await tx.insert(follows).values({ subscriptionId: row.id, matchId }).onConflictDoNothing();
      return { enabled: true };
    }
    const [row] = await tx.select({ id: devices.id }).from(devices).where(owner).for("update");
    if (!row) return { enabled: false };
    const where = and(eq(follows.subscriptionId, row.id), eq(follows.matchId, matchId));
    if (action === "disable") {
      await tx.delete(follows).where(where);
      const [other] = await tx
        .select({ id: follows.subscriptionId })
        .from(follows)
        .where(eq(follows.subscriptionId, row.id))
        .limit(1);
      if (!other) await tx.delete(devices).where(eq(devices.id, row.id));
      return { enabled: false };
    }
    const [existing] = await tx.select({ id: follows.subscriptionId }).from(follows).where(where);
    return { enabled: Boolean(existing) };
  });
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function enqueueWicket(tx: Tx, matchId: string, title: string, body: string) {
  const payload = JSON.stringify({ type: "wicket", title, body });
  // No delivery work is created for matches without opted-in fans.
  await tx.execute(sql`insert into ${outbox} (match_id,destination,payload)
 select ${matchId},'job',${payload}::jsonb
 where exists (select 1 from ${follows} where match_id=${matchId})`);
}
