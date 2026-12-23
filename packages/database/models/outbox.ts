import { sql } from "drizzle-orm";
import { pgTable, uuid, text, integer, timestamp, jsonb, index, check } from "drizzle-orm/pg-core";
import { matches } from "./match";

// A pending row is a durable handoff. It is removed only after acknowledgement.
export const outbox = pgTable(
  "outbox_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "restrict" }),
    destination: text("destination", { enum: ["broadcast", "job"] }).notNull(),
    payload: jsonb("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("outbox_due_idx").on(t.destination, t.availableAt, t.id),
    index("outbox_match_idx").on(t.matchId),
    check("outbox_valid", sql`${t.destination} in ('broadcast','job') and ${t.attempts} >= 0`),
  ],
);
