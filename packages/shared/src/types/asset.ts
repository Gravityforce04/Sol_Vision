export type AssetCategory = "solana_token" | "major_crypto" | "tokenized_rwa";

export interface WatchlistAsset {
  id: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  sector: string;
  chain: string;
  coingeckoId: string;
  solanaMint?: string;
  rwaUnderlying?: string;
  benchmarkId: string;
}

export interface OhlcvCandle {
  /** Unix timestamp in milliseconds */
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** SolVision derived analytics fields attached by public API routes */
  z_score?: number;
  realized_vol?: number;
  beta_residual?: number | null;
  is_anomaly?: boolean;
  attributed_catalyst_id?: string | null;
}

export interface DerivedVolatilityProfile {
  z_score: number | null;
  realized_vol: number | null;
  beta_residual: number | null;
  is_anomaly: boolean;
  regime: "NORMAL" | "ELEVATED" | "HIGH_VOL";
  attributed_catalyst_id: string | null;
}

export interface MarketSnapshot {
  assetId: string;
  symbol: string;
  priceUsd: number;
  change1hPct?: number;
  change24hPct: number;
  change7dPct?: number;
  volume24hUsd: number;
  marketCapUsd?: number;
  updatedAt: string;
}
