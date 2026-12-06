import { Hono } from "hono";
import {
  classifyNewsTheme,
  fetchDefiTvlSummary,
  NARRATIVE_THEMES,
  NewsShockProvider,
} from "@cvae/engine";
import type {
  AffectedTokenImpact,
  GlobalMarketRegime,
  MarketSnapshot,
  NewsWithTokenImpact,
} from "@cvae/shared";
import { getAppContext } from "../services/context.js";

export const newsRoutes = new Hono();

/**
 * GET /api/v1/news/impact
 * Returns major CoinGecko News (+ RSS macro headlines), detected narrative themes
 * (Quantum/ECC/RSA, AI/NVDA, DeFi TVL drain, Macro, Solana), global market/TVL regime,
 * and live affected token prices (1h / 24h / 7d) directly underneath each headline.
 */
newsRoutes.get("/impact", async (c) => {
  const ctx = getAppContext();
  const themeFilter = c.req.query("theme");
  const sourceFilter = c.req.query("source"); // coingecko | all

  const newsProvider = new NewsShockProvider({
    coingecko: ctx.coingecko,
    watchlist: ctx.watchlist,
    cryptopanicApiKey: process.env.CRYPTOPANIC_API_KEY || undefined,
    enableRss: sourceFilter !== "coingecko",
    coingeckoNewsPages: 3,
  });

  // Fetch news, live snapshots, global CoinGecko metrics, and DeFiLlama TVL in parallel
  const [rawEvents, existingSnapshots, globalRes, tvlSummary] =
    await Promise.all([
      newsProvider.fetchRecentEvents().catch(() => []),
      ctx.repo.listMarketSnapshots(),
      ctx.hasCoinGeckoKey
        ? ctx.coingecko.getGlobalMarketData().catch(() => null)
        : Promise.resolve(null),
      fetchDefiTvlSummary(
        process.env.DEFILLAMA_API_BASE_URL || "https://api.llama.fi",
      ),
    ]);

  // Refresh market snapshots live if empty or missing 7d changes
  let snapshots: MarketSnapshot[] = existingSnapshots;
  const needsSnapshotRefresh =
    snapshots.length === 0 ||
    snapshots.every((s) => s.change7dPct === undefined);
  if (needsSnapshotRefresh && ctx.hasCoinGeckoKey) {
    try {
      const fresh = await ctx.coingecko.getMarketSnapshots(
        ctx.watchlist.map((a) => a.coingeckoId),
      );
      const cgToId = new Map(ctx.watchlist.map((a) => [a.coingeckoId, a.id]));
      snapshots = fresh.map((s) => ({
        ...s,
        assetId: cgToId.get(s.assetId) ?? s.assetId,
      }));
      await ctx.repo.saveMarketSnapshots(snapshots);
    } catch {
      // Keep cached snapshots on upstream failure
    }
  }

  const snapByAsset = new Map(snapshots.map((s) => [s.assetId, s]));
  const assetById = new Map(ctx.watchlist.map((a) => [a.id, a]));

  const items: NewsWithTokenImpact[] = rawEvents
    .map((ev) => {
      const classified = classifyNewsTheme(
        `${ev.title} ${ev.summary}`,
        ctx.watchlist,
      );

      const affectedTokens: AffectedTokenImpact[] = [];
      for (const id of classified.assetIds) {
        const asset = assetById.get(id);
        if (!asset) continue;
        const snap = snapByAsset.get(id);
        affectedTokens.push({
          assetId: asset.id,
          symbol: asset.symbol,
          name: asset.name,
          category: asset.category,
          priceUsd: snap?.priceUsd ?? null,
          change1hPct: snap?.change1hPct,
          change24hPct: snap?.change24hPct,
          change7dPct: snap?.change7dPct,
          expectedDirection:
            classified.directionalHints[asset.id] ?? "volatile",
        });
      }

      return {
        id: ev.id,
        title: ev.title,
        summary: ev.summary,
        sourceName: ev.sourceName,
        sourceUrl: ev.sourceUrl,
        sourceType: ev.sourceType,
        occurredAt: ev.occurredAt,
        themeId: classified.themeId,
        themeLabel: classified.themeLabel,
        themeColorHex: classified.themeColorHex,
        impactBrief: classified.impactBrief,
        affectedTokens,
      };
    })
    .filter((item) => {
      if (sourceFilter === "coingecko" && item.sourceType !== "coingecko_news") {
        return false;
      }
      if (themeFilter && themeFilter !== "all" && item.themeId !== themeFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, 45);

  const globalData = globalRes?.data;
  const globalRegime: GlobalMarketRegime = {
    totalMarketCapUsd: globalData?.total_market_cap?.usd,
    marketCapChange24hPct: globalData?.market_cap_change_percentage_24h_usd,
    totalVolume24hUsd: globalData?.total_volume?.usd,
    btcDominancePct: globalData?.market_cap_percentage?.btc,
    defiTvlUsd: tvlSummary?.latestTvlUsd,
    defiTvlChange7dPct: tvlSummary?.change7dPct,
    updatedAt: new Date().toISOString(),
  };

  return c.json({
    attribution: "Data powered by CoinGecko API & DeFiLlama",
    globalRegime,
    themes: NARRATIVE_THEMES.map((t) => ({
      id: t.id,
      label: t.label,
      colorHex: t.colorHex,
    })),
    count: items.length,
    items,
  });
});
