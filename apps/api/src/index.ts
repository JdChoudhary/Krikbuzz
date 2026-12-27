import { recoverClosedOvers, startAiTelemetry } from "@repo/services";
import http from "node:http";
import { forwardUpgrades } from "./upgrade";
import { logger } from "@repo/logger";
import { app as expressApplication } from "./server";

import { env } from "./env";

startAiTelemetry();

async function init() {
  try {
    const server = http.createServer(expressApplication);
    forwardUpgrades(server, env.REALTIME_ORIGIN);
    const PORT: number = env.PORT ? +env.PORT : 8000;
    // Keep recovery available even when only legacy simulators are running.
    let repairing = false;
    const repair = async () => {
      if (repairing) return;
      repairing = true;
      try {
        await recoverClosedOvers();
      } catch (err) {
        logger.error("Prediction recovery failed", { err });
      } finally {
        repairing = false;
      }
    };
    server.listen(PORT, "0.0.0.0", () => {
      void repair();
      const timer = setInterval(repair, 10000);
      server.once("close", () => clearInterval(timer));
      logger.info(`http server is running on PORT ${PORT}`);
    });
  } catch (err) {
    logger.error(`Error creating http server`, { err });
    process.exit(1);
  }
}

init();
