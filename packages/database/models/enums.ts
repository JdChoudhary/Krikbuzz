import { pgEnum } from "drizzle-orm/pg-core";

export const matchStatusEnum = pgEnum("match_status", [
  "upcoming",
  "live",
  "completed",
]);

export const inningsStatusEnum = pgEnum("innings_status", [
  "in_progress",
  "completed",
]);

export const deliveryTypeEnum = pgEnum("delivery_type", [
  "legal",
  "wide",
  "no_ball",
  "bye",
  "leg_bye",
]);
