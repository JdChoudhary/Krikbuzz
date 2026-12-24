import { backfillCommentary, createModel, processCommentary } from "@repo/services";
import { setTimeout as wait } from "node:timers/promises";

export function startCommentary() {
  const model = createModel();
  let stopped = false;
  async function loop() {
    let repairAt = 0;
    while (!stopped) {
      try {
        await processCommentary(model);
        if (Date.now() >= repairAt) {
          repairAt = Date.now() + 60000;
          await backfillCommentary();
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
