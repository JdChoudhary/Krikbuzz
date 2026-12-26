import db, {
  and,
  chatMessages,
  count,
  desc,
  eq,
  inArray,
  matchReactions,
  matches,
  sql,
  user,
} from "@repo/database";

import { ServiceError } from "../errors";
import { MatchService } from "../match";
import { DEMO_MATCH_ID } from "../match/model";
import {
  buildCrowdPulse,
  isCrowdMood,
  type CrowdMood,
  type CrowdPulse,
  type SeedDemoCrowdResult,
} from "./model";
import {
  DEMO_CROWD_FANS,
  DEMO_CROWD_MESSAGES,
  DEMO_CROWD_REACTIONS,
} from "./sample";

const MAX_CHAT_MESSAGES = 400;

export class CrowdService {
  private async requireMatch(matchId: string) {
    const [match] = await db
      .select({ id: matches.id })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);
    if (!match) throw new ServiceError(`Match ${matchId} not found`, 404, "MATCH_NOT_FOUND");
  }

  /** Uses current reactions plus recent visible (moderated) chat messages. */
  async getPulse(matchId: string): Promise<CrowdPulse> {
    await this.requireMatch(matchId);
    const [reactionRows, messageRows] = await Promise.all([
      db
        .select({ mood: matchReactions.reaction, total: count() })
        .from(matchReactions)
        .where(eq(matchReactions.matchId, matchId))
        .groupBy(matchReactions.reaction),
      db
        .select({ text: chatMessages.text })
        .from(chatMessages)
        .where(and(eq(chatMessages.matchId, matchId), eq(chatMessages.status, "visible")))
        .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
        .limit(MAX_CHAT_MESSAGES),
    ]);
    const reactionCounts: Partial<Record<CrowdMood, number>> = {};
    for (const row of reactionRows) {
      reactionCounts[row.mood] = Number(row.total);
    }
    return buildCrowdPulse(
      matchId,
      reactionCounts,
      messageRows.map((row) => row.text),
    );
  }

  /**
   * Adds repeatable sample crowd data for testing the demo match. Admin-only at
   * the API layer. Sample chat messages are inserted as moderated sample rows,
   * including one blocked row that must stay out of the pulse.
   */
  async seedDemoSample(matchId: string): Promise<SeedDemoCrowdResult> {
    if (matchId !== DEMO_MATCH_ID) {
      throw new ServiceError("Only the demo match has sample crowd data", 403, "DEMO_ONLY");
    }
    await new MatchService().ensureDemoMatch();

    const summary = await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${"crowd-seed:" + matchId}))`,
      );

      await tx
        .insert(user)
        .values(
          DEMO_CROWD_FANS.map((fan) => ({
            id: fan.id,
            name: fan.name,
            email: fan.email,
            emailVerified: true,
            role: "fan",
          })),
        )
        .onConflictDoNothing();
      const identities = await tx
        .select({ id: user.id, email: user.email })
        .from(user)
        .where(
          inArray(
            user.id,
            DEMO_CROWD_FANS.map((fan) => fan.id),
          ),
        );
      for (const fan of DEMO_CROWD_FANS) {
        if (!identities.some((row) => row.id === fan.id && row.email === fan.email)) {
          throw new ServiceError(
            `Demo fan identity conflict for ${fan.id}`,
            409,
            "DEMO_FAN_CONFLICT",
          );
        }
      }

      for (const reaction of DEMO_CROWD_REACTIONS) {
        await tx
          .insert(matchReactions)
          .values({
            matchId,
            userId: reaction.userId,
            reaction: reaction.reaction,
          })
          .onConflictDoUpdate({
            target: [matchReactions.matchId, matchReactions.userId],
            set: { reaction: reaction.reaction, createdAt: sql`now()` },
          });
      }

      const sampleTexts = DEMO_CROWD_MESSAGES.map((message) => message.text);
      const existing = await tx
        .select({ text: chatMessages.text, status: chatMessages.status })
        .from(chatMessages)
        .where(
          and(eq(chatMessages.matchId, matchId), inArray(chatMessages.text, sampleTexts)),
        );
      const existingKeys = new Set(existing.map((row) => `${row.status}:${row.text}`));
      const missing = DEMO_CROWD_MESSAGES.filter(
        (message) => !existingKeys.has(`${message.status}:${message.text}`),
      );
      if (missing.length) {
        const now = Date.now();
        await tx.insert(chatMessages).values(
          missing.map((message) => ({
            matchId,
            userId: message.userId,
            text: message.text,
            status: message.status,
            moderationReason: message.status === "blocked" ? "Abuse" : null,
            createdAt: new Date(now - message.minutesAgo * 60_000),
          })),
        );
      }

      return {
        matchId,
        reactions: DEMO_CROWD_REACTIONS.length,
        messages: DEMO_CROWD_MESSAGES.filter((message) => message.status === "visible").length,
        blockedMessages: DEMO_CROWD_MESSAGES.filter((message) => message.status === "blocked")
          .length,
        skippedMessages: DEMO_CROWD_MESSAGES.length - missing.length,
      };
    });

    return { ...summary, pulse: await this.getPulse(matchId) };
  }

  async react(matchId: string, userId: string, reaction: CrowdMood): Promise<CrowdPulse> {
    if (!isCrowdMood(reaction)) {
      throw new ServiceError(`Invalid crowd reaction: ${String(reaction)}`, 400, "INVALID_REACTION");
    }
    await this.requireMatch(matchId);
    await db
      .insert(matchReactions)
      .values({ matchId, userId, reaction })
      .onConflictDoUpdate({
        target: [matchReactions.matchId, matchReactions.userId],
        set: { reaction, createdAt: sql`now()` },
      });
    return this.getPulse(matchId);
  }
}
