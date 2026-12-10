import { Hono } from "hono";
import {
  attributeVolatilityAnomaly,
  computeRollingVolatilityStats,
  detectVolatilityAnomaly,
} from "@cvae/engine";
import type { AttributedAnomaly, OhlcvCandle, WatchlistAsset } from "@cvae/shared";
import { createIpRateLimiter } from "../middleware/security.js";
import { getAppContext } from "../services/context.js";
import {
  DERIVED_REDISTRIBUTION_NOTICE,
  enrichCandlesWithAnalytics,
} from "../utils/analytics-enrichment.js";

const BASE58_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SWR_FRESH_MS = 10 * 60_000; // 10 minutes fresh TTL
const SWR_STALE_MAX_MS = 30 * 60_000; // Serve stale up to 30m while revalidating

export interface OnchainSolanaAnalysisPayload {
  attribution: string;
  analyticsScope: "derived_volatility_analytics";
  redistributionNotice: string;
  mode: "onchain_lazy_lookup";
  cached: boolean;
  analyzedAt: string;
  regime: "NORMAL" | "ELEVATED" | "HIGH_VOL";
  llmInvoked: boolean;
  asset: WatchlistAsset & {
    topPoolAddress: string | null;
    topPoolName: string | null;
    imageUrl?: string;
    priceUsd: number;
    marketCapUsd?: number;
    fdvUsd?: number;
    volume24hUsd: number;
    change1hPct?: number;
    change24hPct?: number;
  };
  stats: ReturnType<typeof computeRollingVolatilityStats>;
  candles: OhlcvCandle[];
  anomalies: AttributedAnomaly[];
  summaryNote: string;
}

interface SwrEntry {
  data: OnchainSolanaAnalysisPayload;
  cachedAt: number;
}

const analysisCache = new Map<string, SwrEntry>();
const inflightLookups = new Map<string, Promise<OnchainSolanaAnalysisPayload>>();

async function runOnchainAnalysis(
  mint: string,
): Promise<OnchainSolanaAnalysisPayload> {
  const ctx = getAppContext();
  if (!ctx.hasCoinGeckoKey) {
    throw new Error("COINGECKO_API_KEY is not configured on this server.");
  }

  // 1. Fetch on-chain token metadata & top Solana DEX pool via CoinGecko Onchain API
  const tokenInfo = await ctx.coingecko.getSolanaOnchainToken(mint);

  // 2. Fetch last 48 hourly OHLCV candles for top pool + SOL benchmark candles in parallel
  const [poolCandles, solBenchCandles] = await Promise.all([
    tokenInfo.topPoolAddress
      ? ctx.coingecko
          .getSolanaPoolOhlcv(tokenInfo.topPoolAddress, "hour", 48)
          .catch(() => [] as OhlcvCandle[])
      : Promise.resolve([] as OhlcvCandle[]),
    ctx.repo
      .getOhlcvCandles("solana", "1h", 72)
      .then((rows) =>
        rows.length >= 12
          ? rows
          : ctx.coingecko.getOhlcCandles("solana", 7).catch(() => []),
      )
      .catch(() => [] as OhlcvCandle[]),
  ]);

  // Compute 1h and 24h returns from pool candles if available
  const lastClose =
    poolCandles.length > 0
      ? poolCandles[poolCandles.length - 1]!.close
      : tokenInfo.priceUsd;
  const prev1hClose =
    poolCandles.length >= 2
      ? poolCandles[poolCandles.length - 2]!.close
      : undefined;
  const prev24hClose =
    poolCandles.length >= 25
      ? poolCandles[poolCandles.length - 25]!.close
      : poolCandles[0]?.close;

  const change1hPct =
    prev1hClose && prev1hClose > 0
      ? Number((((lastClose - prev1hClose) / prev1hClose) * 100).toFixed(2))
      : undefined;
  const change24hPct =
    tokenInfo.priceChange24hPct ??
    (prev24hClose && prev24hClose > 0
      ? Number((((lastClose - prev24hClose) / prev24hClose) * 100).toFixed(2))
      : undefined);

  // 3. Layer A quantitative volatility stats & anomaly detection
  const stats =
    poolCandles.length >= 4
      ? computeRollingVolatilityStats(poolCandles, "1h")
      : null;

  const syntheticAsset: WatchlistAsset = {
    id: mint,
    symbol: tokenInfo.symbol,
    name: tokenInfo.name,
    category: "solana_token",
    sector: "Solana Long-Tail On-Chain",
    chain: "solana",
    coingeckoId: mint,
    solanaMint: mint,
    benchmarkId: "solana",
  };

  const anomaly =
    poolCandles.length >= 8
      ? detectVolatilityAnomaly({
          asset: syntheticAsset,
          candles: poolCandles,
          benchmarkCandles: solBenchCandles.length >= 8 ? solBenchCandles : [],
          window: "1h",
        })
      : null;

  const absZ = Math.abs(stats?.zScore ?? anomaly?.zScore ?? 0);
  const anomalies: AttributedAnomaly[] = [];
  let llmInvoked = false;
  let regime: OnchainSolanaAnalysisPayload["regime"] = "NORMAL";
  let summaryNote =
    "Normal Volatility Regime — hourly return and volume sit within typical on-chain variance; no Gemini LLM call required.";

  // 4. Strictly gate LLM attribution behind |Z_t| > 2.5 to protect Gemini quota
  if (anomaly && absZ > 2.5) {
    regime = absZ >= 3.2 ? "HIGH_VOL" : "ELEVATED";
    const recentCatalysts = await ctx.repo.queryCatalystWindow(
      anomaly.timestampMs - 2 * 3600_000,
      anomaly.timestampMs + 30 * 60_000,
      undefined,
      "solana",
    );
    const attribution = await attributeVolatilityAnomaly({
      anomaly,
      chain: "solana",
      catalystEvents: recentCatalysts,
      llm: ctx.llm,
    });
    llmInvoked =
      Boolean(ctx.llm) &&
      attribution.modelUsed !== "deterministic-beta-filter" &&
      attribution.modelUsed !== "deterministic-no-catalyst";
    anomalies.push({ anomaly, attribution });
    summaryNote = attribution.explanation;
  } else if (anomaly) {
    regime = "ELEVATED";
    summaryNote = `Elevated on-chain volume (${anomaly.volumeRatioVs7dMa.toFixed(1)}x MA) with moderate Z-score (${anomaly.zScore}σ); deterministic filter active (LLM triggers only above |Z| > 2.5).`;
  }

  // 5. Enrich every candle with derived analytics fields (Task 2 compliance)
  const enrichedCandles = enrichCandlesWithAnalytics(poolCandles, anomalies, {
    benchmarkCandles: solBenchCandles,
  });

  const payload: OnchainSolanaAnalysisPayload = {
    attribution: "Data powered by CoinGecko API",
    analyticsScope: "derived_volatility_analytics",
    redistributionNotice: DERIVED_REDISTRIBUTION_NOTICE,
    mode: "onchain_lazy_lookup",
    cached: false,
    analyzedAt: new Date().toISOString(),
    regime,
    llmInvoked,
    asset: {
      ...syntheticAsset,
      topPoolAddress: tokenInfo.topPoolAddress,
      topPoolName: tokenInfo.topPoolName,
      imageUrl: tokenInfo.imageUrl,
      priceUsd: tokenInfo.priceUsd || lastClose,
      marketCapUsd: tokenInfo.marketCapUsd,
      fdvUsd: tokenInfo.fdvUsd,
      volume24hUsd: tokenInfo.volume24hUsd,
      change1hPct,
      change24hPct,
    },
    stats,
    candles: enrichedCandles,
    anomalies,
    summaryNote,
  };

  analysisCache.set(mint, { data: payload, cachedAt: Date.now() });
  return payload;
}

