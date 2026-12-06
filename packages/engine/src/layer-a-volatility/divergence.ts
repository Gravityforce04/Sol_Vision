import {
  VOLATILITY_THRESHOLDS,
  type CrossAssetDivergence,
  type OhlcvCandle,
} from "@cvae/shared";
import {
  computePercentageReturns,
  mean,
  standardDeviation,
} from "./stats.js";

export interface DivergenceParams {
  assetCandles: OhlcvCandle[];
  benchmarkCandles: OhlcvCandle[];
  benchmarkId: string;
}

/**
 * Estimates rolling beta against a benchmark (BTC/SOL for crypto, SPYx/PAXG for tokenized RWAs)
 * and isolates idiosyncratic residual volatility from market-wide beta moves.
 */
export function computeCrossAssetDivergence(
  params: DivergenceParams,
): CrossAssetDivergence {
  const assetReturns = computePercentageReturns(params.assetCandles);
  const benchReturns = computePercentageReturns(params.benchmarkCandles);

  const len = Math.min(assetReturns.length, benchReturns.length);
  if (len < 3) {
    const latestAsset = assetReturns[assetReturns.length - 1] ?? 0;
    return {
      benchmarkId: params.benchmarkId,
      benchmarkReturnPct: benchReturns[benchReturns.length - 1] ?? 0,
      estimatedBeta: 1,
      expectedReturnPct: 0,
      residualReturnPct: latestAsset,
      residualZScore: 0,
      isIdiosyncratic: true,
    };
  }

  const aSlice = assetReturns.slice(assetReturns.length - len);
  const bSlice = benchReturns.slice(benchReturns.length - len);

  const histA = aSlice.slice(0, len - 1);
  const histB = bSlice.slice(0, len - 1);

  const meanA = mean(histA);
  const meanB = mean(histB);

  let cov = 0;
  let varB = 0;
  for (let i = 0; i < histA.length; i++) {
    const da = histA[i]! - meanA;
    const db = histB[i]! - meanB;
    cov += da * db;
    varB += db * db;
  }

  const estimatedBeta = varB > 1e-8 ? cov / varB : 1;
  const clampedBeta = Math.max(-3, Math.min(4, estimatedBeta));

  const latestAssetReturn = aSlice[len - 1]!;
  const latestBenchReturn = bSlice[len - 1]!;

  const historicalResiduals = histA.map(
    (r, idx) => r - clampedBeta * histB[idx]!,
  );
  const expectedReturnPct = clampedBeta * latestBenchReturn;
  const residualReturnPct = latestAssetReturn - expectedReturnPct;

  const resMean = mean(historicalResiduals);
  const resStd = standardDeviation(historicalResiduals);
  const residualZScore =
    resStd > 1e-8 ? (residualReturnPct - resMean) / resStd : 0;

  // Require both statistical significance (|Z_residual| >= 2.0) and a meaningful
  // unexplained move (>= 0.5%) so tiny tracking-error noise never triggers false positives.
  const isIdiosyncratic =
    Math.abs(residualZScore) >= VOLATILITY_THRESHOLDS.IDIOSYNCRATIC_RESIDUAL_Z &&
    Math.abs(residualReturnPct) >= 0.5;

  return {
    benchmarkId: params.benchmarkId,
    benchmarkReturnPct: Number(latestBenchReturn.toFixed(3)),
    estimatedBeta: Number(clampedBeta.toFixed(3)),
    expectedReturnPct: Number(expectedReturnPct.toFixed(3)),
    residualReturnPct: Number(residualReturnPct.toFixed(3)),
    residualZScore: Number(residualZScore.toFixed(3)),
    isIdiosyncratic,
  };
}
