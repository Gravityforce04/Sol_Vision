import type { AnomalyEvent } from "@cvae/shared";
import type { ScoredCandidateEvent } from "./window-query.js";

/**
 * Builds the grounded system + user prompt for Layer C structured JSON attribution.
 * Enforces anti-hallucination and beta-adjusted causality rules from Blueprint Section 5.
 */
export function buildAttributionPrompt(
  anomaly: AnomalyEvent,
  candidates: ScoredCandidateEvent[],
): { system: string; user: string } {
  const system = [
    "You are a quantitative crypto & on-chain RWA market analyst.",
    "Your job is to pair a statistically significant volatility event with its verified root cause using ONLY the provided candidate events.",
    "STRICT RULES:",
    "1. Never invent or hallucinate catalysts that are not present in the provided candidate list.",
    "2. If divergence.isIdiosyncratic is false and no strong asset-specific event exists, classify as MARKET_BETA.",
    "3. If no candidate event convincingly explains the move, classify as UNATTRIBUTED with llmAlignmentFlag='WEAK'.",
    "4. Set llmAlignmentFlag to 'STRONG', 'PARTIAL', or 'WEAK' based on how directly the chosen catalyst explains the move direction and magnitude (SolVision computes the final confidence score deterministically).",
    "5. Output strictly valid JSON matching the LlmAttributionOutput schema with a concise 1-sentence explanation.",
  ].join("\n");

  const payload = {
    anomaly: {
      assetId: anomaly.assetId,
      symbol: anomaly.symbol,
      window: anomaly.window,
      detectedAt: anomaly.detectedAt,
      direction: anomaly.direction,
      returnPct: anomaly.returnPct,
      zScore: anomaly.zScore,
      volumeRatioVs7dMa: anomaly.volumeRatioVs7dMa,
      divergence: anomaly.divergence,
    },
    candidateEvents: candidates.slice(0, 8).map((c) => ({
      id: c.event.id,
      category: c.event.category,
      sourceName: c.event.sourceName,
      title: c.event.title,
      summary: c.event.summary,
      occurredAt: c.event.occurredAt,
      deltaMinutes: c.deltaMinutes,
      relevanceScore: c.relevanceScore,
    })),
  };

  return {
    system,
    user: JSON.stringify(payload, null, 2),
  };
}
