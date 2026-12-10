import type {
  CatalystSourceType,
  ConfidenceBreakdown,
  RawCatalystEvent,
} from "@cvae/shared";

export type SourceTier = 1 | 2 | 3;

export interface ConfidenceInput {
  /** 1 = Helius RPC / GitHub / Official, 2 = CoinGecko News / DeFiLlama, 3 = General RSS */
  sourceTier: SourceTier;
  /** Number of independent platforms reporting the same catalyst */
  corroboratingSourceCount: number;
  eventDetectedAt: Date;
  catalystPublishedAt: Date;
  /** |Z_t| */
  zScore: number;
  /** e.g., 3.4x 7d average */
  volumeMultiple: number;
  /** % move after subtracting benchmark beta */
  betaAdjustedDivergence: number;
  entityMatchType: "EXACT_ASSET" | "ECOSYSTEM_THEME" | "MACRO_WIDE";
  /** Strict enum returned by Gemini JSON schema */
  llmAlignmentFlag: "STRONG" | "PARTIAL" | "WEAK";
}

export interface ConfidenceResult {
  score: number; // 0 - 100
  meetsWebhookThreshold: boolean; // >= 80
  breakdown: ConfidenceBreakdown;
}

/**
 * Maps SolVision's Layer B source types to calibrated authority tiers:
 * - Tier 1 (35 pts): On-chain RPC (Helius), official protocol releases (GitHub), verified on-chain pools/treasuries
 * - Tier 2 (25 pts): CoinGecko News, DeFiLlama Unlocks/TVL, CryptoPanic
 * - Tier 3 (14 pts): General macro/crypto RSS feeds
 */
export function classifySourceTier(sourceType: CatalystSourceType): SourceTier {
  switch (sourceType) {
    case "helius_epoch_unstake":
    case "helius_whale_flow":
    case "github_release":
    case "coingecko_dex_pool":
    case "coingecko_treasury":
    case "curated_registry":
      return 1;
    case "coingecko_news":
    case "defillama_unlocks":
    case "cryptopanic":
      return 2;
    case "rss":
    default:
      return 3;
  }
}

/**
 * Counts how many independent platforms/sources corroborate the same catalyst window.
 */
export function countCorroboratingSources(events: RawCatalystEvent[]): number {
  const platforms = new Set<string>();
  for (const ev of events) {
    const normalizedName = ev.sourceName.trim().toLowerCase().split("(")[0]!.trim();
    platforms.add(`${ev.sourceType}:${normalizedName}`);
  }
  return Math.max(1, platforms.size);
}

/**
 * Deterministic 0–100 confidence scoring engine replacing LLM self-reported guesswork.
 * Combines 5 positive pillars (Source Authority, Temporal Proximity, Quantitative Signal Strength,
 * Entity Precision, Cross-Platform Corroboration) minus Anti-Hallucination Penalties.
 */
export function calculateDeterministicConfidence(
  input: ConfidenceInput,
): ConfidenceResult {
  // 1. Source Authority (0 - 35 pts)
  const tierScores: Record<SourceTier, number> = { 1: 35, 2: 25, 3: 14 };
  const sourceAuthority = tierScores[input.sourceTier];

  // 2. Temporal Proximity (0 - 25 pts)
  // Best score when catalyst lands 0-30 min before/after candle onset; decays up to 6 hours.
  const deltaMinutes = Math.abs(
    (input.eventDetectedAt.getTime() - input.catalystPublishedAt.getTime()) /
      60_000,
  );

  let temporalProximity = 0;
  if (deltaMinutes <= 30) temporalProximity = 25;
  else if (deltaMinutes <= 90) temporalProximity = 19;
  else if (deltaMinutes <= 180) temporalProximity = 12;
  else if (deltaMinutes <= 360) temporalProximity = 5;

  // 3. Quantitative Signal Strength (0 - 25 pts)
  const zPts = Math.min(10, Math.max(0, (Math.abs(input.zScore) - 1.5) * 4));
  const volPts = Math.min(7, Math.max(0, (input.volumeMultiple - 1.5) * 2.5));
  const divPts = Math.min(
    8,
    Math.max(0, Math.abs(input.betaAdjustedDivergence) * 1.5),
  );
  const signalStrength = Math.round(zPts + volPts + divPts);

  // 4. Entity & Semantic Match Precision (0 - 15 pts)
  const entityMap = { EXACT_ASSET: 15, ECOSYSTEM_THEME: 9, MACRO_WIDE: 5 };
  const entityPrecision = entityMap[input.entityMatchType];

  // 5. Cross-Platform Corroboration Bonus (0 - 10 pts)
  const corroborationBonus =
    input.corroboratingSourceCount >= 3
      ? 10
      : input.corroboratingSourceCount === 2
        ? 6
        : 0;

  // 6. Anti-Hallucination Penalty
  let penalty = 0;
  if (input.llmAlignmentFlag === "WEAK") penalty += 25;
  else if (input.llmAlignmentFlag === "PARTIAL") penalty += 10;

  // Guard against weak RSS blaming a huge move with no corroboration
  if (
    input.sourceTier === 3 &&
    input.corroboratingSourceCount < 2 &&
    deltaMinutes > 90
  ) {
    penalty += 15;
  }

  const rawScore =
    sourceAuthority +
    temporalProximity +
    signalStrength +
    entityPrecision +
    corroborationBonus -
    penalty;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    score,
    meetsWebhookThreshold: score >= 80,
    breakdown: {
      sourceAuthority,
      temporalProximity,
      signalStrength,
      entityPrecision,
      corroborationBonus,
      penalty,
    },
  };
}
