import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { OhlcvCandle, WatchlistAsset } from "@cvae/shared";
import {
  computePercentageReturns,
  computeRollingVolatilityStats,
} from "./stats.js";
import { computeCrossAssetDivergence } from "./divergence.js";
import { detectVolatilityAnomaly } from "./detector.js";

const SAMPLE_SOL: WatchlistAsset = {
  id: "solana",
  symbol: "SOL",
  name: "Solana",
  category: "solana_token",
  sector: "L1",
  chain: "solana",
  coingeckoId: "solana",
  benchmarkId: "bitcoin",
};

function makeCandles(closes: number[], volumes?: number[]): OhlcvCandle[] {
  const start = Date.UTC(2026, 11, 1, 0, 0, 0);
  return closes.map((close, idx) => ({
    timestamp: start + idx * 3600_000,
    open: close,
    high: close * 1.005,
    low: close * 0.995,
    close,
    volume: volumes ? volumes[idx]! : 1_000_000,
  }));
}

describe("Layer A: Quantitative Volatility Detection", () => {
  it("computes percentage returns and rolling Z-score accurately", () => {
    // 20 calm hourly candles oscillating ~0.2%, followed by a sudden +9% spike
    const calm = [
      100, 100.2, 100.0, 100.3, 100.1, 100.4, 100.2, 100.5, 100.3, 100.6,
      100.4, 100.7, 100.5, 100.8, 100.6, 100.9, 100.7, 101.0, 100.8, 101.1,
      110.2,
    ];
    const candles = makeCandles(calm);
    const returns = computePercentageReturns(candles);
    assert.equal(returns.length, calm.length - 1);

    const stats = computeRollingVolatilityStats(candles, "1h");
    assert.ok(stats !== null);
    assert.ok(stats.zScore > 2.5, `Expected Z > 2.5, got ${stats.zScore}`);
    assert.ok(stats.latestReturnPct > 8.5);
  });

  it("flags an idiosyncratic Z-score anomaly when benchmark stays flat", () => {
    const solCloses = [
      100, 100.3, 100.1, 100.4, 100.2, 100.5, 100.3, 100.6, 100.4, 100.7,
      100.5, 100.8, 100.6, 100.9, 100.7, 101.0, 100.8, 101.1, 100.9, 101.0,
      109.5,
    ];
    const btcCloses = [
      90000, 90100, 90050, 90150, 90100, 90200, 90150, 90250, 90200, 90300,
      90250, 90350, 90300, 90400, 90350, 90450, 90400, 90500, 90450, 90500,
      90550,
    ];

    const anomaly = detectVolatilityAnomaly({
      asset: SAMPLE_SOL,
      candles: makeCandles(solCloses),
      benchmarkCandles: makeCandles(btcCloses),
      window: "1h",
    });

    assert.ok(anomaly !== null);
    assert.equal(anomaly.direction, "up");
    assert.equal(anomaly.triggerReason, "z_score");
    assert.equal(anomaly.divergence.isIdiosyncratic, true);
  });

  it("identifies broad market beta when asset moves strictly in lockstep with benchmark", () => {
    // Asset moves almost identically (1:1) with BTC, including a -6% drop on the last candle
    const multipliers = [
      1.0, 1.005, 0.998, 1.004, 1.001, 1.007, 1.002, 1.008, 1.003, 1.009,
      1.004, 1.01, 1.006, 1.012, 1.007, 1.013, 1.008, 1.014, 1.01, 1.015,
      0.954,
    ];
    const solCloses = multipliers.map((m) => 150 * m);
    const btcCloses = multipliers.map((m) => 95000 * m);

    const divergence = computeCrossAssetDivergence({
      assetCandles: makeCandles(solCloses),
      benchmarkCandles: makeCandles(btcCloses),
      benchmarkId: "bitcoin",
    });

    assert.equal(
      divergence.isIdiosyncratic,
      false,
      `Expected market beta (isIdiosyncratic=false), got residualZ=${divergence.residualZScore}`,
    );
  });

  it("flags a volume_spike anomaly when volume exceeds 3x moving average even with small price move", () => {
    const closes = [
      100, 100.5, 100.1, 100.6, 100.2, 100.7, 100.3, 100.8, 100.4, 100.9,
      100.5, 101.0, 100.6, 101.1, 100.7,
    ];
    const volumes = [
      1000, 1050, 980, 1020, 1010, 990, 1040, 1000, 1010, 995, 1020, 1005,
      990, 1015, 4800,
    ];

    const anomaly = detectVolatilityAnomaly({
      asset: SAMPLE_SOL,
      candles: makeCandles(closes, volumes),
      benchmarkCandles: makeCandles(closes, volumes),
      window: "1h",
    });

    assert.ok(anomaly !== null);
    assert.equal(anomaly.triggerReason, "volume_spike");
    assert.ok(anomaly.volumeRatioVs7dMa > 3);
  });
});
