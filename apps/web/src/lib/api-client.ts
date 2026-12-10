import type {
  AttributedAnomaly,
  CrossAssetDecouplingEvent,
  DerivedVolatilityProfile,
  GlobalMarketRegime,
  MarketSnapshot,
  NewsWithTokenImpact,
  OhlcvCandle,
  RollingVolatilityStats,
  SolanaPortfolioScanResult,
  UpcomingRiskEvent,
  VolatilityDnaProfile,
  VolatilityWindow,
  WatchlistAsset,
} from "@cvae/shared";

export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? "https://sol-vision.onrender.com"
).replace(/\/+$/, "");

export interface ScreenerAssetRow extends WatchlistAsset {
  market: MarketSnapshot | null;
  latestAttribution: AttributedAnomaly | null;
  volatilityProfile?: DerivedVolatilityProfile;
}

export interface OnchainSolanaAnalysisResponse {
  attribution: string;
  analyticsScope: "derived_volatility_analytics";
  redistributionNotice: string;
  mode: "onchain_lazy_lookup";
  cached: boolean;
  analyzedAt: string;
  regime: "NORMAL" | "ELEVATED" | "HIGH_VOL";
  llmInvoked: boolean;
  asset: WatchlistAsset & {
    topPoolAddress: string | null;
    topPoolName: string | null;
    imageUrl?: string;
    priceUsd: number;
    marketCapUsd?: number;
    fdvUsd?: number;
    volume24hUsd: number;
    change1hPct?: number;
    change24hPct?: number;
  };
  stats: RollingVolatilityStats | null;
  candles: OhlcvCandle[];
  anomalies: AttributedAnomaly[];
  summaryNote: string;
}

export interface ScreenerResponse {
  attribution: string;
  lastSyncedAt: string | null;
  count: number;
  assets: ScreenerAssetRow[];
}

export interface AssetVolatilityResponse {
  asset: WatchlistAsset;
  window: VolatilityWindow;
  attribution: string;
  stats: RollingVolatilityStats | null;
  candles: OhlcvCandle[];
  anomalies: AttributedAnomaly[];
}

export interface DecouplingRadarResponse {
  attribution: string;
  count: number;
  decouplingEvents: CrossAssetDecouplingEvent[];
}

export interface UpcomingRadarResponse {
  attribution: string;
  count: number;
  events: UpcomingRiskEvent[];
}

export interface EventLookupResponse {
  attribution: string;
  item: AttributedAnomaly;
}

export interface NewsCategoryBreakdownItem {
  tag: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  count: number;
  latestTitle: string | null;
}

export interface NewsImpactResponse {
  attribution: string;
  globalRegime: GlobalMarketRegime;
  categoryBreakdown: NewsCategoryBreakdownItem[];
  themes: Array<{ id: string; label: string; colorHex: string }>;
  count: number;
  items: NewsWithTokenImpact[];
}

export async function fetchApi<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: "no-store",
    ...init,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status} on ${path}: ${body.slice(0, 180)}`);
  }
  return (await res.json()) as T;
}

export function formatUsd(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value >= 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(6)}`;
}

export function formatPct(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export type {
  SolanaPortfolioScanResult,
  VolatilityDnaProfile,
};