export const analyzeRoutes = new Hono();

// Strict 10 requests/minute per IP on on-demand long-tail analysis
analyzeRoutes.use(
  "/solana/*",
  createIpRateLimiter({ limit: 10, bucketPrefix: "analyze-solana" }),
);

/**
 * GET /api/v1/analyze/solana/:mint
 * On-demand lazy lookup + 10m SWR cache for ANY Solana SPL token mint address.
 */
analyzeRoutes.get("/solana/:mint", async (c) => {
  const mint = c.req.param("mint").trim();
  if (!BASE58_MINT_RE.test(mint)) {
    return c.json(
      {
        error:
          "Invalid Solana mint address. Expected a Base58 SPL mint (32–44 characters).",
      },
      400,
    );
  }

  const now = Date.now();
  const cached = analysisCache.get(mint);

  // Fresh SWR cache hit (< 10m)
  if (cached && now - cached.cachedAt < SWR_FRESH_MS) {
    return c.json({ ...cached.data, cached: true });
  }

  // Stale-while-revalidate window (10m–30m): return immediately & refresh in background
  if (cached && now - cached.cachedAt < SWR_STALE_MAX_MS) {
    if (!inflightLookups.has(mint)) {
      const bg = runOnchainAnalysis(mint)
        .catch(() => cached.data)
        .finally(() => {
          inflightLookups.delete(mint);
        });
      inflightLookups.set(mint, bg);
    }
    return c.json({ ...cached.data, cached: true });
  }

  // Cache miss — deduplicate concurrent requests for the same mint
  try {
    let task = inflightLookups.get(mint);
    if (!task) {
      task = runOnchainAnalysis(mint).finally(() => {
        inflightLookups.delete(mint);
      });
      inflightLookups.set(mint, task);
    }
    const result = await task;
    return c.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "On-chain token analysis failed";
    const status = msg.includes("404") || msg.includes("not found") ? 404 : 502;
    return c.json({ error: msg }, status);
  }
});
