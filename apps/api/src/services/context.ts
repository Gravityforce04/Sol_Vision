import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CoinGeckoClient,
  UpstashRedisCache,
  type CacheAdapter,
} from "@cvae/coingecko";
import {
  openSqliteDatabase,
  SqliteAttributionRepository,
  SqliteCacheAdapter,
} from "@cvae/db";
import type { WatchlistAsset } from "@cvae/shared";
import { loadRootEnv } from "../env.js";

export interface AppContext {
  watchlist: WatchlistAsset[];
  repo: SqliteAttributionRepository;
  coingecko: CoinGeckoClient;
  hasCoinGeckoKey: boolean;
}

let cachedContext: AppContext | null = null;

function loadWatchlist(): WatchlistAsset[] {
  const filePath = fileURLToPath(
    new URL("../../../../data/curated/watchlist.json", import.meta.url),
  );
  const parsed = JSON.parse(readFileSync(filePath, "utf-8")) as {
    assets: WatchlistAsset[];
  };
  return parsed.assets;
}

export function getAppContext(): AppContext {
  if (cachedContext) return cachedContext;

  loadRootEnv();

  const defaultDbPath = fileURLToPath(
    new URL("../../../../data/cvae.sqlite", import.meta.url),
  );
  const db = openSqliteDatabase(process.env.DATABASE_URL ?? defaultDbPath);
  const repo = new SqliteAttributionRepository(db);

  let cache: CacheAdapter;
  if (
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    cache = new UpstashRedisCache(
      process.env.UPSTASH_REDIS_REST_URL,
      process.env.UPSTASH_REDIS_REST_TOKEN,
    );
  } else {
    cache = new SqliteCacheAdapter(db);
  }

  const apiKey = process.env.COINGECKO_API_KEY ?? "";
  const tier = process.env.COINGECKO_API_TIER === "demo" ? "demo" : "pro";
  const coingecko = new CoinGeckoClient({
    apiKey,
    tier,
    baseUrl: process.env.COINGECKO_BASE_URL || undefined,
    cache,
  });

  cachedContext = {
    watchlist: loadWatchlist(),
    repo,
    coingecko,
    hasCoinGeckoKey: apiKey.length > 0 && !apiKey.startsWith("your_"),
  };

  return cachedContext;
}
