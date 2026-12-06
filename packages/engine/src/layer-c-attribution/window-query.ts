import {
  VOLATILITY_THRESHOLDS,
  type RawCatalystEvent,
  type VolatilityWindow,
} from "@cvae/shared";

export interface ScoredCandidateEvent {
  event: RawCatalystEvent;
  /** Absolute time delta in minutes from the anomaly timestamp T */
  deltaMinutes: number;
  /** Relevance score combining time proximity, asset specificity, and source authority */
  relevanceScore: number;
}

function getWindowBoundsMs(window?: VolatilityWindow): {
  lookbackMs: number;
  lookaheadMs: number;
} {
  if (window === "24h") {
    // Multi-day macro/narrative shocks (e.g. Wednesday quantum terror driving Thu-Sun selloff)
    return {
      lookbackMs: 72 * 60 * 60 * 1000,
      lookaheadMs: 12 * 60 * 60 * 1000,
    };
  }
  if (window === "4h") {
    return {
      lookbackMs: 12 * 60 * 60 * 1000,
      lookaheadMs: 2 * 60 * 60 * 1000,
    };
  }
  return {
    lookbackMs: VOLATILITY_THRESHOLDS.WINDOW_LOOKBACK_MS,
    lookaheadMs: VOLATILITY_THRESHOLDS.WINDOW_LOOKAHEAD_MS,
  };
}

/**
 * Retrieves and ranks Layer B candidate events inside an adaptive time window:
 * - 15m/1h intraday: [T - 2h, T + 30m]
 * - 4h swing:        [T - 12h, T + 2h]
 * - 24h multi-day:   [T - 72h, T + 12h]
 */
export function filterAndRankCatalystWindow(params: {
  anomalyTimestampMs: number;
  assetId: string;
  chain: string;
  window?: VolatilityWindow;
  candidates: RawCatalystEvent[];
}): ScoredCandidateEvent[] {
  const { lookbackMs, lookaheadMs } = getWindowBoundsMs(params.window);
  const startMs = params.anomalyTimestampMs - lookbackMs;
  const endMs = params.anomalyTimestampMs + lookaheadMs;
  const maxSpanMinutes = (lookbackMs + lookaheadMs) / 60_000;

  const scored: ScoredCandidateEvent[] = [];

  for (const event of params.candidates) {
    const eventMs = Date.parse(event.occurredAt);
    if (Number.isNaN(eventMs) || eventMs < startMs || eventMs > endMs) {
      continue;
    }

    const directAssetMatch = event.assetIds.includes(params.assetId);
    const chainMatch =
      event.chain === params.chain ||
      event.chain === "global" ||
      event.assetIds.length === 0;

    if (!directAssetMatch && !chainMatch) {
      continue;
    }

    const deltaMinutes = Math.abs(params.anomalyTimestampMs - eventMs) / 60_000;
    const proximityScore = Math.max(0, 1 - deltaMinutes / maxSpanMinutes);
    const specificityBoost = directAssetMatch ? 0.35 : 0.1;
    const relevanceScore = Number(
      (
        proximityScore * 0.45 +
        event.authorityScore * 0.35 +
        specificityBoost
      ).toFixed(3),
    );

    scored.push({
      event,
      deltaMinutes: Number(deltaMinutes.toFixed(1)),
      relevanceScore,
    });
  }

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
