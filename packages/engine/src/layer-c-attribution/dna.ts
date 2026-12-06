import type {
  AttributedAnomaly,
  VolatilityDnaBucket,
  VolatilityDnaProfile,
} from "@cvae/shared";

/**
 * Standout Upgrade #1: "Volatility DNA" (Historical Catalyst Fingerprinting).
 * Aggregates historical significant moves (e.g. >5% over 90 days) to reveal what
 * historically drives an asset's volatility.
 */
export function computeVolatilityDna(params: {
  assetId: string;
  symbol: string;
  history: AttributedAnomaly[];
  lookbackDays?: number;
  thresholdPct?: number;
}): VolatilityDnaProfile {
  const lookbackDays = params.lookbackDays ?? 90;
  const thresholdPct = params.thresholdPct ?? 5;
  const cutoffMs = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;

  const significant = params.history.filter(
    (item) =>
      item.anomaly.assetId === params.assetId &&
      item.anomaly.timestampMs >= cutoffMs &&
      Math.abs(item.anomaly.returnPct) >= thresholdPct,
  );

  const grouped = new Map<string, { count: number; totalAbsReturn: number }>();

  for (const item of significant) {
    const tag = item.attribution.primaryCatalystTag;
    const prev = grouped.get(tag) ?? { count: 0, totalAbsReturn: 0 };
    prev.count += 1;
    prev.totalAbsReturn += Math.abs(item.anomaly.returnPct);
    grouped.set(tag, prev);
  }

  const total = significant.length;
  const breakdown: VolatilityDnaBucket[] = [...grouped.entries()]
    .map(([category, stats]) => ({
      category,
      eventCount: stats.count,
      sharePct: total > 0 ? Number(((stats.count / total) * 100).toFixed(1)) : 0,
      avgAbsReturnPct: Number((stats.totalAbsReturn / stats.count).toFixed(2)),
    }))
    .sort((a, b) => b.sharePct - a.sharePct);

  return {
    assetId: params.assetId,
    symbol: params.symbol,
    lookbackDays,
    totalSignificantMoves: total,
    thresholdPct,
    breakdown,
    generatedAt: new Date().toISOString(),
  };
}
