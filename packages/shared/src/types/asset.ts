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
