import type {
  OhlcvCandle,
  RollingVolatilityStats,
  VolatilityWindow,
} from "@cvae/shared";

/**
 * Compute percentage returns from sequential OHLCV candles:
 * r_t = ((close_t - close_{t-1}) / close_{t-1}) * 100
 */
export function computePercentageReturns(candles: OhlcvCandle[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1]!.close;
    const curr = candles[i]!.close;
    if (prev > 0) {
      returns.push(((curr - prev) / prev) * 100);
    }
  }
  return returns;
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Computes rolling volatility statistics and Z-score for the latest candle:
 * Z_t = (r_t - mu_rolling) / sigma_rolling
 */
export function computeRollingVolatilityStats(
  candles: OhlcvCandle[],
  window: VolatilityWindow,
  lookbackPeriods = 24,
): RollingVolatilityStats | null {
  if (candles.length < 4) return null;

  const returns = computePercentageReturns(candles);
  if (returns.length < 3) return null;

  const latestReturnPct = returns[returns.length - 1]!;
  const baselineSlice = returns.slice(
    Math.max(0, returns.length - 1 - lookbackPeriods),
    returns.length - 1,
  );

  const rollingMeanPct = mean(baselineSlice);
  const rollingStdDevPct = standardDeviation(baselineSlice);
  const zScore =
    rollingStdDevPct > 1e-8
      ? (latestReturnPct - rollingMeanPct) / rollingStdDevPct
      : 0;

  // Realized volatility (period-scaled standard deviation of recent returns)
  const realizedVolatilityPct =
    rollingStdDevPct * Math.sqrt(Math.max(1, baselineSlice.length));

  // Volume ratio vs rolling average (approximates 7d MA when fed 7d series)
  const latestVolume = candles[candles.length - 1]!.volume;
  const baselineVolumes = candles
    .slice(0, candles.length - 1)
    .map((c) => c.volume)
    .filter((v) => v > 0);
  const avgVolume = mean(baselineVolumes);
  const volumeRatioVs7dMa = avgVolume > 0 ? latestVolume / avgVolume : 1;

  return {
    window,
    latestReturnPct,
    rollingMeanPct,
    rollingStdDevPct,
    realizedVolatilityPct,
    zScore,
    volumeRatioVs7dMa,
  };
}
