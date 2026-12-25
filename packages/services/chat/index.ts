import db, {
  and,
  chatMessages,
  count,
  desc,
  eq,
  gte,
  matches,
  outbox,
  sql,
  user,
} from "@repo/database";
import { chatSignal } from "@repo/realtime";
import { ServiceError } from "../errors";
import {
  CHAT_MAX_LENGTH,
  CHAT_RATE_LIMIT_MAX,
  CHAT_RATE_LIMIT_WINDOW_MS,
  type ChatModerator,
  type PostChatInput,
} from "./model";
import { createChatModerator } from "./moderation";

export class ChatService {
  constructor(private readonly moderate: ChatModerator = createChatModerator()) {}

  private async requireMatch(matchId: string) {
    const [match] = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.id, matchId));
    if (!match) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
  }

  async listRecent(matchId: string, limit = 50) {
    await this.requireMatch(matchId);
    const rows = await db
      .select({
        id: chatMessages.id,
        matchId: chatMessages.matchId,
        name: user.name,
        text: chatMessages.text,
        createdAt: chatMessages.createdAt,
      })
      .from(chatMessages)
      .innerJoin(user, eq(chatMessages.userId, user.id))
      .where(and(eq(chatMessages.matchId, matchId), eq(chatMessages.status, "visible")))
      .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
      .limit(Math.min(200, Math.max(1, limit)));
    return rows.reverse();
  }

  async postMessage({ matchId, userId, text: raw }: PostChatInput) {
    const text = raw.trim();
    if (!text || text.includes("\0") || text.length > CHAT_MAX_LENGTH)
      throw new ServiceError("Invalid chat message", 400, "INVALID_MESSAGE");
    await this.requireMatch(matchId);
    // Reserve a slot before spending provider quota. Pending messages stay
    // hidden even if this process exits during the moderation request.
    const pending = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${matchId}),hashtext(${userId}))`);
      const [recent] = await tx
        .select({ total: count() })
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.userId, userId),
            eq(chatMessages.matchId, matchId),
            gte(
              chatMessages.createdAt,
              sql`statement_timestamp() - ${CHAT_RATE_LIMIT_WINDOW_MS}::integer * interval '1 millisecond'`,
            ),
          ),
        );
      if (recent!.total >= CHAT_RATE_LIMIT_MAX)
        throw new ServiceError("Please slow down and try again.", 429, "CHAT_RATE_LIMITED");
      const [row] = await tx
        .insert(chatMessages)
        .values({
          matchId,
          userId,
          text,
          status: "blocked",
          moderationReason: "Unverified",
          createdAt: sql`statement_timestamp()`,
        })
        .returning({ id: chatMessages.id });
      return row!;
    });

    const blocked = await this.moderate(text, { matchId }).catch(() => {
      throw new ServiceError(
        "Moderation unavailable. Try again later.",
        503,
        "MODERATION_UNAVAILABLE",
      );
    });
    if (blocked) {
      await db
        .update(chatMessages)
        .set({ moderationReason: "Abuse" })
        .where(eq(chatMessages.id, pending.id));
      throw new ServiceError("Abusive messages are not allowed.", 422, "MESSAGE_BLOCKED");
    }
    return db.transaction(async (tx) => {
      const [message] = await tx
        .update(chatMessages)
        .set({ status: "visible", moderationReason: null })
        .where(eq(chatMessages.id, pending.id))
        .returning();
      if (!message) throw new ServiceError("Match changed during moderation", 409, "CHAT_RESET");
      const [author] = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId));
      await tx
        .insert(outbox)
        .values({
          matchId,
          destination: "broadcast",
          payload: chatSignal.parse({ type: "chat.message", matchId, messageId: message.id }),
        });
      return { id: message.id, matchId, text, name: author!.name, createdAt: message.createdAt };
    });
  }
}
