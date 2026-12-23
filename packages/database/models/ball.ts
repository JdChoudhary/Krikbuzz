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

import { deliveryTypeEnum } from "./enums";
import { innings } from "./innings";
import { matches } from "./match";

export const balls = pgTable(
  "balls",
  {
    cycleStart: integer("cycle_start").default(0).notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    inningsId: uuid("innings_id").notNull(),
    /** Global, strictly increasing sequence per match. Used by WebSocket replay. */
    seq: integer("seq").notNull(),
    /** 1-based innings number copied here for fast filtering. */
    inningsNumber: integer("innings_number").notNull(),
    /** 0-based over number. */
    overNumber: integer("over_number").notNull(),
    /** Legal ball number inside the over (1-6). Illegal deliveries repeat the current count. */
    ballInOver: integer("ball_in_over").notNull(),
    deliveryType: deliveryTypeEnum("delivery_type").default("legal").notNull(),
    isLegal: boolean("is_legal").default(true).notNull(),
    /** Runs added to the team total on this delivery (runs off bat plus extras). */
    runs: integer("runs").default(0).notNull(),
    /** Runs credited to the batter on this delivery. */
    batterRuns: integer("batter_runs").default(0).notNull(),
    /** Extras on this delivery. */
    extraRuns: integer("extra_runs").default(0).notNull(),
    isWicket: boolean("is_wicket").default(false).notNull(),
    wicketType: text("wicket_type"),
    dismissedPlayer: text("dismissed_player"),
    striker: text("striker"),
    nonStriker: text("non_striker"),
    bowler: text("bowler"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: "balls_innings_owner_fk",
      columns: [table.matchId, table.cycleStart, table.inningsNumber, table.inningsId],
      foreignColumns: [innings.matchId, innings.cycleStart, innings.inningsNumber, innings.id],
    }).onDelete("cascade"),
    uniqueIndex("balls_match_id_uidx").on(table.matchId, table.id),
    uniqueIndex("balls_match_seq_uidx").on(table.matchId, table.seq),
    index("balls_match_innings_over_idx").on(
      table.matchId,
      table.cycleStart,
      table.inningsNumber,
      table.overNumber,
    ),
    index("balls_innings_idx").on(table.inningsId),
    index("balls_match_innings_seq_idx").on(
      table.matchId,
      table.cycleStart,
      table.inningsNumber,
      table.seq,
    ),
    check(
      "balls_valid_position",
      sql`${table.seq} > ${table.cycleStart} AND ${table.inningsNumber} > 0 AND ${table.overNumber} >= 0 AND ${table.ballInOver} BETWEEN (CASE WHEN ${table.isLegal} THEN 1 ELSE 0 END) AND 6`,
    ),
    check(
      "balls_valid_legality",
      sql`${table.isLegal} = (${table.deliveryType} IN ('legal','bye','leg_bye'))`,
    ),
    check(
      "balls_valid_runs",
      sql`${table.batterRuns} >= 0 AND ${table.extraRuns} >= 0 AND ${table.runs} = ${table.batterRuns} + ${table.extraRuns}`,
    ),
  ],
);

export type Ball = typeof balls.$inferSelect;
export type NewBall = typeof balls.$inferInsert;
