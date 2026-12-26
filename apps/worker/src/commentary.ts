import {
  backfillCommentary,
  backfillInningsSummaries,
  createAskModel,
  createCommentaryModel,
  processCommentary,
  processInningsSummaries,
} from "@repo/services";
import { setTimeout as wait } from "node:timers/promises";

export function startCommentary() {
  const commentaryModel = createCommentaryModel();
  const summaryModel = createAskModel();
  let stopped = false;
  async function loop() {
    let repairAt = 0;
    while (!stopped) {
      try {
        await processCommentary(commentaryModel);
        await processInningsSummaries(summaryModel);
        if (Date.now() >= repairAt) {
          repairAt = Date.now() + 60000;
          await backfillCommentary();
          await backfillInningsSummaries();
        }
      } catch {
        console.warn("Commentary work deferred");
      }
      if (!stopped) await wait(500);
    }
  }
  const running = loop();
  return async () => {
    stopped = true;
    await running;
  };
}
