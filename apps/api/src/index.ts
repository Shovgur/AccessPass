import { createApp } from "./app.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { startNotificationWorker } from "./notifications/dispatcher.js";
import { expirePasses, purgeExpiredPersonalData, startMaintenanceWorker } from "./retention.js";

const app = createApp();

await expirePasses();
await purgeExpiredPersonalData();
startNotificationWorker();
startMaintenanceWorker();

app.listen(env.port, "0.0.0.0", () => {
  logger.info("api_started", { port: env.port });
});
