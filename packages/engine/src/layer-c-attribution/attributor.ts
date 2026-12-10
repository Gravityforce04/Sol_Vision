import {
  LlmAttributionOutputSchema,
  type AnomalyEvent,
  type AssetCategory,
  type AttributionResult,
  type RawCatalystEvent,
} from "@cvae/shared";
import {
  evaluateRwaDepeg,
  type RwaSubtype,
} from "../layer-a-volatility/rwa-market-hours.js";
import {
  calculateDeterministicConfidence,
  classifySourceTier,
  countCorroboratingSources,
} from "./confidence.js";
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
  /** Optional asset metadata for RWA off-hours / weekend de-peg detection */
  assetCategory?: AssetCategory;
  rwaSubtype?: RwaSubtype;
  rwaReferenceClosePrice?: number | null;
  now?: Date;
}

function classifyEntityMatchType(
  event: RawCatalystEvent,
  assetId: string,
  chain: string,
): "EXACT_ASSET" | "ECOSYSTEM_THEME" | "MACRO_WIDE" {
  if (event.assetIds.includes(assetId)) return "EXACT_ASSET";
  if (event.chain && event.chain !== "global" && event.chain === chain) {
    return "ECOSYSTEM_THEME";
  }
  return "MACRO_WIDE";
}

/**
 * Layer C: The Attribution Engine (Pairing "What" + "Why").
 * 1. Checks RWA TradFi market-hours / weekend de-peg condition deterministically (Task 3).
 * 2. Pulls and pre-filters candidate Layer B events inside the adaptive event window.
 * 3. Applies beta-adjusted + cross-source corroboration anti-hallucination guards.
 * 4. Runs grounded LLM classification with strict Zod validation + Deterministic Confidence Scoring (Task 4).
 */
