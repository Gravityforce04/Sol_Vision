import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { warmNewsCache } from "./routes/news.js";
import { getAppContext } from "./services/context.js";
import { getVolatilityPoller } from "./services/poller.js";

const ctx = getAppContext();
const poller = getVolatilityPoller(ctx);
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
const app = createApp();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(
    `[solvision-api] Listening on http://localhost:${info.port} (Data powered by CoinGecko API)`,
  );
  if (process.env.DISABLE_AUTO_POLL !== "true") {
    poller.start();
    warmNewsCache();
  }
});
