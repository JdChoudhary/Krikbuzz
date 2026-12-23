import { z } from "zod";

const envSchema = z.object({
  REALTIME_ORIGIN: z
    .string()
    .url()
    .regex(/^http:\/\//)
    .default("http://127.0.0.1:8001"),
  PORT: z.string().optional(),
  NODE_ENV: z.enum(["development", "prod", "test"]).default("development"),
  BASE_URL: z.string().default("http://localhost:8000"),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const safeParseResult = envSchema.safeParse(env);
  if (!safeParseResult.success) throw new Error(safeParseResult.error.message);
  return safeParseResult.data;
}

export const env = createEnv(process.env);
