import { attributeVolatilityAnomaly, detectVolatilityAnomaly } from "@cvae/engine";
import { getAppContext } from "../apps/api/src/services/context.js";

/**
 * 90-Day Volatility DNA Historical Backfill Script.
 * Pulls 90-day OHLCV candles from CoinGecko Pro API for key watchlist assets,
 * slides a rolling detector across the 90d window to capture historical |Z| > 2.5 moves,
 * and persists attributed anomalies into SQLite so Volatility DNA & Decoupling Radar have rich data.
 */
const DEFAULT_TARGET_IDS = [
  "solana",
  "bitcoin",
  "ethereum",
  "jupiter-exchange-solana",
  "zcash",
  "pax-gold",
  "tslax",
];

async function main() {
  const ctx = getAppContext();
  if (!ctx.hasCoinGeckoKey) {
    console.error("COINGECKO_API_KEY is required to run the 90-day backfill.");
    process.exit(1);
  }

  console.log("=== Running 90-Day Volatility DNA Backfill ===\n");
  const catalysts = await ctx.catalysts.fetchAllRecentEvents();
  await ctx.repo.saveCatalystEvents(catalysts);
  console.log(`Ingested ${catalysts.length} Layer B catalyst events.`);

  // Pre-fetch 90d BTC benchmark candles
  const btcCandles = await ctx.coingecko.getOhlcCandles("bitcoin", 90);
  await ctx.repo.saveOhlcvCandles("bitcoin", "24h", btcCandles);

  let totalSaved = 0;

  for (const id of DEFAULT_TARGET_IDS) {
    const asset = ctx.watchlist.find((a) => a.id === id);
    if (!asset) continue;

    try {
      const candles =
        id === "bitcoin"
          ? btcCandles
          : await ctx.coingecko.getOhlcCandles(asset.coingeckoId, 90);
      await ctx.repo.saveOhlcvCandles(asset.id, "24h", candles);

      let assetHits = 0;
      // Slide window across historical 90-day candles (starting at index 16)
      for (let end = 16; end <= candles.length; end++) {
        const slice = candles.slice(0, end);
        const benchSlice = btcCandles.slice(0, Math.min(end, btcCandles.length));
        const anomaly = detectVolatilityAnomaly({
          asset,
          candles: slice,
          benchmarkCandles: benchSlice,
          window: "24h",
        });

        if (anomaly) {
          // Use deterministic attribution during bulk 90d backfill to stay fast & free of LLM quota spikes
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

      console.log(`- ${asset.symbol} (${candles.length} candles): ${assetHits} historical anomalies saved`);
    } catch (err) {
      console.error(`- ${asset.symbol}: failed (${err instanceof Error ? err.message : String(err)})`);
    }
  }

  console.log(`\nBackfill complete: ${totalSaved} historical anomalies saved to SQLite.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
