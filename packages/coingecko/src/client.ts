import type { MarketSnapshot, OhlcvCandle } from "@cvae/shared";
import {
  COINGECKO_CACHE_TTL_MS,
  MemoryTtlCache,
  type CacheAdapter,
} from "./cache.js";
import { COINGECKO_ENDPOINTS } from "./endpoints.js";

export interface CoinGeckoClientConfig {
  apiKey: string;
  tier?: "pro" | "demo";
  baseUrl?: string;
  cache?: CacheAdapter;
}

interface CoinGeckoMarketRow {
  id: string;
  symbol: string;
  current_price: number;
  price_change_percentage_1h_in_currency?: number | null;
  price_change_percentage_24h?: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  total_volume: number;
  market_cap?: number | null;
  last_updated: string;
}

export interface CoinGeckoGlobalResponse {
  data?: {
    total_market_cap?: Record<string, number>;
    total_volume?: Record<string, number>;
    market_cap_percentage?: Record<string, number>;
    market_cap_change_percentage_24h_usd?: number;
    updated_at?: number;
  };
}

export interface CoinGeckoNewsItem {
  id: string;
  title: string;
  description: string;
  url: string;
  news_site: string;
  thumb_2x?: string;
  created_at: number;
}

interface CoinGeckoMarketChartResponse {
  prices: [number, number][];
  market_caps: [number, number][];
  total_volumes: [number, number][];
}

export class CoinGeckoClient {
  private readonly apiKey: string;
  private readonly tier: "pro" | "demo";
  private readonly baseUrl: string;
  private readonly cache: CacheAdapter;

  constructor(config: CoinGeckoClientConfig) {
    this.apiKey = config.apiKey;
    this.tier = config.tier ?? "pro";
    this.baseUrl =
      config.baseUrl ??
      (this.tier === "pro"
        ? "https://pro-api.coingecko.com/api/v3"
        : "https://api.coingecko.com/api/v3");
    this.cache = config.cache ?? new MemoryTtlCache();
  }

  private buildHeaders(): Record<string, string> {
    const headerName =
      this.tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
    return {
      Accept: "application/json",
      ...(this.apiKey ? { [headerName]: this.apiKey } : {}),
    };
  }

