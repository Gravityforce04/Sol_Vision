import { Hono } from "hono";
import { computeRollingVolatilityStats } from "@cvae/engine";
import type { OhlcvCandle, VolatilityWindow } from "@cvae/shared";
import { getAppContext } from "../services/context.js";
import { getVolatilityPoller } from "../services/poller.js";

export const screenerRoutes = new Hono();

const VALID_WINDOWS = new Set<VolatilityWindow>([
  "15m",
  "1h",
  "4h",
  "24h",
  "7d",
  "1m",
  "3m",
  "1y",
  "max",
]);

/**
 * GET /api/v1/screener
 * Returns curated watchlist assets enriched with latest market snapshots & top attributed catalyst.
 */
screenerRoutes.get("/", async (c) => {
  const ctx = getAppContext();
  const poller = getVolatilityPoller(ctx);
  const category = c.req.query("category");

  const filtered = category
    ? ctx.watchlist.filter((a) => a.category === category)
    : ctx.watchlist;

  const [snapshots, recentAttributions] = await Promise.all([
    ctx.repo.listMarketSnapshots(),
    ctx.repo.listAttributedAnomalies(150),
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

  const snapshotsCount = await poller.pollMarketSnapshots().catch(() => 0);
  const summary = await poller.pollVolatilityWindow(window, { limit });

  return c.json({
    attribution: "Data powered by CoinGecko API",
    snapshotsCount,
    summary,
  });
});

async function fetchCandlesForWindow(
  coingeckoId: string,
  window: VolatilityWindow,
): Promise<OhlcvCandle[]> {
  const ctx = getAppContext();
  switch (window) {
    case "15m":
    case "1h":
      return ctx.coingecko.getIntradayCandles(coingeckoId, 1);
    case "4h":
      return ctx.coingecko.getIntradayCandles(coingeckoId, 4);
    case "24h":
      return ctx.coingecko.getIntradayCandles(coingeckoId, 24);
    case "7d":
      return ctx.coingecko.getOhlcCandles(coingeckoId, 7);
    case "1m":
      return ctx.coingecko.getOhlcCandles(coingeckoId, 30);
    case "3m":
      return ctx.coingecko.getDailyCandles(coingeckoId, 90);
    case "1y":
      return ctx.coingecko.getDailyCandles(coingeckoId, 365);
    case "max":
      return ctx.coingecko.getDailyCandles(coingeckoId, "max");
  }
}

/**
 * GET /api/v1/screener/:assetId/volatility
 * Returns OHLCV candles across 1h, 4h, 24h, 7d, 1m, 3m, 1y, and max (from listing to now),
 * rolling Z-score stats, and persisted anomalies for an asset.
 */
screenerRoutes.get("/:assetId/volatility", async (c) => {
  const ctx = getAppContext();
  const assetId = c.req.param("assetId");
  const windowParam = (c.req.query("window") ?? "7d") as VolatilityWindow;
  const window: VolatilityWindow = VALID_WINDOWS.has(windowParam)
    ? windowParam
    : "7d";

  const asset = ctx.watchlist.find((a) => a.id === assetId);
  if (!asset) {
    return c.json({ error: `Unknown assetId: ${assetId}` }, 404);
  }

  // Always fetch fresh via CoinGeckoClient (which uses SqliteCacheAdapter TTL: 5m intraday / 60m historical)
  // and fall back to SQLite ohlcv_candles table if offline.
  let candles: OhlcvCandle[] = [];
  if (ctx.hasCoinGeckoKey) {
    try {
      candles = await fetchCandlesForWindow(asset.coingeckoId, window);
      if (candles.length > 0) {
        await ctx.repo.saveOhlcvCandles(assetId, window, candles);
      }
    } catch {
      candles = await ctx.repo.getOhlcvCandles(assetId, window, 2500);
    }
  } else {
    candles = await ctx.repo.getOhlcvCandles(assetId, window, 2500);
  }

  const stats = computeRollingVolatilityStats(candles, window);
  const anomalies = await ctx.repo.listAttributedAnomaliesByAsset(assetId, 100);

  return c.json({
    asset,
    window,
    attribution: "Data powered by CoinGecko API",
    stats,
    candles,
    anomalies,
  });
});
