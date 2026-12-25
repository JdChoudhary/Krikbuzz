import {
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Tournaments / bilateral series across Cricsheet, CricLive and SportMonks. */
export const series = pgTable(
  "series",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    shortName: text("short_name"),
    source: text("source", {
      enum: ["cricsheet", "criclive", "sportmonks", "manual"],
    })
      .default("manual")
      .notNull(),
    format: text("format", {
      enum: ["test", "odi", "t20i", "t20", "other"],
    })
      .default("other")
      .notNull(),
    season: text("season"),
    logoUrl: text("logo_url"),
    status: text("status", { enum: ["upcoming", "live", "completed"] })
      .default("upcoming")
      .notNull(),
    externalId: text("external_id"),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (t) => [
    index("series_status_idx").on(t.status),
    index("series_source_idx").on(t.source),
  ],
);

export type Series = typeof series.$inferSelect;
export type NewSeries = typeof series.$inferInsert;

/** Canonical player directory. Cricsheet Register ID deduplicates across sources. */
export const players = pgTable(
  "players",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    fullName: text("full_name"),
    country: text("country"),
    role: text("role"),
    battingStyle: text("batting_style"),
    bowlingStyle: text("bowling_style"),
    imageUrl: text("image_url"),
    registryId: text("registry_id"),
    cricliveId: text("criclive_id"),
    statsUpdatedAt: timestamp("stats_updated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("players_registry_uidx").on(t.registryId),
    uniqueIndex("players_criclive_uidx").on(t.cricliveId),
    index("players_name_idx").on(t.name),
  ],
);

export type Player = typeof players.$inferSelect;
export type NewPlayer = typeof players.$inferInsert;

/**
 * Aggregated batting & bowling career stats per player, format, and source.
 * `staleAfter` enforces monthly refreshes (default 30 days).
 */
export const playerStats = pgTable(
  "player_stats",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    format: text("format", {
      enum: ["all", "test", "odi", "t20i", "t20"],
    }).notNull(),
    source: text("source", {
      enum: ["cricsheet", "criclive", "combined"],
    }).notNull(),
    matchesCount: integer("matches_count").default(0).notNull(),
    inningsBatted: integer("innings_batted").default(0).notNull(),
    notOuts: integer("not_outs").default(0).notNull(),
    runs: integer("runs").default(0).notNull(),
    ballsFaced: integer("balls_faced").default(0).notNull(),
    highScore: integer("high_score").default(0).notNull(),
    fours: integer("fours").default(0).notNull(),
    sixes: integer("sixes").default(0).notNull(),
    fifties: integer("fifties").default(0).notNull(),
    hundreds: integer("hundreds").default(0).notNull(),
    battingAverage: doublePrecision("batting_average").default(0).notNull(),
    strikeRate: doublePrecision("strike_rate").default(0).notNull(),
    wickets: integer("wickets").default(0).notNull(),
    ballsBowled: integer("balls_bowled").default(0).notNull(),
    runsConceded: integer("runs_conceded").default(0).notNull(),
    bestBowling: text("best_bowling"),
    economy: doublePrecision("economy").default(0).notNull(),
    fiveWickets: integer("five_wickets").default(0).notNull(),
    lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }).defaultNow().notNull(),
    staleAfter: timestamp("stale_after", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.playerId, t.format, t.source] }),
    index("player_stats_runs_idx").on(t.format, t.runs.desc()),
    index("player_stats_wickets_idx").on(t.format, t.wickets.desc()),
    index("player_stats_stale_idx").on(t.source, t.staleAfter),
  ],
);

export type PlayerStatsRow = typeof playerStats.$inferSelect;

/**
 * Persistent daily quota ledger so restarts/multiple workers never exceed
 * CricLive's 100 calls/day limit.
 */
export const apiQuotaUsage = pgTable(
  "api_quota_usage",
  {
    provider: text("provider").notNull(),
    quotaDate: text("quota_date").notNull(), // YYYY-MM-DD (UTC)
    callsUsed: integer("calls_used").default(0).notNull(),
    dailyLimit: integer("daily_limit").default(100).notNull(),
    lastCallAt: timestamp("last_call_at", { withTimezone: true }),
    lastEndpoint: text("last_endpoint"),
    lastStatus: integer("last_status"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.quotaDate] })],
);

/** Tracks background sync runs and freshness timestamps shown in the UI. */
export const syncJobs = pgTable("sync_jobs", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  status: text("status", {
    enum: ["idle", "running", "ok", "error", "quota_exhausted"],
  })
    .default("idle")
    .notNull(),
  recordsProcessed: integer("records_processed").default(0).notNull(),
  lastError: text("last_error"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  nextSyncAt: timestamp("next_sync_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});
