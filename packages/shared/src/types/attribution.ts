import type { CatalystTag } from "./catalyst.js";
import type { AnomalyEvent } from "./volatility.js";

export interface AttributionSourceLink {
  title: string;
  sourceName: string;
  url?: string;
  occurredAt: string;
}

export interface ConfidenceBreakdown {
  sourceAuthority: number;
  temporalProximity: number;
  signalStrength: number;
  entityPrecision: number;
  corroborationBonus: number;
  penalty: number;
}

export interface AttributionResult {
  eventId: string;
  assetId: string;
  symbol: string;
  primaryCatalystTag: CatalystTag;
  secondaryTags: CatalystTag[];
  /** Deterministic confidence score from 0 to 100 based on source tier, timing, signal strength, precision & corroboration */
  confidenceScore: number;
  /** Optional transparent breakdown of how the deterministic confidence score was calculated */
  confidenceBreakdown?: ConfidenceBreakdown;
  /** Grounded 1-sentence explanation strictly backed by retrieved Layer B events */
  explanation: string;
  isMarketBeta: boolean;
  sources: AttributionSourceLink[];
  modelUsed: string;
  attributedAt: string;
}

export interface AttributedAnomaly {
  anomaly: AnomalyEvent;
  attribution: AttributionResult;
}

export interface DecouplingAssetLeg {
  assetId: string;
  symbol: string;
  category: "solana_token" | "major_crypto" | "tokenized_rwa";
  returnPct: number;
  zScore: number;
  role: "winner" | "loser";
}

export interface CrossAssetDecouplingEvent {
  id: string;
  catalystTag: CatalystTag;
  narrativeTitle: string;
  summary: string;
  detectedAt: string;
  winners: DecouplingAssetLeg[];
  losers: DecouplingAssetLeg[];
  sources: AttributionSourceLink[];
}

export interface SolanaWalletHoldingRisk {
  mint: string;
  assetId?: string;
  symbol: string;
  balanceUi: number;
  valueUsd?: number;
  latestAnomaly?: AttributedAnomaly;
  upcomingRisksCount: number;
}

export interface SolanaPortfolioScanResult {
  walletAddress: string;
  scannedAt: string;
  holdings: SolanaWalletHoldingRisk[];
  activeCatalystAlerts: number;
}

export interface AffectedTokenImpact {
  assetId: string;
  symbol: string;
  name: string;
  category: "solana_token" | "major_crypto" | "tokenized_rwa";
  priceUsd: number | null;
  marketCapUsd?: number;
  change1hPct?: number;
  change24hPct?: number;
  change7dPct?: number;
  expectedDirection: "bullish" | "bearish" | "volatile";
}

export interface NewsWithTokenImpact {
  id: string;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  imageUrl?: string;
  sourceType: string;
  catalystCategory: CatalystTag;
  occurredAt: string;
  themeId: string;
  themeLabel: string;
  themeColorHex: string;
  impactBrief: string;
  affectedTokens: AffectedTokenImpact[];
}

export interface GlobalMarketRegime {
  totalMarketCapUsd?: number;
  marketCapChange24hPct?: number;
  totalVolume24hUsd?: number;
  btcDominancePct?: number;
  defiTvlUsd?: number;
  defiTvlChange7dPct?: number;
  updatedAt: string;
}
