import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  createIpRateLimiter,
  resolveCorsOrigin,
} from "./middleware/security.js";
import { screenerRoutes } from "./routes/screener.js";
import { attributionRoutes } from "./routes/attributions.js";
import { radarRoutes } from "./routes/radar.js";
import { portfolioRoutes } from "./routes/portfolio.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { newsRoutes } from "./routes/news.js";

export function createApp() {
  const app = new Hono();

  app.use(
    "/api/*",
    cors({
      origin: (origin) => resolveCorsOrigin(origin),
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-Sync-Secret", "Authorization"],
    }),
  );

  app.use("/api/*", createIpRateLimiter());

  app.get("/health", (c) =>
    c.json({
      status: "ok",
      service: "volitrack-api",
      attribution: "Data powered by CoinGecko API",
      timestamp: new Date().toISOString(),
    }),
  );

  app.route("/api/v1/screener", screenerRoutes);
  app.route("/api/v1/attributions", attributionRoutes);
  app.route("/api/v1/radar", radarRoutes);
  app.route("/api/v1/solana", portfolioRoutes);
  app.route("/api/v1/webhooks", webhookRoutes);
  app.route("/api/v1/news", newsRoutes);

  return app;
}
