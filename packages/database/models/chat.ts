import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { chatMessageStatusEnum } from "./enums";
import { matches } from "./match";

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    status: chatMessageStatusEnum("status").default("visible").notNull(),
    /** Reason from AI moderation when a message is blocked. */
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("chat_messages_match_status_time_idx").on(table.matchId, table.status, table.createdAt, table.id),
    // Supports the 5 messages per 10 seconds rate-limit query.
    index("chat_messages_user_match_time_idx").on(table.userId, table.matchId, table.createdAt),
  ],
);

export type ChatMessage = typeof chatMessages.$inferSelect;
export type NewChatMessage = typeof chatMessages.$inferInsert;
