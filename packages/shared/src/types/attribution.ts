import type { CatalystTag } from "./catalyst.js";
import type { AnomalyEvent } from "./volatility.js";

export interface AttributionSourceLink {
  title: string;
  sourceName: string;
  url?: string;
  occurredAt: string;
}

export interface AttributionResult {
  eventId: string;
  assetId: string;
  symbol: string;
  primaryCatalystTag: CatalystTag;
  secondaryTags: CatalystTag[];
  /** Confidence score from 0 to 100 based on time proximity, source authority, and volume confirmation */
  confidenceScore: number;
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
