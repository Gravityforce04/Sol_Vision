import type {
  AttributedAnomaly,
  DerivedVolatilityProfile,
  MarketSnapshot,
  OhlcvCandle,
} from "@cvae/shared";

export const DERIVED_ANALYTICS_HEADER_VALUE =
  "Derived analytics powered by CoinGecko API";

export const DERIVED_REDISTRIBUTION_NOTICE =
  "Derived volatility analytics only; raw CoinGecko market data is not redistributed.";

/**
 * Enriches every candle with SolVision's proprietary per-bar derived metrics
 * (`z_score`, `realized_vol`, `beta_residual`, `is_anomaly`, `attributed_catalyst_id`)
 * so no public endpoint acts as a raw CoinGecko OHLCV pass-through.
 */
export function enrichCandlesWithAnalytics(
  candles: OhlcvCandle[],
  anomalies: AttributedAnomaly[],
  options?: { benchmarkCandles?: OhlcvCandle[]; lookback?: number },
): OhlcvCandle[] {
  if (candles.length === 0) return [];
  const lookback = options?.lookback ?? 20;
  const benchCandles = options?.benchmarkCandles ?? [];

  // Map anomaly timestamps for fast nearest-candle attribution matching
  const anomalyEntries = anomalies.map((item) => ({
    ts: item.anomaly.timestampMs,
    id: item.anomaly.id,
    betaResidual: item.anomaly.divergence?.residualReturnPct ?? null,
    zScore: item.anomaly.zScore,
  }));

  // Compute step returns
  const returns: number[] = [0];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1]!.close;
    const curr = candles[i]!.close;
    returns.push(prev > 0 ? ((curr - prev) / prev) * 100 : 0);
  }

  // Average spacing between candles for anomaly alignment tolerance
  const avgStepMs =
    candles.length >= 2
      ? Math.max(
          300_000,
          (candles[candles.length - 1]!.timestamp - candles[0]!.timestamp) /
            (candles.length - 1),
        )
      : 3_600_000;

  return candles.map((candle, idx) => {
    const start = Math.max(1, idx - lookback + 1);
    const slice = returns.slice(start, idx + 1);
    const mean =
      slice.length > 0
        ? slice.reduce((acc, r) => acc + r, 0) / slice.length
        : 0;
    const variance =
      slice.length > 1
        ? slice.reduce((acc, r) => acc + (r - mean) ** 2, 0) /
          (slice.length - 1)
        : 0;
    const std = Math.sqrt(variance);
    const currRet = returns[idx] ?? 0;
    const zScore =
      std > 1e-6 ? Number(((currRet - mean) / std).toFixed(2)) : 0;
    const realizedVol = Number(std.toFixed(2));

    // Match nearest attributed anomaly if within half a bar (or 90m min)
    const toleranceMs = Math.max(avgStepMs * 0.75, 90 * 60_000);
    let matchedAnomaly: (typeof anomalyEntries)[number] | null = null;
    let bestDiff = Infinity;
    for (const a of anomalyEntries) {
      const diff = Math.abs(a.ts - candle.timestamp);
      if (diff <= toleranceMs && diff < bestDiff) {
        bestDiff = diff;
        matchedAnomaly = a;
      }
    }

    // Approximate per-bar beta residual if benchmark candles provided
    let betaResidual: number | null = matchedAnomaly?.betaResidual ?? null;
    if (betaResidual === null && benchCandles.length >= 2 && idx > 0) {
      const bIdx = Math.min(benchCandles.length - 1, idx);
      const bPrev = benchCandles[Math.max(0, bIdx - 1)]!.close;
      const bCurr = benchCandles[bIdx]!.close;
      if (bPrev > 0) {
        const bRet = ((bCurr - bPrev) / bPrev) * 100;
        betaResidual = Number((currRet - bRet).toFixed(2));
      }
    }

    const isAnomaly = Boolean(matchedAnomaly) || Math.abs(zScore) > 2.5;

    return {
      timestamp: candle.timestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      z_score: matchedAnomaly ? Number(matchedAnomaly.zScore.toFixed(2)) : zScore,
      realized_vol: realizedVol,
      beta_residual: betaResidual,
      is_anomaly: isAnomaly,
      attributed_catalyst_id: matchedAnomaly?.id ?? null,
    };
  });
}

/**
 * Builds SolVision's derived volatility profile summary attached to each screener asset row.
 */
export function buildAssetVolatilityProfile(
  market: MarketSnapshot | null,
  latestAttribution: AttributedAnomaly | null,
): DerivedVolatilityProfile {
  const zScore = latestAttribution
    ? Number(latestAttribution.anomaly.zScore.toFixed(2))
    : null;
  const realizedVol = latestAttribution
    ? Number(latestAttribution.anomaly.realizedVolatilityPct.toFixed(2))
    : null;
  const betaResidual = latestAttribution
    ? Number(latestAttribution.anomaly.divergence.residualReturnPct.toFixed(2))
    : null;

  const absZ = zScore !== null ? Math.abs(zScore) : 0;
  const abs24 = Math.abs(market?.change24hPct ?? 0);
  const isAnomaly = Boolean(latestAttribution) || absZ > 2.5;

  let regime: DerivedVolatilityProfile["regime"] = "NORMAL";
  if (absZ >= 3.2 || abs24 >= 8) {
    regime = "HIGH_VOL";
  } else if (isAnomaly || abs24 >= 4.5) {
    regime = "ELEVATED";
  }

  return {
    z_score: zScore,
    realized_vol: realizedVol,
    beta_residual: betaResidual,
    is_anomaly: isAnomaly,
    regime,
    attributed_catalyst_id: latestAttribution?.anomaly.id ?? null,
  };
}
