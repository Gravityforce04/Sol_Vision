export interface CacheAdapter {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs: number): Promise<void>;
  delete(key: string): Promise<void>;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Default in-memory TTL cache to respect CoinGecko Analyst API 500 RPM limits
 * and keep dashboard queries snappy. Swap with Upstash Redis or SQLite adapter in production.
 */
export class MemoryTtlCache implements CacheAdapter {
  private readonly store = new Map<string, CacheEntry<unknown>>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}

/**
 * Optional Upstash Redis REST cache adapter (zero extra npm dependencies).
 * Enable via UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in `.env`.
 */
export class UpstashRedisCache implements CacheAdapter {
  private readonly restUrl: string;
  private readonly restToken: string;

  constructor(restUrl: string, restToken: string) {
    this.restUrl = restUrl.replace(/\/$/, "");
    this.restToken = restToken;
  }

  private async command<T>(args: Array<string | number>): Promise<T | null> {
    const res = await fetch(this.restUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T | null };
    return data.result ?? null;
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.command<string>(["GET", key]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    const ttlSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
    await this.command(["SET", key, JSON.stringify(value), "EX", ttlSeconds]);
  }

  async delete(key: string): Promise<void> {
    await this.command(["DEL", key]);
  }
}

export const COINGECKO_CACHE_TTL_MS = {
  /** Live prices / screener snapshots: 60 seconds */
  MARKETS: 60 * 1000,
  /** Intraday OHLCV candles: 5 minutes */
  OHLCV_INTRADAY: 5 * 60 * 1000,
  /** Historical OHLCV candles (>24h): 60 minutes */
  OHLCV_HISTORICAL: 60 * 60 * 1000,
  /** Solana Onchain pools & megafilter: 2 minutes */
  ONCHAIN_POOLS: 2 * 60 * 1000,
  /** News & Public Treasuries: 10 minutes */
  CATALYST_FEEDS: 10 * 60 * 1000,
} as const;
