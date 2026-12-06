import { Hono } from "hono";
import { computeRollingVolatilityStats } from "@cvae/engine";
import type { VolatilityWindow } from "@cvae/shared";
import { getAppContext } from "../services/context.js";
import { getVolatilityPoller } from "../services/poller.js";

export const screenerRoutes = new Hono();

const VALID_WINDOWS = new Set<VolatilityWindow>(["15m", "1h", "4h", "24h"]);

/**
 * GET /api/v1/screener
 * Returns curated watchlist assets enriched with latest market snapshots & top attributed catalyst.
 */
screenerRoutes.get("/", async (c) => {
  const ctx = getAppContext();
  const poller = getVolatilityPoller(ctx);
  const category = c.req.query("category"); // solana_token | major_crypto | tokenized_rwa

  const filtered = category
    ? ctx.watchlist.filter((a) => a.category === category)
    : ctx.watchlist;

  const [snapshots, recentAttributions] = await Promise.all([
    ctx.repo.listMarketSnapshots(),
    ctx.repo.listAttributedAnomalies(100),
  ]);

  const snapByAsset = new Map(snapshots.map((s) => [s.assetId, s]));
  const latestAttrByAsset = new Map<string, (typeof recentAttributions)[number]>();
  for (const item of recentAttributions) {
    if (!latestAttrByAsset.has(item.anomaly.assetId)) {
      latestAttrByAsset.set(item.anomaly.assetId, item);
    }
  }

  const rows = filtered.map((asset) => ({
    ...asset,
    market: snapByAsset.get(asset.id) ?? null,
    latestAttribution: latestAttrByAsset.get(asset.id) ?? null,
  }));

  return c.json({
    attribution: "Data powered by CoinGecko API",
    lastSyncedAt: poller.lastSyncedAt,
    count: rows.length,
    assets: rows,
  });
});

/**
 * POST /api/v1/screener/sync
 * Manually triggers a live CoinGecko snapshot + Layer A volatility scan.
 */
screenerRoutes.post("/sync", async (c) => {
  const ctx = getAppContext();
  const poller = getVolatilityPoller(ctx);
  const windowParam = (c.req.query("window") ?? "1h") as VolatilityWindow;
  const window: VolatilityWindow = VALID_WINDOWS.has(windowParam)
    ? windowParam
    : "1h";
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Number(limitParam) : undefined;

  const [snapshotsCount, summary] = await Promise.all([
    poller.pollMarketSnapshots().catch(() => 0),
    poller.pollVolatilityWindow(window, { limit }),
  ]);

  return c.json({
    attribution: "Data powered by CoinGecko API",
    snapshotsCount,
    summary,
  });
});

/**
 * GET /api/v1/screener/:assetId/volatility
 * Returns OHLCV candles, rolling Z-score stats, and persisted anomalies for an asset.
 */
screenerRoutes.get("/:assetId/volatility", async (c) => {
  const ctx = getAppContext();
  const assetId = c.req.param("assetId");
  const windowParam = (c.req.query("window") ?? "1h") as VolatilityWindow;
  const window: VolatilityWindow = VALID_WINDOWS.has(windowParam)
    ? windowParam
    : "1h";

  const asset = ctx.watchlist.find((a) => a.id === assetId);
  if (!asset) {
    return c.json({ error: `Unknown assetId: ${assetId}` }, 404);
  }

  let candles = await ctx.repo.getOhlcvCandles(assetId, window, 200);
  if (candles.length === 0 && ctx.hasCoinGeckoKey) {
    try {
      const days = window === "15m" ? 1 : window === "1h" ? 7 : window === "4h" ? 14 : 30;
      candles = await ctx.coingecko.getOhlcCandles(asset.coingeckoId, days);
      await ctx.repo.saveOhlcvCandles(assetId, window, candles);
    } catch {
      // Return empty candles gracefully if upstream fails
    }
  }

  const stats = computeRollingVolatilityStats(candles, window);
  const anomalies = await ctx.repo.listAttributedAnomaliesByAsset(assetId, 50);

  return c.json({
    asset,
    window,
    attribution: "Data powered by CoinGecko API",
    stats,
    candles,
    anomalies,
  });
});
