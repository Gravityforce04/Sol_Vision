import { Hono } from "hono";
import {
  computeRollingVolatilityStats,
  deduplicateAttributedAnomalies,
} from "@cvae/engine";
import type { OhlcvCandle, VolatilityWindow } from "@cvae/shared";
import { isAuthorizedSyncRequest } from "../middleware/security.js";
import { getAppContext } from "../services/context.js";
import { getVolatilityPoller, type PollRunSummary } from "../services/poller.js";
import {
  buildAssetVolatilityProfile,
  DERIVED_REDISTRIBUTION_NOTICE,
  enrichCandlesWithAnalytics,
} from "../utils/analytics-enrichment.js";

export const screenerRoutes = new Hono();

let inflightSync: Promise<{ snapshotsCount: number; summary: PollRunSummary }> | null = null;
let inflightSnapshotHydrate: Promise<number> | null = null;
let lastManualSyncMs = 0;
const MANUAL_SYNC_COOLDOWN_MS = 45_000;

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
 * Auto-hydrates snapshots once on cold start (e.g. Render wake-up) so the first visitor never sees empty prices.
 */
screenerRoutes.get("/", async (c) => {
  const ctx = getAppContext();
  const poller = getVolatilityPoller(ctx);
  const category = c.req.query("category");

  const filtered = category
    ? ctx.watchlist.filter((a) => a.category === category)
    : ctx.watchlist;

  let [snapshots, recentAttributions] = await Promise.all([
    ctx.repo.listMarketSnapshots(),
    ctx.repo.listAttributedAnomalies(150),
  ]);

  if (snapshots.length === 0 && ctx.hasCoinGeckoKey) {
    if (!inflightSnapshotHydrate) {
      inflightSnapshotHydrate = poller
        .pollMarketSnapshots()
        .catch(() => 0)
        .finally(() => {
          inflightSnapshotHydrate = null;
        });
    }
    await inflightSnapshotHydrate;
    snapshots = await ctx.repo.listMarketSnapshots();
  }

  const snapByAsset = new Map(snapshots.map((s) => [s.assetId, s]));
  const latestAttrByAsset = new Map<string, (typeof recentAttributions)[number]>();
  for (const item of recentAttributions) {
    if (!latestAttrByAsset.has(item.anomaly.assetId)) {
      latestAttrByAsset.set(item.anomaly.assetId, item);
    }
  }

  const rows = filtered.map((asset) => {
    const market = snapByAsset.get(asset.id) ?? null;
    const latestAttribution = latestAttrByAsset.get(asset.id) ?? null;
    return {
      ...asset,
      market,
      latestAttribution,
      volatilityProfile: buildAssetVolatilityProfile(market, latestAttribution),
    };
  });

  return c.json({
    attribution: "Data powered by CoinGecko API",
    analyticsScope: "derived_volatility_analytics",
    redistributionNotice: DERIVED_REDISTRIBUTION_NOTICE,
    lastSyncedAt: poller.lastSyncedAt,
    count: rows.length,
    assets: rows,
  });
});

/**
 * POST /api/v1/screener/sync
 * Manually triggers a live CoinGecko snapshot + Layer A volatility scan.
 * Protected by optional SYNC_SECRET + single-flight lock + 45s cooldown to prevent token overuse.
 */
screenerRoutes.post("/sync", async (c) => {
  if (!isAuthorizedSyncRequest(c)) {
    return c.json(
      { error: "Unauthorized: valid X-Sync-Secret header required in production." },
      401,
    );
  }

  const now = Date.now();
  if (!inflightSync && now - lastManualSyncMs < MANUAL_SYNC_COOLDOWN_MS) {
    const waitSec = Math.ceil(
      (MANUAL_SYNC_COOLDOWN_MS - (now - lastManualSyncMs)) / 1000,
    );
    return c.json(
      {
        attribution: "Data powered by CoinGecko API",
        skipped: true,
        message: `Sync cooldown active (${waitSec}s remaining) to protect API quota.`,
      },
      200,
    );
  }

  const ctx = getAppContext();
  const poller = getVolatilityPoller(ctx);
  const windowParam = (c.req.query("window") ?? "1h") as VolatilityWindow;
  const window: VolatilityWindow = VALID_WINDOWS.has(windowParam)
    ? windowParam
    : "1h";
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Number(limitParam) : undefined;

  if (!inflightSync) {
    lastManualSyncMs = now;
    inflightSync = (async () => {
      const snapshotsCount = await poller.pollMarketSnapshots().catch(() => 0);
      const summary = await poller.pollVolatilityWindow(window, { limit });
      return { snapshotsCount, summary };
    })().finally(() => {
      inflightSync = null;
    });
  }

  const { snapshotsCount, summary } = await inflightSync;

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
  const anomalies = deduplicateAttributedAnomalies(
    await ctx.repo.listAttributedAnomaliesByAsset(assetId, 120),
  );
  const benchCandles =
    asset.benchmarkId !== asset.id
      ? await ctx.repo
          .getOhlcvCandles(asset.benchmarkId, window, candles.length)
          .catch(() => [])
      : [];
  const enrichedCandles = enrichCandlesWithAnalytics(candles, anomalies, {
    benchmarkCandles: benchCandles,
  });

  return c.json({
    asset,
    window,
    attribution: "Data powered by CoinGecko API",
    analyticsScope: "derived_volatility_analytics",
    redistributionNotice: DERIVED_REDISTRIBUTION_NOTICE,
    stats,
    candles: enrichedCandles,
    anomalies,
  });
});
