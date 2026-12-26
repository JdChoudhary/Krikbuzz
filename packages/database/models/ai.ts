import { sql } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { balls } from "./ball";
import { aiArtifactStatusEnum } from "./enums";
import { innings } from "./innings";
import { matches } from "./match";

/** One AI commentary line per delivery. Stored separately so generation never blocks the ball feed. */
export const ballCommentary = pgTable(
  "ball_commentary",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ballId: uuid("ball_id").notNull(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    content: text("content"),
    /** Localized one-line commentary keyed by language code (en, hi, bn, kn, ta, te). */
    translations: jsonb("translations")
      .$type<Record<string, string>>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    status: aiArtifactStatusEnum("status").default("pending").notNull(),
    model: text("model"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "commentary_ball_owner_fk",
      columns: [table.matchId, table.ballId],
      foreignColumns: [balls.matchId, balls.id],
    }).onDelete("cascade"),
    uniqueIndex("ball_commentary_ball_uidx").on(table.ballId),
    index("ball_commentary_match_idx").on(table.matchId),
  ],
);

export type BallCommentary = typeof ballCommentary.$inferSelect;
export type NewBallCommentary = typeof ballCommentary.$inferInsert;

/** End-of-innings summary with highlights (good-to-have G2). */
export const inningsSummaries = pgTable(
  "innings_summaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    inningsId: uuid("innings_id").notNull(),
    summary: text("summary"),
    highlights: jsonb("highlights")
      .$type<string[]>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    status: aiArtifactStatusEnum("status").default("pending").notNull(),
    model: text("model"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "summary_innings_owner_fk",
      columns: [table.matchId, table.inningsId],
      foreignColumns: [innings.matchId, innings.id],
    }).onDelete("cascade"),
    uniqueIndex("innings_summaries_innings_uidx").on(table.inningsId),
    index("innings_summaries_match_idx").on(table.matchId),
  ],
);

export type InningsSummary = typeof inningsSummaries.$inferSelect;
export type NewInningsSummary = typeof inningsSummaries.$inferInsert;

/** Audit log for "Ask the match" questions and whether the answer was grounded in stored data. */
export const askQueries = pgTable(
  "ask_queries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    grounded: boolean("grounded").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ask_queries_match_created_idx").on(table.matchId, table.createdAt),
    index("ask_queries_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export type AskQuery = typeof askQueries.$inferSelect;
export type NewAskQuery = typeof askQueries.$inferInsert;
