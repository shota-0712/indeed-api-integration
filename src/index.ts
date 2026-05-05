import { getConfig } from "./config.js";
import { logger } from "./utils/logger.js";

function main(): void {
  const config = getConfig();
  logger.info("boot ok", {
    reportVersion: config.reportVersion,
    timezone: config.timezone,
    maxPollAttempts: config.maxPollAttempts,
  });
}

main();
