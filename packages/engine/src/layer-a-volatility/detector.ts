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

function classifySeverity(absZ: number, volumeRatio: number): AnomalySeverity {
  if (
    absZ >= VOLATILITY_THRESHOLDS.Z_SCORE_EXTREME ||
    volumeRatio >= VOLATILITY_THRESHOLDS.VOLUME_SPIKE_MULTIPLIER * 2
  ) {
    return "extreme";
  }
  if (absZ >= 3.2 || volumeRatio >= 4.5) {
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
 * Layer A: Quantitative Volatility Detector.
 * Flags an AnomalyEvent whenever |Z_t| > 2.5 or volume spikes > 3x its 7-day moving average.
 */
export function detectVolatilityAnomaly(
  params: DetectAnomalyParams,
): AnomalyEvent | null {
  const { asset, candles, benchmarkCandles, window } = params;
  const stats = computeRollingVolatilityStats(candles, window);
  if (!stats) return null;

  const absZ = Math.abs(stats.zScore);
  const isZScoreSpike = absZ > VOLATILITY_THRESHOLDS.Z_SCORE_ANOMALY;
  const isVolumeSpike =
    stats.volumeRatioVs7dMa > VOLATILITY_THRESHOLDS.VOLUME_SPIKE_MULTIPLIER;

  if (!isZScoreSpike && !isVolumeSpike) {
    return null;
  }

  const divergence: CrossAssetDivergence = computeCrossAssetDivergence({
    assetCandles: candles,
    benchmarkCandles,
    benchmarkId: asset.benchmarkId,
  });

  const latestCandle = candles[candles.length - 1]!;
  const triggerReason =
    isZScoreSpike && isVolumeSpike
      ? "both"
      : isZScoreSpike
        ? "z_score"
        : "volume_spike";

  return {
    id: `${asset.id}-${window}-${latestCandle.timestamp}`,
    assetId: asset.id,
    symbol: asset.symbol,
    window,
    detectedAt: new Date(latestCandle.timestamp).toISOString(),
    timestampMs: latestCandle.timestamp,
    direction: stats.latestReturnPct >= 0 ? "up" : "down",
    priceUsd: latestCandle.close,
    returnPct: Number(stats.latestReturnPct.toFixed(3)),
    zScore: Number(stats.zScore.toFixed(3)),
    realizedVolatilityPct: Number(stats.realizedVolatilityPct.toFixed(3)),
    volumeRatioVs7dMa: Number(stats.volumeRatioVs7dMa.toFixed(2)),
    severity: classifySeverity(absZ, stats.volumeRatioVs7dMa),
    triggerReason,
    divergence,
  };
}
