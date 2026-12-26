import {
  backfillCommentary,
  backfillInningsSummaries,
  createAskModel,
  createCommentaryModel,
  writeCachedCommentary,
  refreshCommentary,
  processInningsSummaries,
} from "@repo/services";
import { setTimeout as wait } from "node:timers/promises";

export function startCommentary() {
  const model = createCommentaryModel();
  const summaries = createAskModel();
  const controller = new AbortController();
  async function loop(name: string, delay: number, work: () => Promise<unknown>) {
    while (!controller.signal.aborted) {
      try {
        await work();
      } catch (error) {
        console.warn(
          "Commentary work deferred",
          name,
          error instanceof Error ? error.name : "UnknownError",
        );
      }
      await wait(delay, undefined, { signal: controller.signal }).catch(() => undefined);
    }
  }
  const running = [
    loop("deliveries", 300, writeCachedCommentary),
    loop("variants", 15000, () => refreshCommentary(model)),
    loop("summaries", 3000, () => processInningsSummaries(summaries)),
    loop("repair", 60000, async () => {
      await backfillCommentary();
      await backfillInningsSummaries();
    }),
  ];
  return async () => {
    controller.abort();
    await Promise.all(running);
  };
}
