import { Hono } from "hono";
import {
  computeVolatilityDna,
  deduplicateAttributedAnomalies,
  detectCrossAssetDecouplings,
} from "@cvae/engine";
import { CATALYST_TAXONOMY } from "@cvae/shared";
import { getAppContext } from "../services/context.js";

export const attributionRoutes = new Hono();

/**
 * GET /api/v1/attributions
 * Lists recent volatility anomalies paired with their Layer C categorized root cause.
 */
attributionRoutes.get("/", async (c) => {
  const ctx = getAppContext();
  const tag = c.req.query("tag");
  const minConfidence = Number(c.req.query("minConfidence") ?? 0);
  const limit = Math.min(100, Number(c.req.query("limit") ?? 50));

  const all = deduplicateAttributedAnomalies(
    await ctx.repo.listAttributedAnomalies(limit * 2),
  ).slice(0, limit);
  const items = all.filter((item) => {
    if (tag && item.attribution.primaryCatalystTag !== tag) return false;
    if (item.attribution.confidenceScore < minConfidence) return false;
    return true;
  });

  return c.json({
    attribution: "Data powered by CoinGecko API",
    filters: { tag: tag ?? null, minConfidence },
    taxonomy: CATALYST_TAXONOMY,
    count: items.length,
    items,
  });
});

/**
 * GET /api/v1/attributions/catalysts/live
 * Fetches & persists live Layer B catalyst events across all 5 categories for debugging & inspection.
 */
attributionRoutes.get("/catalysts/live", async (c) => {
  const ctx = getAppContext();
  const events = await ctx.catalysts.fetchAllRecentEvents();
  await ctx.repo.saveCatalystEvents(events);

  return c.json({
    attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    count: events.length,
    events: events.slice(0, 50),
  });
});

/**
 * GET /api/v1/attributions/decoupling/radar
 * Standout Upgrade #2: Cross-Asset Decoupling Radar (winners & losers of the same catalyst).
 */
attributionRoutes.get("/decoupling/radar", async (c) => {
  const ctx = getAppContext();
  const recent = deduplicateAttributedAnomalies(
    await ctx.repo.listAttributedAnomalies(200),
  );
  const decouplingEvents = detectCrossAssetDecouplings({
    attributedAnomalies: recent,
    watchlist: ctx.watchlist,
  });

  return c.json({
    attribution: "Data powered by CoinGecko API",
    count: decouplingEvents.length,
    decouplingEvents,
  });
});

/**
 * GET /api/v1/attributions/event/:eventId
 * Fetches a single attributed anomaly by ID for Shareable Story Cards & embeds.
 */
attributionRoutes.get("/event/:eventId", async (c) => {
  const ctx = getAppContext();
  const eventId = c.req.param("eventId");
  const all = await ctx.repo.listAttributedAnomalies(300);
  const found = all.find((item) => item.anomaly.id === eventId);
  if (!found) {
    return c.json({ error: `Attribution event not found: ${eventId}` }, 404);
  }
  return c.json({
    attribution: "Data powered by CoinGecko API",
    item: found,
  });
});

/**
 * GET /api/v1/attributions/:assetId/dna
 * Standout Upgrade #1: Historical Volatility DNA breakdown (e.g., 90d catalyst shares).
 */
attributionRoutes.get("/:assetId/dna", async (c) => {
  const ctx = getAppContext();
  const assetId = c.req.param("assetId");
  const lookbackDays = Number(c.req.query("days") ?? 90);
  const thresholdPct = Number(c.req.query("thresholdPct") ?? 5);

  const asset = ctx.watchlist.find((a) => a.id === assetId);
  const history = deduplicateAttributedAnomalies(
    await ctx.repo.listAttributedAnomaliesByAsset(assetId, 500),
  );
  const dna = computeVolatilityDna({
    assetId,
    symbol: asset?.symbol ?? assetId.toUpperCase(),
    history,
    lookbackDays,
    thresholdPct,
  });

  return c.json({
    ...dna,
    attribution: "Data powered by CoinGecko API",
  });
});
