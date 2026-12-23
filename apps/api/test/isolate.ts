import { randomUUID } from "node:crypto";

// Import this before the app or its database pool is initialized.
export const schema = "feed_" + randomUUID().replaceAll("-", "");
const database = new URL(process.env.DATABASE_URL ?? "");
if (["production", "prod"].includes(process.env.NODE_ENV ?? "")) {
  throw new Error("Use a development database for feed tests");
}
database.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = database.href;
