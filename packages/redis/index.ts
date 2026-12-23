import { Redis } from "ioredis";
import { z } from "zod";

const env = z
  .object({
    REDIS_URL: z
      .string()
      .url()
      .regex(/^rediss?:\/\//)
      .default("redis://127.0.0.1:6379"),
    REDIS_NAMESPACE: z
      .string()
      .regex(/^[\w-]+$/)
      .default("krikbuzz"),
  })
  .parse(process.env);
export const namespace = env.REDIS_NAMESPACE;
export function connectRedis(mode: "publisher" | "subscriber") {
  const persistent = mode === "subscriber";
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: persistent ? null : 1,
    ...(persistent ? {} : { commandTimeout: 3000, enableOfflineQueue: false }),
    connectionName: namespace + "-" + mode,
  });
  client.on("error", (error) => console.error("Redis", mode, error.name));
  return client;
}
