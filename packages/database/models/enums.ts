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

export const predictionBucketEnum = pgEnum("prediction_bucket", [
  "0-5",
  "6-10",
  "11+",
]);

export const chatMessageStatusEnum = pgEnum("chat_message_status", [
  "visible",
  "blocked",
]);

export const crowdReactionEnum = pgEnum("crowd_reaction", [
  "excited",
  "nervous",
  "frustrated",
  "disappointed",
]);

export const aiArtifactStatusEnum = pgEnum("ai_artifact_status", [
  "pending",
  "ready",
  "failed",
]);

export const winVoteSideEnum = pgEnum("win_vote_side", ["home", "away"]);
