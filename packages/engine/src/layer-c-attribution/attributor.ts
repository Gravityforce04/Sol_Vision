import {
  LlmAttributionOutputSchema,
  type AnomalyEvent,
  type AttributionResult,
  type RawCatalystEvent,
} from "@cvae/shared";
import { buildAttributionPrompt } from "./prompt.js";
import {
  filterAndRankCatalystWindow,
  type ScoredCandidateEvent,
} from "./window-query.js";

export interface LlmAdapter {
  readonly modelName: string;
  generateJson(systemPrompt: string, userPrompt: string): Promise<unknown>;
}

export interface AttributeAnomalyParams {
  anomaly: AnomalyEvent;
  chain: string;
  catalystEvents: RawCatalystEvent[];
  llm?: LlmAdapter;
}

/**
 * Layer C: The Attribution Engine (Pairing "What" + "Why").
 * 1. Applies beta-adjusted filtering when the move is purely broad-market beta.
 * 2. Pulls candidate Layer B events in [T - 2h, T + 30m].
 * 3. Runs grounded LLM classification with strict Zod schema validation (or deterministic fallback).
 */
export async function attributeVolatilityAnomaly(
  params: AttributeAnomalyParams,
): Promise<AttributionResult> {
  const { anomaly, chain, catalystEvents, llm } = params;
  const nowIso = new Date().toISOString();

  const ranked = filterAndRankCatalystWindow({
    anomalyTimestampMs: anomaly.timestampMs,
    assetId: anomaly.assetId,
    chain,
    window: anomaly.window,
    candidates: catalystEvents,
  });

  // Anti-hallucination Rule: If move is pure market beta with no strong idiosyncratic catalyst
  if (!anomaly.divergence.isIdiosyncratic && ranked.length === 0) {
    return {
      eventId: anomaly.id,
      assetId: anomaly.assetId,
      symbol: anomaly.symbol,
      primaryCatalystTag: "MARKET_BETA",
      secondaryTags: [],
      confidenceScore: 82,
      explanation: `${anomaly.symbol} moved ${anomaly.returnPct > 0 ? "+" : ""}${anomaly.returnPct}% in line with ${anomaly.divergence.benchmarkId.toUpperCase()} (${anomaly.divergence.benchmarkReturnPct}%), indicating broad market beta rather than an asset-specific shock.`,
      isMarketBeta: true,
      sources: [],
      modelUsed: "beta-filter-deterministic",
      attributedAt: nowIso,
    };
  }

  // If no candidate events exist in window, explicitly return UNATTRIBUTED instead of guessing
  if (ranked.length === 0) {
    return {
      eventId: anomaly.id,
      assetId: anomaly.assetId,
      symbol: anomaly.symbol,
      primaryCatalystTag: "UNATTRIBUTED",
      secondaryTags: [],
      confidenceScore: 35,
      explanation: `${anomaly.symbol} recorded a ${anomaly.zScore}σ volatility spike with no verified news, unlock, whale, or upgrade catalyst detected in the [T-2h, T+30m] window; likely technical or orderflow-driven.`,
      isMarketBeta: false,
      sources: [],
      modelUsed: "window-empty-deterministic",
      attributedAt: nowIso,
    };
  }

  // Attempt structured LLM attribution when configured
  if (llm) {
    try {
      const { system, user } = buildAttributionPrompt(anomaly, ranked);
      const rawJson = await llm.generateJson(system, user);
      const parsed = LlmAttributionOutputSchema.parse(rawJson);

      const matchedSources = ranked
        .filter((c) => parsed.supportingEventIds.includes(c.event.id))
        .map((c) => ({
          title: c.event.title,
          sourceName: c.event.sourceName,
          url: c.event.sourceUrl,
          occurredAt: c.event.occurredAt,
        }));

      return {
        eventId: anomaly.id,
        assetId: anomaly.assetId,
        symbol: anomaly.symbol,
        primaryCatalystTag: parsed.primaryCatalystTag,
        secondaryTags: parsed.secondaryTags,
        confidenceScore: parsed.confidenceScore,
        explanation: parsed.explanation,
        isMarketBeta: parsed.primaryCatalystTag === "MARKET_BETA",
        sources: matchedSources,
        modelUsed: llm.modelName,
        attributedAt: nowIso,
      };
    } catch {
      // Fall through to deterministic ranking fallback so the pipeline never crashes
    }
  }

  return buildDeterministicAttribution(anomaly, ranked, nowIso);
}

function buildDeterministicAttribution(
  anomaly: AnomalyEvent,
  ranked: ScoredCandidateEvent[],
  nowIso: string,
): AttributionResult {
  const top = ranked[0]!;
  const volumeBoost = anomaly.volumeRatioVs7dMa >= 3 ? 10 : 0;
  const confidenceScore = Math.min(
    95,
    Math.max(40, Math.round(top.relevanceScore * 75) + volumeBoost),
  );

  return {
    eventId: anomaly.id,
    assetId: anomaly.assetId,
    symbol: anomaly.symbol,
    primaryCatalystTag: top.event.category,
    secondaryTags: [],
    confidenceScore,
    explanation: `${anomaly.symbol} moved ${anomaly.returnPct > 0 ? "+" : ""}${anomaly.returnPct}% (${anomaly.zScore}σ) within ${top.deltaMinutes}m of "${top.event.title}" (${top.event.sourceName}).`,
    isMarketBeta: false,
    sources: ranked.slice(0, 3).map((c) => ({
      title: c.event.title,
      sourceName: c.event.sourceName,
      url: c.event.sourceUrl,
      occurredAt: c.event.occurredAt,
    })),
    modelUsed: "heuristic-ranker-fallback",
    attributedAt: nowIso,
  };
}