  private async request<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined>,
    ttlMs: number,
  ): Promise<T> {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) search.set(k, String(v));
    }
    const queryString = search.toString();
    const url = `${this.baseUrl}${path}${queryString ? `?${queryString}` : ""}`;
    const cacheKey = `cg:${url}`;

    const cached = await this.cache.get<T>(cacheKey);
    if (cached !== null) {
      return cached;
    }

    const res = await fetch(url, { headers: this.buildHeaders() });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `CoinGecko API error ${res.status} on ${path}: ${body.slice(0, 240)}`,
      );
    }

    const data = (await res.json()) as T;
    await this.cache.set(cacheKey, data, ttlMs);
    return data;
  }

  /**
   * Fetch market snapshots for the curated watchlist (Solana tokens, Major Crypto, Tokenized RWAs).
   */
  async getMarketSnapshots(coinIds: string[]): Promise<MarketSnapshot[]> {
    if (coinIds.length === 0) return [];
    const rows = await this.request<CoinGeckoMarketRow[]>(
      COINGECKO_ENDPOINTS.COINS_MARKETS,
      {
        vs_currency: "usd",
        ids: coinIds.join(","),
        price_change_percentage: "1h,24h,7d",
        per_page: Math.min(250, coinIds.length),
      },
      COINGECKO_CACHE_TTL_MS.MARKETS,
    );

    return rows.map((row) => ({
      assetId: row.id,
      symbol: row.symbol.toUpperCase(),
      priceUsd: row.current_price,
      change1hPct: row.price_change_percentage_1h_in_currency ?? undefined,
      change24hPct: row.price_change_percentage_24h ?? 0,
      change7dPct: row.price_change_percentage_7d_in_currency ?? undefined,
      volume24hUsd: row.total_volume,
      marketCapUsd: row.market_cap ?? undefined,
      updatedAt: row.last_updated,
    }));
  }

  /**
   * Fetch OHLC candles for Layer A rolling volatility and Z-score computation,
   * automatically merging the nearest volume point from `/coins/{id}/market_chart`
   * so volume spike detection (>3x 7-day moving average) is accurate.
   */
  async getOhlcCandles(
    coinId: string,
    days: 1 | 7 | 14 | 30 | 90 = 7,
    includeVolume = true,
  ): Promise<OhlcvCandle[]> {
    const ttl =
      days <= 1
        ? COINGECKO_CACHE_TTL_MS.OHLCV_INTRADAY
        : COINGECKO_CACHE_TTL_MS.OHLCV_HISTORICAL;

    const [rawOhlc, chart] = await Promise.all([
      this.request<[number, number, number, number, number][]>(
        COINGECKO_ENDPOINTS.COIN_OHLC(coinId),
        { vs_currency: "usd", days },
        ttl,
      ),
      includeVolume
        ? this.request<CoinGeckoMarketChartResponse>(
            COINGECKO_ENDPOINTS.COIN_MARKET_CHART(coinId),
            { vs_currency: "usd", days },
            ttl,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    const volumes = chart?.total_volumes ?? [];

    return rawOhlc.map(([timestamp, open, high, low, close]) => ({
      timestamp,
      open,
      high,
      low,
      close,
      volume: findNearestVolume(volumes, timestamp),
    }));
  }

  /**
   * Look up CoinGecko coin IDs by symbol/query for verifying RWA & Solana token mappings.
   */
  async searchCoins(query: string): Promise<{
    coins: Array<{ id: string; name: string; symbol: string; market_cap_rank?: number | null }>;
  }> {
    return this.request(
      "/search",
      { query },
      COINGECKO_CACHE_TTL_MS.OHLCV_HISTORICAL,
    );
  }

  /**
   * Fetch Solana DEX pools via CoinGecko Onchain Megafilter (network=solana).
   */
  async getSolanaMegafilterPools(page = 1): Promise<unknown> {
    return this.request<unknown>(
      COINGECKO_ENDPOINTS.ONCHAIN_MEGAFILTER,
      {
        networks: "solana",
        sort: "h24_volume_usd_desc",
        page,
      },
      COINGECKO_CACHE_TTL_MS.ONCHAIN_POOLS,
    );
  }

  /**
   * Fetch public treasury holdings for institutional flow context.
   */
  async getPublicTreasury(coinId: "bitcoin" | "ethereum"): Promise<unknown> {
    return this.request<unknown>(
      COINGECKO_ENDPOINTS.PUBLIC_TREASURY(coinId),
      {},
      COINGECKO_CACHE_TTL_MS.CATALYST_FEEDS,
    );
  }

  /**
   * Fetch intraday 5-minute candles over the last 1h, 4h, or 24h using `/market_chart?days=1`.
   */
  async getIntradayCandles(
    coinId: string,
    hours: 1 | 4 | 24,
  ): Promise<OhlcvCandle[]> {
    const chart = await this.request<CoinGeckoMarketChartResponse>(
      COINGECKO_ENDPOINTS.COIN_MARKET_CHART(coinId),
      { vs_currency: "usd", days: 1 },
      COINGECKO_CACHE_TTL_MS.OHLCV_INTRADAY,
    );

    const prices = chart.prices ?? [];
    const volumes = chart.total_volumes ?? [];
    const cutoffMs = Date.now() - hours * 60 * 60 * 1000;
    const filtered = prices.filter(([ts]) => ts >= cutoffMs);
    const series = filtered.length >= 6 ? filtered : prices.slice(-Math.max(12, hours * 12));

    const candles: OhlcvCandle[] = [];
    for (let i = 0; i < series.length; i++) {
      const [timestamp, close] = series[i]!;
      const open = i > 0 ? series[i - 1]![1] : close;
      candles.push({
        timestamp,
        open,
        high: Math.max(open, close),
        low: Math.min(open, close),
        close,
        volume: findNearestVolume(volumes, timestamp),
      });
    }
    return candles;
  }

  /**
   * Fetch true daily candles (3m=90d, 1y=365d, max=from listing to now) via `/market_chart?interval=daily`.
   */
  async getDailyCandles(
    coinId: string,
    days: number | "max" = 90,
  ): Promise<OhlcvCandle[]> {
    const chart = await this.request<CoinGeckoMarketChartResponse>(
      COINGECKO_ENDPOINTS.COIN_MARKET_CHART(coinId),
      { vs_currency: "usd", days, interval: "daily" },
      COINGECKO_CACHE_TTL_MS.OHLCV_HISTORICAL,
    );

    const prices = chart.prices ?? [];
    const volumes = chart.total_volumes ?? [];
    const candles: OhlcvCandle[] = [];

    for (let i = 0; i < prices.length; i++) {
      const [timestamp, close] = prices[i]!;
      const open = i > 0 ? prices[i - 1]![1] : close;
      const high = Math.max(open, close);
      const low = Math.min(open, close);
      candles.push({
        timestamp,
        open,
        high,
        low,
        close,
        volume: findNearestVolume(volumes, timestamp),
      });
    }

    return candles;
  }

  /**
   * Fetch global crypto market metrics (total market cap, 24h change, BTC dominance, 24h volume).
   */
  async getGlobalMarketData(): Promise<CoinGeckoGlobalResponse> {
    return this.request<CoinGeckoGlobalResponse>(
      COINGECKO_ENDPOINTS.GLOBAL,
      {},
      COINGECKO_CACHE_TTL_MS.MARKETS,
    );
  }

  /**
   * Fetch CoinGecko News articles for Layer B News & Macro Shock attribution.
   */
  async getNews(page = 1): Promise<{ data?: CoinGeckoNewsItem[] }> {
    return this.request<{ data?: CoinGeckoNewsItem[] }>(
      COINGECKO_ENDPOINTS.NEWS,
      { page },
      COINGECKO_CACHE_TTL_MS.CATALYST_FEEDS,
    );
  }

  /**
   * Fetch multiple pages of CoinGecko News (deduplicated) for broad thematic & macro coverage.
   */
  async getNewsMultiPage(pages = 3): Promise<CoinGeckoNewsItem[]> {
    const settled = await Promise.allSettled(
      Array.from({ length: pages }, (_, i) => this.getNews(i + 1)),
    );
    const seen = new Map<string, CoinGeckoNewsItem>();
    for (const res of settled) {
      if (res.status !== "fulfilled") continue;
      for (const item of res.value.data ?? []) {
        seen.set(item.id, item);
      }
    }
    return [...seen.values()].sort((a, b) => b.created_at - a.created_at);
  }
}

/**
 * Matches each OHLC candle timestamp to the closest volume reading from `/market_chart`.
 */
function findNearestVolume(
  volumes: [number, number][],
  targetTimestampMs: number,
): number {
  if (volumes.length === 0) return 0;

  let low = 0;
  let high = volumes.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (volumes[mid]![0] < targetTimestampMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  const candidate = volumes[low]!;
  if (low === 0) return candidate[1];
  const prev = volumes[low - 1]!;
  return Math.abs(prev[0] - targetTimestampMs) <=
    Math.abs(candidate[0] - targetTimestampMs)
    ? prev[1]
    : candidate[1];
}
