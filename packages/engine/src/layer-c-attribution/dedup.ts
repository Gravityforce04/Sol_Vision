import type { AttributedAnomaly } from "@cvae/shared";

/**
 * Collapses repeated anomaly attributions (especially repeated MARKET_BETA or
 * hourly re-triggers for the same story/asset/direction within a window).
 * Keeps the highest-signal event (highest confidence, then highest |zScore|).
 */
export function deduplicateAttributedAnomalies(
  items: AttributedAnomaly[],
  options?: { defaultWindowHours?: number; marketBetaWindowHours?: number },
): AttributedAnomaly[] {
  const defaultWindowMs = (options?.defaultWindowHours ?? 6) * 3600_000;
  const betaWindowMs = (options?.marketBetaWindowHours ?? 18) * 3600_000;

  // Sort strongest signal first so we retain the best representative per cluster
  const ranked = [...items].sort((a, b) => {
    const scoreA =
      a.attribution.confidenceScore + Math.abs(a.anomaly.zScore) * 5;
    const scoreB =
      b.attribution.confidenceScore + Math.abs(b.anomaly.zScore) * 5;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.anomaly.timestampMs - a.anomaly.timestampMs;
  });

  const kept: AttributedAnomaly[] = [];

  for (const item of ranked) {
    const isBeta = item.attribution.primaryCatalystTag === "MARKET_BETA";
    const windowMs = isBeta ? betaWindowMs : defaultWindowMs;
    const normExplanation = item.attribution.explanation
      .toLowerCase()
      .replace(/[0-9.%+-]+/g, "#")
      .trim();

    const duplicate = kept.some((existing) => {
      if (existing.anomaly.assetId !== item.anomaly.assetId) return false;
      if (
        Math.abs(existing.anomaly.timestampMs - item.anomaly.timestampMs) >
        windowMs
      ) {
        return false;
      }

      const sameTagAndDir =
        existing.attribution.primaryCatalystTag ===
          item.attribution.primaryCatalystTag &&
        existing.anomaly.direction === item.anomaly.direction;

      if (sameTagAndDir) return true;

      const existingNorm = existing.attribution.explanation
        .toLowerCase()
        .replace(/[0-9.%+-]+/g, "#")
        .trim();
      return normExplanation === existingNorm;
    });

    if (!duplicate) {
      kept.push(item);
    }
  }

  return kept.sort((a, b) => b.anomaly.timestampMs - a.anomaly.timestampMs);
}
