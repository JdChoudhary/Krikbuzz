import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { predictionBucketEnum } from "./enums";
import { innings } from "./innings";
import { matches } from "./match";

export const predictions = pgTable(
  "predictions",
  {
    cycleStart: integer("cycle_start").default(0).notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 1-based innings number. */
    innings: integer("innings").notNull(),
    /** 0-based over number the fan is predicting. */
    overNumber: integer("over").notNull(),
    bucket: predictionBucketEnum("bucket").notNull(),
    /** Points awarded after the over is complete (10 exact, 3 adjacent). */
    points: integer("points").default(0).notNull(),
    scored: boolean("scored").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    scoredAt: timestamp("scored_at", { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: "predictions_innings_fk",
      columns: [table.matchId, table.cycleStart, table.innings],
      foreignColumns: [innings.matchId, innings.cycleStart, innings.inningsNumber],
    }).onDelete("cascade"),
    check(
      "predictions_valid_score",
      sql`${table.overNumber} >= 0 AND ${table.points} IN (0, 3, 10) AND ${table.scored} = (${table.scoredAt} IS NOT NULL) AND (${table.scored} OR ${table.points} = 0)`,
    ),
    // One prediction per fan per over.
    uniqueIndex("predictions_match_user_innings_over_uidx").on(
      table.matchId,
      table.cycleStart,
      table.userId,
      table.innings,
      table.overNumber,
    ),
    index("predictions_match_over_idx").on(
      table.matchId,
      table.cycleStart,
      table.innings,
      table.overNumber,
    ),
    index("predictions_pending_over_idx")
      .on(table.matchId, table.cycleStart, table.innings, table.overNumber)
      .where(sql`${table.scored} = false`),
    index("predictions_user_idx").on(table.userId),
  ],
);

export type Prediction = typeof predictions.$inferSelect;
export type NewPrediction = typeof predictions.$inferInsert;

/** Materialized leaderboard totals per fan per match. Updated when predictions are scored. */
export const matchUserStats = pgTable(
  "match_user_stats",
  {
    cycleStart: integer("cycle_start").default(0).notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    totalPoints: integer("total_points").default(0).notNull(),
    predictionsCount: integer("predictions_count").default(0).notNull(),
    correctPredictions: integer("correct_predictions").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("match_user_stats_match_user_uidx").on(
      table.matchId,
      table.cycleStart,
      table.userId,
    ),
    index("match_user_stats_user_idx").on(table.userId),
    index("match_user_stats_rank_idx").on(
      table.matchId,
      table.cycleStart,
      table.totalPoints.desc(),
      table.correctPredictions.desc(),
      table.predictionsCount.desc(),
      table.updatedAt,
      table.userId,
    ),
  ],
);

export type MatchUserStats = typeof matchUserStats.$inferSelect;
export type NewMatchUserStats = typeof matchUserStats.$inferInsert;
