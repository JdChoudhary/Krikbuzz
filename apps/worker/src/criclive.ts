import { CricLiveService } from "@repo/services";
import { setTimeout as wait } from "node:timers/promises";

/**
 * Quota-aware scheduler for CricLive API (100 calls/day).
 * - Idle (no live match): polls /cricket/live every 30 min (~48/day) + /cricket/schedule every 6h (4/day).
 * - Live match active: dynamically adapts interval to remaining daily budget and fetches
 *   live ball-by-ball commentary while keeping a 10-call reserve.
 */
export function startCricLive() {
  const service = new CricLiveService();
  let stopped = false;
  let nextScheduleAt = 0;

  const running = (async () => {
    while (!stopped) {
      let delayMs = 30 * 60_000;
      try {
        const quota = await service.getQuotaStatus();
        if (quota.remaining <= 0) {
          console.warn("CricLive daily quota exhausted; pausing until UTC midnight");
          delayMs = 60 * 60_000;
        } else {
          if (Date.now() >= nextScheduleAt && quota.remaining > 2) {
            const sched = await service.syncSchedule();
            nextScheduleAt = Date.now() + 6 * 3600_000;
            console.log("CricLive schedule synced", sched.matches.length);
          }

          const live = await service.syncLive();
          console.log("CricLive live synced", live.matches.length, "active:", live.liveIds.length);

          if (live.liveIds.length > 0) {
            const freshQuota = await service.getQuotaStatus();
            // Spread remaining budget across remaining minutes in UTC day (min 2 min, max 15 min).
            const now = new Date();
            const utcMidnight = Date.UTC(
              now.getUTCFullYear(),
              now.getUTCMonth(),
              now.getUTCDate() + 1,
            );
            const msLeft = Math.max(60_000, utcMidnight - now.getTime());
            const usable = Math.max(1, freshQuota.remaining - 10);
            delayMs = Math.min(15 * 60_000, Math.max(120_000, Math.ceil(msLeft / usable)));

            // Fetch ball-by-ball commentary for the first live match if budget safely allows.
            const firstLive = live.matches.find((m) => m.status === "live");
            if (firstLive && freshQuota.remaining > 15) {
              await service.syncLiveMatchDetails(firstLive.externalId).catch((err) => {
                console.warn("CricLive commentary sync skipped", err?.code ?? err?.message);
              });
            }
          }
        }
      } catch (error) {
        const code = (error as { code?: string }).code;
        console.warn("CricLive sync deferred", code ?? (error instanceof Error ? error.message : "unknown"));
        delayMs =
          code === "CRICLIVE_QUOTA_EXHAUSTED" ||
          code === "CRICLIVE_AUTH" ||
          code === "CRICLIVE_NO_SUBSCRIPTION"
            ? 60 * 60_000
            : 5 * 60_000;
      }

      const end = Date.now() + delayMs;
      while (!stopped && Date.now() < end) {
        await wait(Math.min(5_000, end - Date.now()));
      }
    }
  })();

  return async () => {
    stopped = true;
    await running;
  };
}
