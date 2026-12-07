import { Hono } from "hono";
import {
  classifyNewsTheme,
  fetchDefiTvlSummary,
  NARRATIVE_THEMES,
} from "@cvae/engine";
import {
  CATALYST_TAXONOMY,
  type AffectedTokenImpact,
  type CatalystTag,
  type GlobalMarketRegime,
  type MarketSnapshot,
  type NewsWithTokenImpact,
} from "@cvae/shared";
import { getAppContext } from "../services/context.js";

export const newsRoutes = new Hono();

const TYPE_CATEGORIES: Array<Exclude<CatalystTag, "MARKET_BETA" | "UNATTRIBUTED">> = [
  "NEWS_SHOCK",
  "CHAIN_UPGRADE",
  "UNSTAKE_PRESSURE",
  "WHALE_EXIT",
  "MACRO_MILESTONE",
];

/**
 * GET /api/v1/news/impact
 * Unified Catalyst & News Intelligence Hub:
 * Pulls across ALL 5 Layer B feeds (Macro & News Shocks, Chain Upgrades, Unstake & TVL/Liquidity,
 * Whale & Institutional Flows, and Structural Milestones), classifies narrative themes,
 * and attaches live affected token prices (Market Cap, 24h, 7d) directly underneath each item.
 */
newsRoutes.get("/impact", async (c) => {
  const ctx = getAppContext();
  const categoryFilter = c.req.query("category");
  const themeFilter = c.req.query("theme");

  const [rawEvents, upcomingRisks, existingSnapshots, globalRes, tvlSummary] =
    await Promise.all([
      ctx.catalysts.fetchAllRecentEvents().catch(() => []),
      ctx.catalysts.fetchAllUpcomingRisks().catch(() => []),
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

  // Merge live upcoming risks:
  // - Solana Epoch / DeFiLlama unlock windows appear under UNSTAKE_PRESSURE
  // - Scheduled upcoming upgrades & macro events appear under MACRO_MILESTONE ("Upcoming News & Upgrades")
  const mergedEvents = [...rawEvents];
  for (const risk of upcomingRisks.slice(0, 12)) {
    const targetCategory =
      risk.category === "UNSTAKE_PRESSURE"
        ? "UNSTAKE_PRESSURE"
        : "MACRO_MILESTONE";
    const upcomingId = `upcoming-${risk.id}`;
    if (
      !mergedEvents.some((e) => e.id === upcomingId) &&
      !(targetCategory === "UNSTAKE_PRESSURE" && mergedEvents.some((e) => e.id === risk.id))
    ) {
      mergedEvents.push({
        id: upcomingId,
        category: targetCategory,
        sourceType: risk.id.startsWith("solana-epoch")
          ? "helius_epoch_unstake"
          : "curated_registry",
        sourceName: `${risk.sourceName} (In ~${risk.hoursUntil}h)`,
        sourceUrl: risk.sourceUrl,
        title: `[Upcoming • ${risk.hoursUntil}h] ${risk.title}`,
        summary: risk.summary,
        occurredAt: risk.scheduledAt,
        assetIds: risk.assetIds,
        chain: risk.chain,
        authorityScore: 0.9,
      });
    }
  }

  const allMapped: NewsWithTokenImpact[] = mergedEvents.map((ev) => {
    const classified = classifyNewsTheme(
      `${ev.title} ${ev.summary}`,
      ctx.watchlist,
    );

    // Combine explicit provider assetIds with thematic assetIds
    const mergedIds = [...new Set([...ev.assetIds, ...classified.assetIds])].slice(
      0,
      8,
    );

    const affectedTokens: AffectedTokenImpact[] = [];
    for (const id of mergedIds) {
      const asset = assetById.get(id);
      if (!asset) continue;
      const snap = snapByAsset.get(id);
      affectedTokens.push({
        assetId: asset.id,
        symbol: asset.symbol,
        name: asset.name,
        category: asset.category,
        priceUsd: snap?.priceUsd ?? null,
        marketCapUsd: snap?.marketCapUsd,
        change1hPct: snap?.change1hPct,
        change24hPct: snap?.change24hPct,
        change7dPct: snap?.change7dPct,
        expectedDirection:
          classified.directionalHints[asset.id] ?? "volatile",
      });
    }

    const catMeta = CATALYST_TAXONOMY[ev.category];
    return {
      id: ev.id,
      title: ev.title,
      summary: ev.summary,
      sourceName: ev.sourceName,
      sourceUrl: ev.sourceUrl,
      sourceType: ev.sourceType,
      catalystCategory: ev.category,
      occurredAt: ev.occurredAt,
      themeId: classified.themeId,
      themeLabel:
        ev.category === "NEWS_SHOCK" ? classified.themeLabel : catMeta.label,
      themeColorHex:
        ev.category === "NEWS_SHOCK" ? classified.themeColorHex : catMeta.colorHex,
      impactBrief:
        ev.category === "NEWS_SHOCK"
          ? classified.impactBrief
          : catMeta.description,
      affectedTokens,
    };
  });

  // Compute live counts per catalyst type before applying filters
  const categoryBreakdown = TYPE_CATEGORIES.map((tag) => {
    const matching = allMapped.filter((i) => i.catalystCategory === tag);
    return {
      tag,
      label: CATALYST_TAXONOMY[tag].label,
      shortLabel: CATALYST_TAXONOMY[tag].shortLabel,
      colorHex: CATALYST_TAXONOMY[tag].colorHex,
      count: matching.length,
      latestTitle: matching[0]?.title ?? null,
    };
  });

  const items = allMapped
    .filter((item) => {
      if (
        categoryFilter &&
        categoryFilter !== "all" &&
        item.catalystCategory !== categoryFilter
      ) {
        return false;
      }
      if (themeFilter && themeFilter !== "all" && item.themeId !== themeFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, 60);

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
    attribution: "Data powered by CoinGecko API, Helius Solana RPC & DeFiLlama",
    globalRegime,
    categoryBreakdown,
    themes: NARRATIVE_THEMES.map((t) => ({
      id: t.id,
      label: t.label,
      colorHex: t.colorHex,
    })),
    count: items.length,
    items,
  });
});
