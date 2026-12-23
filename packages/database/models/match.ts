import { boolean, integer, pgTable, text, timestamp, index } from "drizzle-orm/pg-core";

import { matchStatusEnum } from "./enums";

export const matches = pgTable(
  "matches",
  {
    /** Only the fixture loader may replace a match marked as seed-owned. */
    seedOwned: boolean("seed_owned").default(false).notNull(),
    cycleStart: integer("cycle_start").default(0).notNull(),
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    venue: text("venue"),
    homeTeam: text("home_team").notNull(),
    awayTeam: text("away_team").notNull(),
    status: matchStatusEnum("status").default("upcoming").notNull(),
    /** Number of the innings currently being played (starts at 1). */
    currentInnings: integer("current_innings").default(1).notNull(),
    totalInnings: integer("total_innings").default(2).notNull(),
    oversPerInnings: integer("overs_per_innings").default(20).notNull(),
    /** Last ball sequence number emitted for this match. Used for fast replay cursors. */
    currentSeq: integer("current_seq").default(0).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("matches_status_idx").on(table.status)],
);

export type Match = typeof matches.$inferSelect;
export type NewMatch = typeof matches.$inferInsert;
