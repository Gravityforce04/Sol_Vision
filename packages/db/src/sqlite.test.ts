import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  openSqliteDatabase,
  SqliteAttributionRepository,
  SqliteCacheAdapter,
} from "./sqlite.js";

describe("@cvae/db SQLite Persistence & Cache", () => {
  it("persists and queries OHLCV candles, snapshots, and attributed anomalies", async () => {
    const db = openSqliteDatabase(":memory:");
    const repo = new SqliteAttributionRepository(db);

    await repo.saveOhlcvCandles("solana", "1h", [
      { timestamp: 1700000000000, open: 100, high: 102, low: 99, close: 101, volume: 50000 },
      { timestamp: 1700003600000, open: 101, high: 110, low: 100, close: 109, volume: 220000 },
    ]);

    const candles = await repo.getOhlcvCandles("solana", "1h", 10);
    assert.equal(candles.length, 2);
    assert.equal(candles[1]!.close, 109);
    assert.equal(candles[1]!.volume, 220000);

    await repo.saveAttributedAnomaly({
      anomaly: {
        id: "solana-1h-1700003600000",
        assetId: "solana",
        symbol: "SOL",
        window: "1h",
        detectedAt: "2026-12-06T03:00:00.000Z",
        timestampMs: 1700003600000,
        direction: "up",
        priceUsd: 109,
        returnPct: 7.92,
        zScore: 3.45,
        realizedVolatilityPct: 12.1,
        volumeRatioVs7dMa: 4.4,
        severity: "high",
        triggerReason: "both",
        divergence: {
          benchmarkId: "bitcoin",
          benchmarkReturnPct: 0.4,
          estimatedBeta: 1.2,
          expectedReturnPct: 0.48,
          residualReturnPct: 7.44,
          residualZScore: 3.1,
          isIdiosyncratic: true,
        },
      },
      attribution: {
        eventId: "solana-1h-1700003600000",
        assetId: "solana",
        symbol: "SOL",
        primaryCatalystTag: "CHAIN_UPGRADE",
        secondaryTags: [],
        confidenceScore: 88,
        explanation: "SOL surged +7.92% following Firedancer validator release milestone.",
        isMarketBeta: false,
        sources: [
          {
            title: "Firedancer Mainnet Release",
            sourceName: "GitHub",
            occurredAt: "2026-12-06T02:30:00.000Z",
          },
        ],
        modelUsed: "heuristic-ranker-fallback",
        attributedAt: "2026-12-06T03:01:00.000Z",
      },
    });

    const list = await repo.listAttributedAnomaliesByAsset("solana", 10);
    assert.equal(list.length, 1);
    assert.equal(list[0]!.attribution.primaryCatalystTag, "CHAIN_UPGRADE");
    assert.equal(list[0]!.attribution.confidenceScore, 88);
  });

  it("caches and expires values in SqliteCacheAdapter", async () => {
    const db = openSqliteDatabase(":memory:");
    const cache = new SqliteCacheAdapter(db);

    await cache.set("cg:test", { price: 145.2 }, 60_000);
    const hit = await cache.get<{ price: number }>("cg:test");
    assert.deepEqual(hit, { price: 145.2 });

    await cache.set("cg:expired", { price: 1 }, -10);
    const miss = await cache.get("cg:expired");
    assert.equal(miss, null);
  });
});
