import type {
  AttributedAnomaly,
  AttributionSourceLink,
  CatalystTag,
  CrossAssetDecouplingEvent,
  DecouplingAssetLeg,
  WatchlistAsset,
} from "@cvae/shared";

const CLUSTER_WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour narrative rotation window

/**
 * Standout Upgrade #2: Cross-Asset Decoupling Radar.
 * Identifies time-clustered narrative rotations where a catalyst produces simultaneous
 * winners and losers across Major Crypto, Solana Tokens, and Tokenized RWAs.
 */
export function detectCrossAssetDecouplings(params: {
  attributedAnomalies: AttributedAnomaly[];
  watchlist: WatchlistAsset[];
}): CrossAssetDecouplingEvent[] {
  const categoryByAsset = new Map(
    params.watchlist.map((a) => [a.id, a.category]),
  );

  // Sort newest first
  const sorted = [...params.attributedAnomalies].sort(
    (a, b) => b.anomaly.timestampMs - a.anomaly.timestampMs,
  );

  const clusters: AttributedAnomaly[][] = [];
  for (const item of sorted) {
    const existing = clusters.find(
      (c) =>
        Math.abs(c[0]!.anomaly.timestampMs - item.anomaly.timestampMs) <=
        CLUSTER_WINDOW_MS,
    );
    if (existing) {
      // Keep only the strongest move per asset inside a cluster
      if (!existing.some((e) => e.anomaly.assetId === item.anomaly.assetId)) {
        existing.push(item);
      }
    } else {
      clusters.push([item]);
    }
  }

  const events: CrossAssetDecouplingEvent[] = [];

  for (const cluster of clusters) {
    const winners: DecouplingAssetLeg[] = [];
    const losers: DecouplingAssetLeg[] = [];

    for (const item of cluster) {
      const category = categoryByAsset.get(item.anomaly.assetId) ?? "solana_token";
      const leg: DecouplingAssetLeg = {
        assetId: item.anomaly.assetId,
        symbol: item.anomaly.symbol,
        category,
        returnPct: item.anomaly.returnPct,
        zScore: item.anomaly.zScore,
        role: item.anomaly.direction === "up" ? "winner" : "loser",
      };
      if (leg.role === "winner") winners.push(leg);
      else losers.push(leg);
    }

    if (winners.length === 0 || losers.length === 0) continue;

    winners.sort((a, b) => b.returnPct - a.returnPct);
    losers.sort((a, b) => a.returnPct - b.returnPct);

    // Pick highest-confidence non-beta catalyst tag in the cluster
    const primaryItem = [...cluster].sort((a, b) => {
      const aScore =
        a.attribution.confidenceScore +
        (a.attribution.isMarketBeta ? -30 : 0);
      const bScore =
        b.attribution.confidenceScore +
        (b.attribution.isMarketBeta ? -30 : 0);
      return bScore - aScore;
    })[0]!;

    const catalystTag: CatalystTag = primaryItem.attribution.primaryCatalystTag;
    const winnerSyms = winners
      .slice(0, 3)
      .map((w) => `${w.symbol} (+${w.returnPct.toFixed(1)}%)`)
      .join(", ");
    const loserSyms = losers
      .slice(0, 3)
      .map((l) => `${l.symbol} (${l.returnPct.toFixed(1)}%)`)
      .join(", ");

    const sourceMap = new Map<string, AttributionSourceLink>();
    for (const item of cluster) {
      for (const s of item.attribution.sources) {
        sourceMap.set(`${s.sourceName}:${s.title}`, s);
      }
    }

    events.push({
      id: `decoupling-${primaryItem.anomaly.timestampMs}`,
      catalystTag,
      narrativeTitle: `Rotation: ${winners
        .slice(0, 2)
        .map((w) => w.symbol)
        .join("/")} Gain vs ${losers
        .slice(0, 2)
        .map((l) => l.symbol)
        .join("/")} Drop`,
      summary: `Cross-asset divergence detected: ${winnerSyms} decoupled upward while ${loserSyms} sold off. Primary driver: ${primaryItem.attribution.explanation}`,
      detectedAt: primaryItem.anomaly.detectedAt,
      winners: winners.slice(0, 5),
      losers: losers.slice(0, 5),
      sources: [...sourceMap.values()].slice(0, 4),
    });
  }

  return events;
}
