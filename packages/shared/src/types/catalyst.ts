export const CATALYST_TAGS = [
  "NEWS_SHOCK",
  "UNSTAKE_PRESSURE",
  "WHALE_EXIT",
  "CHAIN_UPGRADE",
  "MACRO_MILESTONE",
  "RWA_WEEKEND_DEPEG",
  "MARKET_BETA",
  "UNATTRIBUTED",
] as const;

export type CatalystTag = (typeof CATALYST_TAGS)[number];

export type CatalystSourceType =
  | "coingecko_news"
  | "coingecko_treasury"
  | "coingecko_dex_pool"
  | "cryptopanic"
  | "rss"
  | "helius_epoch_unstake"
  | "helius_whale_flow"
  | "defillama_unlocks"
  | "github_release"
  | "curated_registry";

export interface RawCatalystEvent {
  id: string;
  category: Exclude<CatalystTag, "MARKET_BETA" | "UNATTRIBUTED" | "RWA_WEEKEND_DEPEG">;
  sourceType: CatalystSourceType;
  sourceName: string;
  sourceUrl?: string;
  imageUrl?: string;
  title: string;
  summary: string;
  /** ISO-8601 timestamp when the catalyst occurred or was published */
  occurredAt: string;
  /** Affected asset IDs (empty array = chain-wide or global macro event) */
  assetIds: string[];
  chain?: string;
  /** Source authority weight in [0, 1] used for confidence scoring */
  authorityScore: number;
  metadata?: Record<string, unknown>;
}

export interface UpcomingRiskEvent {
  id: string;
  title: string;
  summary: string;
  category: Exclude<CatalystTag, "MARKET_BETA" | "UNATTRIBUTED" | "RWA_WEEKEND_DEPEG">;
  chain: string;
  assetIds: string[];
  scheduledAt: string;
  hoursUntil: number;
  severity: "low" | "medium" | "high";
  sourceName: string;
  sourceUrl?: string;
  estimatedImpactUsd?: number;
}
