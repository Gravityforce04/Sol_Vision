import { Hono } from "hono";
import {
  classifyNewsTheme,
  deduplicateCatalystEvents,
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
import { isAuthorizedSyncRequest } from "../middleware/security.js";
import { getAppContext } from "../services/context.js";

export const newsRoutes = new Hono();

const TYPE_CATEGORIES: Array<
  Exclude<CatalystTag, "MARKET_BETA" | "UNATTRIBUTED">
> = [
  "NEWS_SHOCK",
  "CHAIN_UPGRADE",
  "UNSTAKE_PRESSURE",
  "WHALE_EXIT",
  "MACRO_MILESTONE",
];

interface CachedNewsPayload {
  allMapped: NewsWithTokenImpact[];
  categoryBreakdown: Array<{
    tag: string;
    label: string;
    shortLabel: string;
    colorHex: string;
    count: number;
    latestTitle: string | null;
  }>;
  globalRegime: GlobalMarketRegime;
  cachedAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute SWR cache
let cachedPayload: CachedNewsPayload | null = null;
let inflightRefresh: Promise<CachedNewsPayload> | null = null;

async function buildNewsPayload(): Promise<CachedNewsPayload> {
  const ctx = getAppContext();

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
      // Keep cached snapshots
    }
  }

  const snapByAsset = new Map(snapshots.map((s) => [s.assetId, s]));
  const assetById = new Map(ctx.watchlist.map((a) => [a.id, a]));

  const mergedById = new Map(rawEvents.map((ev) => [ev.id, ev]));
  for (const risk of upcomingRisks.slice(0, 12)) {
    const targetCategory =
      risk.category === "UNSTAKE_PRESSURE"
        ? "UNSTAKE_PRESSURE"
        : "MACRO_MILESTONE";
    const existing = mergedById.get(risk.id);
    // Avoid duplicating curated upgrades/milestones that were already returned in rawEvents
    mergedById.set(risk.id, {
      id: risk.id,
      category: targetCategory,
      sourceType: risk.id.startsWith("solana-epoch")
        ? "helius_epoch_unstake"
        : existing?.sourceType ?? "curated_registry",
      sourceName: `${risk.sourceName} (In ~${risk.hoursUntil}h)`,
      sourceUrl: risk.sourceUrl ?? existing?.sourceUrl,
      imageUrl: existing?.imageUrl,
      title: `[Upcoming • ${risk.hoursUntil}h] ${risk.title}`,
      summary: risk.summary,
      occurredAt: risk.scheduledAt,
      assetIds: risk.assetIds,
      chain: risk.chain,
      authorityScore: 0.9,
    });
  }

  const mergedEvents = deduplicateCatalystEvents([...mergedById.values()]);

  const allMapped: NewsWithTokenImpact[] = mergedEvents
    .map((ev) => {
      const classified = classifyNewsTheme(
        `${ev.title} ${ev.summary}`,
        ctx.watchlist,
      );
      const mergedIds = [
        ...new Set([...ev.assetIds, ...classified.assetIds]),
      ].slice(0, 8);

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
        imageUrl: ev.imageUrl,
        sourceType: ev.sourceType,
        catalystCategory: ev.category,
        occurredAt: ev.occurredAt,
        themeId: classified.themeId,
        themeLabel:
          ev.category === "NEWS_SHOCK" ? classified.themeLabel : catMeta.label,
        themeColorHex:
          ev.category === "NEWS_SHOCK"
            ? classified.themeColorHex
            : catMeta.colorHex,
        impactBrief:
          ev.category === "NEWS_SHOCK"
            ? classified.impactBrief
            : catMeta.description,
        affectedTokens,
      };
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));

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

  const payload: CachedNewsPayload = {
    allMapped,
    categoryBreakdown,
    globalRegime,
    cachedAt: Date.now(),
  };
  cachedPayload = payload;
  return payload;
}

export function warmNewsCache(): void {
  if (inflightRefresh) return;
  inflightRefresh = buildNewsPayload()
    .catch((err) => {
      console.error("[solvision-news] Background refresh failed:", err);
      return (
        cachedPayload ?? {
          allMapped: [],
          categoryBreakdown: [],
          globalRegime: { updatedAt: new Date().toISOString() },
          cachedAt: Date.now(),
        }
      );
    })
    .finally(() => {
      inflightRefresh = null;
    });
}

/**
 * GET /api/v1/news/impact
 * Uses 5-minute stale-while-revalidate caching so page loads return in < 30ms.
 */
newsRoutes.get("/impact", async (c) => {
  const categoryFilter = c.req.query("category");
  const themeFilter = c.req.query("theme");
  const wantsRefresh = c.req.query("refresh") === "1";
  const allowRefresh =
    wantsRefresh &&
    isAuthorizedSyncRequest(c) &&
    (!cachedPayload || Date.now() - cachedPayload.cachedAt > 30_000);

  let data: CachedNewsPayload;
  if (cachedPayload && !allowRefresh) {
    data = cachedPayload;
    if (Date.now() - cachedPayload.cachedAt > CACHE_TTL_MS) {
      warmNewsCache();
    }
  } else {
    if (!inflightRefresh) {
      warmNewsCache();
    }
    data = await inflightRefresh!;
  }

  const items = data.allMapped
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
    .slice(0, 60);

  return c.json({
    attribution: "Data powered by CoinGecko API, Helius Solana RPC & DeFiLlama",
    globalRegime: data.globalRegime,
    categoryBreakdown: data.categoryBreakdown,
    themes: NARRATIVE_THEMES.map((t) => ({
      id: t.id,
      label: t.label,
      colorHex: t.colorHex,
    })),
    count: items.length,
    items,
  });
});
