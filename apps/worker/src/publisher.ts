import { setTimeout as wait } from "node:timers/promises";
import { BATCH_SIZE, claimBroadcasts, dispatchBroadcast } from "@repo/queue";
import { channel, type MatchEvent } from "@repo/realtime";
import { connectRedis, namespace } from "@repo/redis";

export function startPublisher() {
  const redis = connectRedis("publisher");
  let stopped = false;
  async function publish(event: MatchEvent) {
    await redis.publish(namespace + ":" + channel(event.matchId), JSON.stringify(event));
  }
  async function loop() {
    while (!stopped) {
      if (redis.status !== "ready") {
        await wait(100);
        continue;
      }
      try {
        const rows = await claimBroadcasts();
        await Promise.all(rows.map((row) => dispatchBroadcast(row, publish)));
        if (rows.length < BATCH_SIZE) await wait(75);
      } catch {
        console.error("Broadcast queue poll failed");
        await wait(500);
      }
    }
  }
  const running = loop();
  return async () => {
    stopped = true;
    await running;
    redis.disconnect();
  };
}
