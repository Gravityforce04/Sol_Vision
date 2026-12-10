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
import { analyzeRoutes } from "./routes/analyze.js";
import { getAppContext } from "./services/context.js";
import { getVolatilityPoller } from "./services/poller.js";
import { DERIVED_ANALYTICS_HEADER_VALUE } from "./utils/analytics-enrichment.js";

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

  // CoinGecko Terms Compliance: mark all API responses as derived volatility analytics
  app.use("/api/*", async (c, next) => {
    await next();
    c.header("X-Data-Source", DERIVED_ANALYTICS_HEADER_VALUE);
  });

  app.get("/health", async (c) => {
    const ctx = getAppContext();
    const poller = getVolatilityPoller(ctx);
    const [snaps, attrs] = await Promise.all([
      ctx.repo.listMarketSnapshots(),
      ctx.repo.listAttributedAnomalies(200),
    ]);
    return c.json({
      status: "ok",
      service: "solvision-api",
      attribution: "Data powered by CoinGecko API",
      hasCoinGeckoKey: ctx.hasCoinGeckoKey,
      snapshotsCount: snaps.length,
      attributionsCount: attrs.length,
      lastSyncedAt: poller.lastSyncedAt,
      timestamp: new Date().toISOString(),
    });
  });

  app.route("/api/v1/screener", screenerRoutes);
  app.route("/api/v1/attributions", attributionRoutes);
  app.route("/api/v1/radar", radarRoutes);
  app.route("/api/v1/solana", portfolioRoutes);
  app.route("/api/v1/webhooks", webhookRoutes);
  app.route("/api/v1/news", newsRoutes);
  app.route("/api/v1/analyze", analyzeRoutes);

  return app;
}
