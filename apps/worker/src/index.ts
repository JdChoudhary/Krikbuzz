import { startCommentary } from "./commentary";
import db from "@repo/database";
import { DemoService } from "@repo/services";
import { z } from "zod";
import { startPublisher } from "./publisher";

const roles = ["simulator", "publisher", "commentary"] as const;
const role = z.enum(["all", ...roles]).parse(process.env.WORKER_ROLE ?? "publisher");
const stop: Array<() => Promise<void>> = [];
for (const name of roles) {
  if (role !== "all" && role !== name) continue;
  if (name === "publisher") stop.push(startPublisher());
  else if (name === "commentary") stop.push(startCommentary());
  else if (name === "simulator") {
    const demo = new DemoService();
    let active: Promise<void> | undefined;
    function tick() {
      if (active) return;
      active = demo
        .tick()
        .then(() => {})
        .catch((e) => console.error("Simulation failed", e.cause?.code ?? e.name))
        .finally(() => {
          active = undefined;
        });
    }
    tick();
    const timer = setInterval(tick, 200);
    stop.push(async () => {
      clearInterval(timer);
      await active;
    });
  }
}
console.log("Worker started", role);
async function shutdown() {
  await Promise.all(stop.map((fn) => fn()));
  await db.$client.end();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
