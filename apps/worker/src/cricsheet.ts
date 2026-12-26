import { CricsheetService } from "@repo/services";
import { setTimeout as wait } from "node:timers/promises";

/**
 * Monthly cron-like job for Cricsheet historical match archive & player stats aggregation.
 * Checks every 6 hours whether the 30-day refresh window has elapsed.
 */
export function startCricsheet() {
  const service = new CricsheetService();
  let stopped = false;

  const running = (async () => {
    while (!stopped) {
      try {
        if (await service.isRefreshDue()) {
          const maxMatches = Number(process.env.CRICSHEET_MAX_MATCHES || 100);
          const result = await service.syncFromUrl({ maxMatches });
          console.log(
            "Cricsheet monthly sync complete:",
            result.matchesParsed,
            "matches,",
            result.playersUpserted,
            "players",
          );
        }
      } catch (error) {
        console.warn(
          "Cricsheet monthly sync deferred",
          error instanceof Error ? error.message : "unknown",
        );
      }

      // Check again in 6 hours.
      const end = Date.now() + 6 * 3600_000;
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