export async function attributeVolatilityAnomaly(
  params: AttributeAnomalyParams,
): Promise<AttributionResult> {
  const {
    anomaly,
    chain,
    catalystEvents,
    llm,
    assetCategory,
    rwaSubtype,
    rwaReferenceClosePrice = null,
    now,
  } = params;
  const nowDate = now ?? new Date(anomaly.timestampMs);
  const nowIso = new Date().toISOString();

  const ranked = filterAndRankCatalystWindow({
    anomalyTimestampMs: anomaly.timestampMs,
    assetId: anomaly.assetId,
    chain,
    window: anomaly.window,
    candidates: catalystEvents,
  });

  // 1. Task 3: Deterministic RWA Weekend / Off-Hours De-Peg Check (0 LLM tokens)
  if (assetCategory === "tokenized_rwa") {
    const hasTier1Or2BreakingNews = ranked.some((c) => {
      const tier = classifySourceTier(c.event.sourceType);
      return tier <= 2 && c.deltaMinutes <= 120;
    });

    const depegEval = evaluateRwaDepeg({
      symbol: anomaly.symbol,
      subtype: rwaSubtype ?? "US_EQUITY",
      onchainPrice: anomaly.priceUsd,
      referenceClosePrice: rwaReferenceClosePrice,
      onchainMovePct: anomaly.returnPct,
      hasBreakingNews: hasTier1Or2BreakingNews,
      now: nowDate,
    });

    if (depegEval.isDepegAnomaly && depegEval.reason) {
      const score = depegEval.depegPct !== null ? 88 : 80;
      return {
        eventId: anomaly.id,
        assetId: anomaly.assetId,
        symbol: anomaly.symbol,
        primaryCatalystTag: "RWA_WEEKEND_DEPEG",
        secondaryTags: [],
        confidenceScore: score,
        confidenceBreakdown: {
          sourceAuthority: 35,
          temporalProximity: 25,
          signalStrength: Math.min(25, Math.round(Math.abs(anomaly.zScore) * 6)),
          entityPrecision: 15,
          corroborationBonus: depegEval.depegPct !== null ? 6 : 0,
          penalty: 0,
        },
        explanation: depegEval.reason,
        isMarketBeta: false,
        sources: [],
        modelUsed: "rwa-session-deterministic",
        attributedAt: nowIso,
      };
    }
  }

  // 2. Anti-hallucination Rule: Pure market beta when no credible catalyst exists
  const hasTier1Or2 = ranked.some(
    (c) => classifySourceTier(c.event.sourceType) <= 2,
  );
  const totalCorroboration = countCorroboratingSources(
    ranked.map((r) => r.event),
  );
  const onlyWeakSingleRss =
    ranked.length > 0 && !hasTier1Or2 && totalCorroboration < 2;

  if (!anomaly.divergence.isIdiosyncratic && (ranked.length === 0 || onlyWeakSingleRss)) {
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

  // 3. If no candidate events exist in window, explicitly return UNATTRIBUTED instead of guessing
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

  // 4. Attempt structured LLM attribution when configured, then override confidence deterministically (Task 4)
  if (llm) {
    try {
      const { system, user } = buildAttributionPrompt(anomaly, ranked);
      const rawJson = await llm.generateJson(system, user);
      const parsed = LlmAttributionOutputSchema.parse(rawJson);

      const matchedCandidates = ranked.filter((c) =>
        parsed.supportingEventIds.includes(c.event.id),
      );
      const lead = matchedCandidates[0] ?? ranked[0]!;
      const matchedEvents =
        matchedCandidates.length > 0
          ? matchedCandidates.map((c) => c.event)
          : [lead.event];

      const isFallbackTag =
        parsed.primaryCatalystTag === "UNATTRIBUTED" ||
        parsed.primaryCatalystTag === "MARKET_BETA";

      const detConf = calculateDeterministicConfidence({
        sourceTier: classifySourceTier(lead.event.sourceType),
        corroboratingSourceCount: countCorroboratingSources(matchedEvents),
        eventDetectedAt: new Date(anomaly.timestampMs),
        catalystPublishedAt: new Date(lead.event.occurredAt),
        zScore: anomaly.zScore,
        volumeMultiple: anomaly.volumeRatioVs7dMa,
        betaAdjustedDivergence: anomaly.divergence.residualReturnPct,
        entityMatchType: classifyEntityMatchType(
          lead.event,
          anomaly.assetId,
          chain,
        ),
        llmAlignmentFlag: parsed.llmAlignmentFlag,
      });

      const calibratedScore =
        parsed.primaryCatalystTag === "UNATTRIBUTED"
          ? Math.min(45, detConf.score)
          : isFallbackTag
            ? Math.max(70, detConf.score)
            : detConf.score;

      return {
        eventId: anomaly.id,
        assetId: anomaly.assetId,
        symbol: anomaly.symbol,
        primaryCatalystTag: parsed.primaryCatalystTag,
        secondaryTags: parsed.secondaryTags,
        confidenceScore: calibratedScore,
        confidenceBreakdown: detConf.breakdown,
        explanation: parsed.explanation,
        isMarketBeta: parsed.primaryCatalystTag === "MARKET_BETA",
        sources: matchedCandidates.map((c) => ({
          title: c.event.title,
          sourceName: c.event.sourceName,
          url: c.event.sourceUrl,
          occurredAt: c.event.occurredAt,
        })),
        modelUsed: llm.modelName,
        attributedAt: nowIso,
      };
    } catch {
      // Fall through to deterministic ranking fallback so the pipeline never crashes
    }
  }

  return buildDeterministicAttribution(anomaly, chain, ranked, nowIso);
}

function buildDeterministicAttribution(
  anomaly: AnomalyEvent,
  chain: string,
  ranked: ScoredCandidateEvent[],
  nowIso: string,
): AttributionResult {
  const top = ranked[0]!;
  const sameCategoryEvents = ranked
    .filter((c) => c.event.category === top.event.category)
    .map((c) => c.event);

  const detConf = calculateDeterministicConfidence({
    sourceTier: classifySourceTier(top.event.sourceType),
    corroboratingSourceCount: countCorroboratingSources(sameCategoryEvents),
    eventDetectedAt: new Date(anomaly.timestampMs),
    catalystPublishedAt: new Date(top.event.occurredAt),
    zScore: anomaly.zScore,
    volumeMultiple: anomaly.volumeRatioVs7dMa,
    betaAdjustedDivergence: anomaly.divergence.residualReturnPct,
    entityMatchType: classifyEntityMatchType(top.event, anomaly.assetId, chain),
    llmAlignmentFlag: "PARTIAL",
  });

  return {
    eventId: anomaly.id,
    assetId: anomaly.assetId,
    symbol: anomaly.symbol,
    primaryCatalystTag: top.event.category,
    secondaryTags: [],
    confidenceScore: detConf.score,
    confidenceBreakdown: detConf.breakdown,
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
