import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  attributeVolatilityAnomaly,
  detectVolatilityAnomaly,
  ProtocolUpgradeProvider,
  StructuralMilestoneProvider,
  type CuratedMilestoneEntry,
  type CuratedUpgradeEntry,
} from "@cvae/engine";
import type {
  OhlcvCandle,
  RawCatalystEvent,
  VolatilityWindow,
  WatchlistAsset,
} from "@cvae/shared";
import type { AppContext } from "./context.js";

export interface PollRunSummary {
  window: VolatilityWindow;
  scannedAssets: number;
  anomaliesDetected: number;
  errors: Array<{ assetId: string; message: string }>;
  completedAt: string;
}

const WINDOW_TO_DAYS: Record<VolatilityWindow, 1 | 7 | 14 | 30> = {
  "15m": 1,
  "1h": 7,
  "4h": 14,
  "24h": 30,
};

function loadCuratedCatalysts(): Promise<RawCatalystEvent[]> {
  const upgradesPath = fileURLToPath(
    new URL("../../../../data/curated/protocol_upgrades.json", import.meta.url),
  );
  const milestonesPath = fileURLToPath(
    new URL(
      "../../../../data/curated/structural_milestones.json",
      import.meta.url,
    ),
  );

  const upgrades = (
    JSON.parse(readFileSync(upgradesPath, "utf-8")) as {
      upgrades: CuratedUpgradeEntry[];
    }
  ).upgrades;
  const milestones = (
    JSON.parse(readFileSync(milestonesPath, "utf-8")) as {
      milestones: CuratedMilestoneEntry[];
    }
  ).milestones;

  return Promise.all([
    new ProtocolUpgradeProvider(upgrades).fetchRecentEvents(),
    new StructuralMilestoneProvider(milestones).fetchRecentEvents(),
  ]).then(([u, m]) => [...u, ...m]);
}

/**
 * Background polling worker for Layer A (Quantitative Volatility Detection).
 * Polls CoinGecko Analyst API on a 5m (15m/1h) and 60m (4h/24h) cadence,
 * persisting OHLCV candles, snapshots, and detected anomalies into SQLite.
 */
export class VolatilityPoller {
  private intradayTimer: ReturnType<typeof setInterval> | null = null;
  private macroTimer: ReturnType<typeof setInterval> | null = null;
  public lastSyncedAt: string | null = null;

  constructor(private readonly ctx: AppContext) {}

  async pollMarketSnapshots(): Promise<number> {
    const coinIds = this.ctx.watchlist.map((a) => a.coingeckoId);
    const snapshots = await this.ctx.coingecko.getMarketSnapshots(coinIds);
    // Map CoinGecko IDs back to internal watchlist asset IDs
    const cgToAssetId = new Map(
      this.ctx.watchlist.map((a) => [a.coingeckoId, a.id]),
    );
    const normalized = snapshots.map((s) => ({
      ...s,
      assetId: cgToAssetId.get(s.assetId) ?? s.assetId,
    }));
    await this.ctx.repo.saveMarketSnapshots(normalized);
    this.lastSyncedAt = new Date().toISOString();
    return normalized.length;
  }

  async pollVolatilityWindow(
    window: VolatilityWindow,
    options?: { limit?: number },
  ): Promise<PollRunSummary> {
    const days = WINDOW_TO_DAYS[window];
    const assets: WatchlistAsset[] = options?.limit
      ? this.ctx.watchlist.slice(0, options.limit)
      : this.ctx.watchlist;

    const errors: Array<{ assetId: string; message: string }> = [];
    const candleCache = new Map<string, OhlcvCandle[]>();
    const curatedEvents = await loadCuratedCatalysts();
    await this.ctx.repo.saveCatalystEvents(curatedEvents);

    // Pre-fetch benchmark candles once per poll cycle
    const benchmarkIds = [...new Set(assets.map((a) => a.benchmarkId))];
    for (const benchId of benchmarkIds) {
      const benchAsset = this.ctx.watchlist.find((a) => a.id === benchId);
      if (!benchAsset) continue;
      try {
        const candles = await this.ctx.coingecko.getOhlcCandles(
          benchAsset.coingeckoId,
          days,
        );
        candleCache.set(benchAsset.id, candles);
        await this.ctx.repo.saveOhlcvCandles(benchAsset.id, window, candles);
      } catch (err) {
        errors.push({
          assetId: benchAsset.id,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    let anomaliesDetected = 0;

    for (const asset of assets) {
      try {
        let candles = candleCache.get(asset.id);
        if (!candles) {
          candles = await this.ctx.coingecko.getOhlcCandles(
            asset.coingeckoId,
            days,
          );
          candleCache.set(asset.id, candles);
          await this.ctx.repo.saveOhlcvCandles(asset.id, window, candles);
        }

        const benchmarkCandles = candleCache.get(asset.benchmarkId) ?? candles;
        const anomaly = detectVolatilityAnomaly({
          asset,
          candles,
          benchmarkCandles,
          window,
        });

        if (anomaly) {
          const attribution = await attributeVolatilityAnomaly({
            anomaly,
            chain: asset.chain,
            catalystEvents: curatedEvents,
          });
          await this.ctx.repo.saveAttributedAnomaly({ anomaly, attribution });
          anomaliesDetected += 1;
        }
      } catch (err) {
        errors.push({
          assetId: asset.id,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    this.lastSyncedAt = new Date().toISOString();
    return {
      window,
      scannedAssets: assets.length,
      anomaliesDetected,
      errors,
      completedAt: this.lastSyncedAt,
    };
  }

  start(): void {
    if (!this.ctx.hasCoinGeckoKey) {
      console.warn(
        "[cvae-poller] COINGECKO_API_KEY not configured — background polling paused (use POST /api/v1/screener/sync once configured).",
      );
      return;
    }

    // Immediate startup snapshot + 1h volatility scan
    void this.pollMarketSnapshots().catch((err) =>
      console.error("[cvae-poller] Snapshot sync failed:", err),
    );
    void this.pollVolatilityWindow("1h").catch((err) =>
      console.error("[cvae-poller] Initial 1h scan failed:", err),
    );

    // Every 5 minutes: snapshots + 15m/1h windows
    this.intradayTimer = setInterval(() => {
      void this.pollMarketSnapshots().catch((err) =>
        console.error("[cvae-poller] 5m snapshot error:", err),
      );
      void this.pollVolatilityWindow("1h").catch((err) =>
        console.error("[cvae-poller] 5m 1h-window error:", err),
      );
    }, 5 * 60 * 1000);

    // Every 60 minutes: 4h & 24h windows
    this.macroTimer = setInterval(() => {
      void this.pollVolatilityWindow("4h").catch((err) =>
        console.error("[cvae-poller] 60m 4h-window error:", err),
      );
      void this.pollVolatilityWindow("24h").catch((err) =>
        console.error("[cvae-poller] 60m 24h-window error:", err),
      );
    }, 60 * 60 * 1000);
  }

  stop(): void {
    if (this.intradayTimer) clearInterval(this.intradayTimer);
    if (this.macroTimer) clearInterval(this.macroTimer);
    this.intradayTimer = null;
    this.macroTimer = null;
  }
}

let sharedPoller: VolatilityPoller | null = null;

export function getVolatilityPoller(ctx: AppContext): VolatilityPoller {
  if (!sharedPoller) {
    sharedPoller = new VolatilityPoller(ctx);
  }
  return sharedPoller;
}
