import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { user } from "./auth";
import { crowdReactionEnum } from "./enums";
import { matches } from "./match";

/** One current mood per fan for a match. A new reaction replaces the old one. */
export const matchReactions = pgTable(
  "match_reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reaction: crowdReactionEnum("reaction").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("match_reactions_match_user_uidx").on(table.matchId, table.userId),
    index("match_reactions_match_time_idx").on(table.matchId, table.createdAt),
    index("match_reactions_user_idx").on(table.userId),
  ],
);

export type MatchReaction = typeof matchReactions.$inferSelect;
export type NewMatchReaction = typeof matchReactions.$inferInsert;
