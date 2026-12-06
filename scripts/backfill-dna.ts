import { attributeVolatilityAnomaly, detectVolatilityAnomaly } from "@cvae/engine";
import { getAppContext } from "../apps/api/src/services/context.js";

/**
 * 90-Day Volatility DNA Historical Backfill Script.
 * Uses CoinGecko `/coins/{id}/market_chart?days=90&interval=daily` (90 true daily candles + volume)
 * instead of coarse 4-day `/ohlc` buckets, detects statistically abnormal & >5% (>3.5% RWA) daily
 * shocks + 3-day regime drawdowns, and persists them into the unified root `data/cvae.sqlite`.
 */
const DEFAULT_TARGET_IDS = [
  "solana",
  "bitcoin",
  "ethereum",
  "jupiter-exchange-solana",
  "jito-governance-token",
  "zcash",
  "pax-gold",
  "nvdax",
  "tslax",
  "spyx",
];

async function main() {
  const ctx = getAppContext();
  if (!ctx.hasCoinGeckoKey) {
    console.error("COINGECKO_API_KEY is required to run the 90-day backfill.");
    process.exit(1);
  }

  console.log("=== Running 90-Day Daily Volatility DNA Backfill ===\n");
  const catalysts = await ctx.catalysts.fetchAllRecentEvents();
  await ctx.repo.saveCatalystEvents(catalysts);
  console.log(`Ingested ${catalysts.length} Layer B catalyst events.`);

  // Also refresh market snapshots (1h, 24h, 7d)
  const freshSnaps = await ctx.coingecko.getMarketSnapshots(
    ctx.watchlist.map((a) => a.coingeckoId),
  );
  const cgToId = new Map(ctx.watchlist.map((a) => [a.coingeckoId, a.id]));
  await ctx.repo.saveMarketSnapshots(
    freshSnaps.map((s) => ({ ...s, assetId: cgToId.get(s.assetId) ?? s.assetId })),
  );

  // Pre-fetch 90d daily candles for benchmarks
  const btcCandles = await ctx.coingecko.getDailyCandles("bitcoin", 90);
  await ctx.repo.saveOhlcvCandles("bitcoin", "24h", btcCandles);

  let totalSaved = 0;

  for (const id of DEFAULT_TARGET_IDS) {
    const asset = ctx.watchlist.find((a) => a.id === id);
    if (!asset) continue;

    try {
      const candles =
        id === "bitcoin"
          ? btcCandles
          : await ctx.coingecko.getDailyCandles(asset.coingeckoId, 90);
      await ctx.repo.saveOhlcvCandles(asset.id, "24h", candles);

      let assetHits = 0;
      for (let end = 12; end <= candles.length; end++) {
        const slice = candles.slice(0, end);
        const benchSlice = btcCandles.slice(0, Math.min(end, btcCandles.length));
        const anomaly = detectVolatilityAnomaly({
          asset,
          candles: slice,
          benchmarkCandles: benchSlice,
          window: "24h",
        });

        if (anomaly) {
          const attribution = await attributeVolatilityAnomaly({
            anomaly,
            chain: asset.chain,
            catalystEvents: catalysts,
          });
          await ctx.repo.saveAttributedAnomaly({ anomaly, attribution });
          assetHits += 1;
          totalSaved += 1;
        }
      }

      console.log(
        `- ${asset.symbol} (${candles.length} daily candles): ${assetHits} historical anomalies saved`,
      );
    } catch (err) {
      console.error(
        `- ${asset.symbol}: failed (${err instanceof Error ? err.message : String(err)})`,
      );
    }
  }

  console.log(`\nBackfill complete: ${totalSaved} historical anomalies saved to root data/cvae.sqlite.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
