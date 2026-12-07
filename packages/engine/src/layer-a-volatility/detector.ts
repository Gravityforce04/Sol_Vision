import {
  VOLATILITY_THRESHOLDS,
  type AnomalyEvent,
  type AnomalySeverity,
  type CrossAssetDivergence,
  type OhlcvCandle,
  type VolatilityWindow,
  type WatchlistAsset,
} from "@cvae/shared";
import { computeRollingVolatilityStats } from "./stats.js";
import { computeCrossAssetDivergence } from "./divergence.js";

function classifySeverity(
  absZ: number,
  volumeRatio: number,
  absReturnPct: number,
): AnomalySeverity {
  if (
    absZ >= VOLATILITY_THRESHOLDS.Z_SCORE_EXTREME ||
    volumeRatio >= VOLATILITY_THRESHOLDS.VOLUME_SPIKE_MULTIPLIER * 2 ||
    absReturnPct >= 10
  ) {
    return "extreme";
  }
  if (absZ >= 3.2 || volumeRatio >= 4.5 || absReturnPct >= 6.5) {
    return "high";
  }
  return "moderate";
}

export interface DetectAnomalyParams {
  asset: WatchlistAsset;
  candles: OhlcvCandle[];
  benchmarkCandles: OhlcvCandle[];
  window: VolatilityWindow;
}

/**
 * Layer A: Multi-Regime Quantitative Volatility Detector.
 * Flags an AnomalyEvent when ANY of the following hold:
 * 1. Statistical spike: |Z_t| > 2.5
 * 2. Volume surge: volume > 3x rolling 7d moving average
 * 3. Asset-class-aware price shock (4h/24h): >= 3.5% for tokenized RWAs (stocks/gold), >= 5.0% for crypto
 * 4. Multi-day regime move (24h): 3-day cumulative return >= 6% (RWAs) or >= 10% (crypto)
 */
export function detectVolatilityAnomaly(
  params: DetectAnomalyParams,
): AnomalyEvent | null {
  const { asset, candles, benchmarkCandles, window } = params;
  const stats = computeRollingVolatilityStats(candles, window);
  if (!stats) return null;

  const absZ = Math.abs(stats.zScore);
  const absRet = Math.abs(stats.latestReturnPct);
  const isZScoreSpike = absZ > VOLATILITY_THRESHOLDS.Z_SCORE_ANOMALY;
  const isVolumeSpike =
    stats.volumeRatioVs7dMa > VOLATILITY_THRESHOLDS.VOLUME_SPIKE_MULTIPLIER;

  const isRwa = asset.category === "tokenized_rwa";
  const singleCandleThreshold = isRwa ? 3.5 : 5.0;
  const isPriceShock =
    (window === "4h" || window === "24h") && absRet >= singleCandleThreshold;

  // Also check rolling ~24h cumulative return inside intraday candle series (e.g., 1h/4h scans)
  // so steady >5% (>3.5% RWA) moves spread across several candles within 24h are always caught.
  let rolling24hReturnPct: number | null = null;
  let isRolling24hShock = false;
  const latestCandle = candles[candles.length - 1]!;
  const target24hAgoMs = latestCandle.timestamp - 24 * 60 * 60 * 1000;
  let base24hCandle = candles[0]!;
  let bestDiff = Infinity;
  for (const c of candles) {
    const diff = Math.abs(c.timestamp - target24hAgoMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      base24hCandle = c;
    }
  }
  if (
    base24hCandle.timestamp < latestCandle.timestamp &&
    bestDiff <= 6 * 60 * 60 * 1000 &&
    base24hCandle.close > 0
  ) {
    rolling24hReturnPct =
      ((latestCandle.close - base24hCandle.close) / base24hCandle.close) * 100;
    isRolling24hShock = Math.abs(rolling24hReturnPct) >= singleCandleThreshold;
  }

  // Check 3-candle cumulative regime move on daily (24h) series so sustained multi-day selloffs
  // (e.g., Wed->Sun -15% drawdown) are detected even as rolling sigma expands.
  let isMultiDayRegime = false;
  if (window === "24h" && candles.length >= 4) {
    const startClose = candles[candles.length - 4]!.close;
    const endClose = candles[candles.length - 1]!.close;
    if (startClose > 0) {
      const cum3dPct = Math.abs(((endClose - startClose) / startClose) * 100);
      isMultiDayRegime = cum3dPct >= (isRwa ? 6.0 : 10.0) && absRet >= 2.0;
    }
  }

  if (
    !isZScoreSpike &&
    !isVolumeSpike &&
    !isPriceShock &&
    !isRolling24hShock &&
    !isMultiDayRegime
  ) {
    return null;
  }

  const divergence: CrossAssetDivergence = computeCrossAssetDivergence({
    assetCandles: candles,
    benchmarkCandles,
    benchmarkId: asset.benchmarkId,
  });

  let triggerReason: AnomalyEvent["triggerReason"];
  if (isZScoreSpike && isVolumeSpike) {
    triggerReason = "both";
  } else if (isZScoreSpike) {
    triggerReason = "z_score";
  } else if (isVolumeSpike) {
    triggerReason = "volume_spike";
  } else if (isPriceShock || isRolling24hShock) {
    triggerReason = "price_shock";
  } else {
    triggerReason = "multi_day_regime";
  }

  const effectiveReturnPct =
    !isZScoreSpike && !isPriceShock && isRolling24hShock && rolling24hReturnPct !== null
      ? rolling24hReturnPct
      : stats.latestReturnPct;

  return {
    id: `${asset.id}-${window}-${latestCandle.timestamp}`,
    assetId: asset.id,
    symbol: asset.symbol,
    window,
    detectedAt: new Date(latestCandle.timestamp).toISOString(),
    timestampMs: latestCandle.timestamp,
    direction: effectiveReturnPct >= 0 ? "up" : "down",
    priceUsd: latestCandle.close,
    returnPct: Number(effectiveReturnPct.toFixed(3)),
    zScore: Number(stats.zScore.toFixed(3)),
    realizedVolatilityPct: Number(stats.realizedVolatilityPct.toFixed(3)),
    volumeRatioVs7dMa: Number(stats.volumeRatioVs7dMa.toFixed(2)),
    severity: classifySeverity(
      absZ,
      stats.volumeRatioVs7dMa,
      Math.max(absRet, Math.abs(effectiveReturnPct)),
    ),
    triggerReason,
    divergence,
  };
}
