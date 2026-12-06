import { VOLATILITY_THRESHOLDS, type RawCatalystEvent } from "@cvae/shared";

export interface ScoredCandidateEvent {
  event: RawCatalystEvent;
  /** Absolute time delta in minutes from the anomaly timestamp T */
  deltaMinutes: number;
  /** Relevance score combining time proximity, asset specificity, and source authority */
  relevanceScore: number;
}

/**
 * Retrieves and ranks Layer B candidate events inside [T - 2 hours, T + 30 minutes].
 */
export function filterAndRankCatalystWindow(params: {
  anomalyTimestampMs: number;
  assetId: string;
  chain: string;
  candidates: RawCatalystEvent[];
}): ScoredCandidateEvent[] {
  const startMs =
    params.anomalyTimestampMs - VOLATILITY_THRESHOLDS.WINDOW_LOOKBACK_MS;
  const endMs =
    params.anomalyTimestampMs + VOLATILITY_THRESHOLDS.WINDOW_LOOKAHEAD_MS;

  const scored: ScoredCandidateEvent[] = [];

  for (const event of params.candidates) {
    const eventMs = Date.parse(event.occurredAt);
    if (Number.isNaN(eventMs) || eventMs < startMs || eventMs > endMs) {
      continue;
    }

    const directAssetMatch = event.assetIds.includes(params.assetId);
    const chainMatch =
      event.chain === params.chain || event.chain === "global" || event.assetIds.length === 0;

    if (!directAssetMatch && !chainMatch) {
      continue;
    }

    const deltaMinutes = Math.abs(params.anomalyTimestampMs - eventMs) / 60_000;
    const proximityScore = Math.max(0, 1 - deltaMinutes / 150);
    const specificityBoost = directAssetMatch ? 0.35 : 0.1;
    const relevanceScore = Number(
      (proximityScore * 0.45 + event.authorityScore * 0.35 + specificityBoost).toFixed(3),
    );

    scored.push({
      event,
      deltaMinutes: Number(deltaMinutes.toFixed(1)),
      relevanceScore,
    });
  }

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
