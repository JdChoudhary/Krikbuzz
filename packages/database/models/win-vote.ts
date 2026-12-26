import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { user } from "./auth";
import { winVoteSideEnum } from "./enums";
import { matches } from "./match";

/** One winner pick per fan for a match cycle. A new pick replaces the old one. */
export const matchWinVotes = pgTable(
  "match_win_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    cycleStart: integer("cycle_start").default(0).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    side: winVoteSideEnum("side").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("match_win_votes_match_cycle_user_uidx").on(
      table.matchId,
      table.cycleStart,
      table.userId,
    ),
    index("match_win_votes_match_cycle_idx").on(table.matchId, table.cycleStart),
    index("match_win_votes_user_idx").on(table.userId),
  ],
);

export type MatchWinVote = typeof matchWinVotes.$inferSelect;
export type NewMatchWinVote = typeof matchWinVotes.$inferInsert;
