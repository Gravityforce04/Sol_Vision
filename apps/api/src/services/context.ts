import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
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
import {
  CatalystAggregator,
  createLlmAdapterFromEnv,
  HeliusSolanaClient,
  NewsShockProvider,
  ProtocolUpgradeProvider,
  StructuralMilestoneProvider,
  UnstakeLiquidityProvider,
  WhaleFlowProvider,
  type CuratedMilestoneEntry,
  type CuratedUpgradeEntry,
  type LlmAdapter,
} from "@cvae/engine";
import type { WatchlistAsset } from "@cvae/shared";
import { loadRootEnv } from "../env.js";

export interface AppContext {
  watchlist: WatchlistAsset[];
  repo: SqliteAttributionRepository;
  coingecko: CoinGeckoClient;
  helius?: HeliusSolanaClient;
  llm?: LlmAdapter;
  catalysts: CatalystAggregator;
  hasCoinGeckoKey: boolean;
}

let cachedContext: AppContext | null = null;

function readCuratedJson<T>(relativePath: string): T {
  const filePath = fileURLToPath(new URL(relativePath, import.meta.url));
  return JSON.parse(readFileSync(filePath, "utf-8")) as T;
}

export function getAppContext(): AppContext {
  if (cachedContext) return cachedContext;

  loadRootEnv();

  const watchlist = readCuratedJson<{ assets: WatchlistAsset[] }>(
    "../../../../data/curated/watchlist.json",
  ).assets;
  const upgrades = readCuratedJson<{ upgrades: CuratedUpgradeEntry[] }>(
    "../../../../data/curated/protocol_upgrades.json",
  ).upgrades;
  const milestones = readCuratedJson<{ milestones: CuratedMilestoneEntry[] }>(
    "../../../../data/curated/structural_milestones.json",
  ).milestones;

  const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
  const rawDbUrl = process.env.DATABASE_URL;
  let resolvedDbPath = resolve(repoRoot, "data/cvae.sqlite");
  if (rawDbUrl) {
    const stripped = rawDbUrl.startsWith("file:") ? rawDbUrl.slice(5) : rawDbUrl;
    if (stripped === ":memory:") {
      resolvedDbPath = ":memory:";
    } else {
      resolvedDbPath = isAbsolute(stripped)
        ? stripped
        : resolve(repoRoot, stripped);
    }
  }
  const db = openSqliteDatabase(resolvedDbPath);
  const repo = new SqliteAttributionRepository(db);

  let cache: CacheAdapter;
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  if (
    /^https?:\/\//i.test(upstashUrl) &&
    upstashToken.length > 0 &&
    !upstashToken.startsWith("<")
  ) {
    cache = new UpstashRedisCache(upstashUrl, upstashToken);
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

  const rawRpc = process.env.SOLANA_RPC_URL;
  const heliusKey = process.env.HELIUS_API_KEY;
  const rpcUrl =
    rawRpc && !rawRpc.includes("your_helius_api_key")
      ? rawRpc
      : heliusKey && !heliusKey.startsWith("your_")
        ? `https://mainnet.helius-rpc.com/?api-key=${heliusKey}`
        : undefined;
  const helius = rpcUrl ? new HeliusSolanaClient(rpcUrl) : undefined;

  const llm = createLlmAdapterFromEnv(process.env);

  const catalysts = new CatalystAggregator([
    new NewsShockProvider({
      coingecko,
      watchlist,
      cryptopanicApiKey: process.env.CRYPTOPANIC_API_KEY || undefined,
      enableRss: true,
    }),
    new UnstakeLiquidityProvider(
      helius,
      process.env.DEFILLAMA_API_BASE_URL || "https://api.llama.fi",
    ),
    new WhaleFlowProvider(coingecko),
    new ProtocolUpgradeProvider(
      upgrades,
      process.env.GITHUB_TOKEN || undefined,
      true,
    ),
    new StructuralMilestoneProvider(milestones),
  ]);

  cachedContext = {
    watchlist,
    repo,
    coingecko,
    helius,
    llm,
    catalysts,
    hasCoinGeckoKey: apiKey.length > 0 && !apiKey.startsWith("your_"),
  };

  return cachedContext;
}
