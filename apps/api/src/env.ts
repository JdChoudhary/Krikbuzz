import { existsSync } from "node:fs";
import { z } from "zod";

// Fill missing development settings after a watch restart. Shell variables take precedence.
if ((!process.env.NODE_ENV || process.env.NODE_ENV === "development") && existsSync(".env")) {
  process.loadEnvFile?.(".env");
}

const envSchema = z.object({
  REALTIME_ORIGIN: z
    .string()
    .url()
    .regex(/^http:\/\//)
    .default("http://127.0.0.1:8001"),
  PORT: z.string().optional(),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  BASE_URL: z.string().default("http://localhost:8000"),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const safeParseResult = envSchema.safeParse(env);
  if (!safeParseResult.success) throw new Error(safeParseResult.error.message);
  return safeParseResult.data;
}

export const env = createEnv(process.env);
