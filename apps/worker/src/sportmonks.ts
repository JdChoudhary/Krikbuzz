import { connectRedis, namespace } from "@repo/redis";
import { SportMonksService } from "@repo/services";
import { randomUUID } from "node:crypto";

export function quotaDelay(remaining: number | undefined) {
  if (remaining === undefined || !Number.isFinite(remaining)) return 60000;
  if (remaining <= 20) return 3600000;
  if (remaining <= 45) return 60000;
  if (remaining <= 90) return 15000;
  return 3000;
}

export function startSportMonks() {
  const service = new SportMonksService();
  const redis = connectRedis("publisher");
  const key = namespace + ":sportmonks";
  let active: Promise<void> | undefined;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  async function poll() {
    if (redis.status !== "ready") return 1000;
    const owner = randomUUID();
    if (!(await redis.set(key, owner, "PX", 180000, "NX"))) return 1000;
    const start = Date.now();
    let delay = 60000;
    try {
      const archive = !(await redis.exists(key + ":archive"));
      if (archive) {
        const from = new Date(start - 30 * 86400000).toISOString().slice(0, 10);
        const result = await service.syncFixtures({ from });
        console.log("Sportmonks fixtures", result.imported);
        await redis.set(key + ":archive", "1", "EX", 600);
        delay = 1000;
      } else {
        const result = await service.syncLive();
        const live = result.matches.filter((m) => m.status === "live").map((m) => m.id);
        const previous = (await redis.get(key + ":live"))?.split(",").filter(Boolean) ?? [];
        const finished = previous.some((id) => !live.includes(id));
        if (finished) await redis.del(key + ":archive");
        await redis.set(key + ":live", live.join(","), "EX", 86400);
        delay = live.length || finished ? 3000 : 60000;
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      console.warn("Sportmonks sync failed", code ?? "unavailable");
      if (code === "SPORTMONKS_RATE_LIMIT" || code === "SPORTMONKS_AUTH") delay = 3600000;
    } finally {
      delay = Math.max(delay, quotaDelay(service.remaining));
      const wait = Math.max(100, delay - (Date.now() - start));
      await redis.eval(
        "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('pexpire',KEYS[1],ARGV[2]) end",
        1,
        key,
        owner,
        wait,
      );
    }
    return Math.max(100, delay - (Date.now() - start));
  }
  function run() {
    active = poll()
      .catch(() => {
        console.warn("Sportmonks scheduler unavailable");
        return 5000;
      })
      .then((ms) => {
        if (!stopped) timer = setTimeout(run, ms);
      });
  }
  run();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await active;
    redis.disconnect();
  };
}
