import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { WatchlistAsset } from "@cvae/shared";

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), name);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf-8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq <= 0) continue;
      const k = t.slice(0, eq).trim();
      let v = t.slice(eq + 1).trim();
      if (!(v.startsWith('"') && v.endsWith('"'))) {
        const h = v.indexOf(" #");
        if (h >= 0) v = v.slice(0, h).trim();
      } else {
        v = v.slice(1, -1);
      }
      if (process.env[k] === undefined && v) process.env[k] = v;
    }
  }
}

async function main() {
  loadEnv();
  const apiKey = process.env.COINGECKO_API_KEY ?? "";
  const tier = process.env.COINGECKO_API_TIER ?? "pro";
  const baseUrl =
    process.env.COINGECKO_BASE_URL ||
    (tier === "demo"
      ? "https://api.coingecko.com/api/v3"
      : "https://pro-api.coingecko.com/api/v3");
  const headerName = tier === "demo" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
  const headers = { Accept: "application/json", [headerName]: apiKey };

  const watchlist = JSON.parse(
    readFileSync(resolve(process.cwd(), "data/curated/watchlist.json"), "utf-8"),
  ) as { assets: WatchlistAsset[] };

  const ids = watchlist.assets.map((a) => a.coingeckoId);
  const marketRes = await fetch(
    `${baseUrl}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids.join(","))}&per_page=100`,
    { headers },
  );
  const marketRows = (await marketRes.json()) as Array<{
    id: string;
    symbol: string;
    name: string;
    current_price: number;
  }>;

  const foundSet = new Set(marketRows.map((r) => r.id));
  console.log(`Found ${foundSet.size}/${ids.length} watchlist IDs on /coins/markets.\n`);

  const missing = watchlist.assets.filter((a) => !foundSet.has(a.coingeckoId));
  if (missing.length === 0) {
    console.log("All 30 watchlist CoinGecko IDs are valid!");
    return;
  }

  console.log("Missing IDs — searching CoinGecko for exact matches:");
  for (const m of missing) {
    const q = m.symbol;
    const sRes = await fetch(
      `${baseUrl}/search?query=${encodeURIComponent(q)}`,
      { headers },
    );
    const sData = (await sRes.json()) as {
      coins?: Array<{ id: string; symbol: string; name: string; market_cap_rank?: number | null }>;
    };
    const top = (sData.coins ?? []).slice(0, 4);
    console.log(`\n- ${m.symbol} (configured: "${m.coingeckoId}"):`);
    for (const c of top) {
      console.log(`    candidate -> id="${c.id}" symbol="${c.symbol}" name="${c.name}" rank=${c.market_cap_rank ?? "n/a"}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
