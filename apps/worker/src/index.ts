import { startPush } from "./push";
import { startSportMonks } from "./sportmonks";
import { startCricLive } from "./criclive";
import { startCricsheet } from "./cricsheet";
import { startCommentary } from "./commentary";
import db from "@repo/database";
import { DemoService, shutdownAiTelemetry, startAiTelemetry } from "@repo/services";
import { z } from "zod";
import { startPublisher } from "./publisher";

startAiTelemetry();

const roles = [
  "simulator",
  "publisher",
  "commentary",
  "sportmonks",
  "criclive",
  "cricsheet",
  "push",
] as const;
// Local development opts into the demo. A deployed publisher must never score by accident.
const defaultRole = process.argv.includes("--demo") ? "all" : "publisher";
const role = z.enum(["all", ...roles]).parse(process.env.WORKER_ROLE ?? defaultRole);
const stop: Array<() => Promise<void>> = [];
for (const name of roles) {
  if (role !== "all" && role !== name) continue;
  if (name === "push") {
    if (role === "push" || process.env.VAPID_PRIVATE_KEY) stop.push(startPush());
    continue;
  }
  if (name === "criclive") {
    if (
      role === "criclive" ||
      (process.env.CRICLIVE_ENABLED === "true" && process.env.CRICLIVE_API_KEY?.trim())
    ) {
      stop.push(startCricLive());
    }
    continue;
  }
  if (name === "cricsheet") {
    if (role === "cricsheet" || process.env.CRICSHEET_ENABLED === "true") {
      stop.push(startCricsheet());
    }
    continue;
  }
  if (
    name === "sportmonks" &&
    process.env.SPORTMONKS_API_TOKEN?.trim() &&
    process.env.SPORTMONKS_ENABLED === "true"
  )
    stop.push(startSportMonks());
  else if (name === "publisher") stop.push(startPublisher());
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
  await shutdownAiTelemetry();
  await db.$client.end();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
