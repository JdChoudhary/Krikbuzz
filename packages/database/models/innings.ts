import { integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { inningsStatusEnum } from "./enums";
import { matches } from "./match";

export const innings = pgTable(
  "innings",
  {
    cycleStart: integer("cycle_start").default(0).notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    /** 1-based innings number inside the match. */
    inningsNumber: integer("innings_number").notNull(),
    battingTeam: text("batting_team").notNull(),
    bowlingTeam: text("bowling_team").notNull(),
    totalRuns: integer("total_runs").default(0).notNull(),
    totalWickets: integer("total_wickets").default(0).notNull(),
    /** Legal balls only. Overs are derived as floor(legalBalls / 6) + (legalBalls % 6) / 10. */
    legalBalls: integer("legal_balls").default(0).notNull(),
    extras: integer("extras").default(0).notNull(),
    /** Runs needed to win. Null in the first innings. */
    targetRuns: integer("target_runs"),
    status: inningsStatusEnum("status").default("in_progress").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("innings_match_id_uidx").on(table.matchId, table.id),
    uniqueIndex("innings_delivery_owner_uidx").on(
      table.matchId, table.cycleStart, table.inningsNumber, table.id,
    ),
    uniqueIndex("innings_match_number_uidx").on(
      table.matchId,
      table.cycleStart,
      table.inningsNumber,
    ),
  ],
);

export type Innings = typeof innings.$inferSelect;
export type NewInnings = typeof innings.$inferInsert;
