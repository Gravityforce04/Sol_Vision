import {
  attributeVolatilityAnomaly,
  detectVolatilityAnomaly,
  getRwaMarketSession,
  getRwaSubtype,
} from "@cvae/engine";
import type {
  OhlcvCandle,
  VolatilityWindow,
  WatchlistAsset,
} from "@cvae/shared";
import type { AppContext } from "./context.js";
import { dispatchAttributionAlert } from "./alerts.js";

export interface PollRunSummary {
  window: VolatilityWindow;
  scannedAssets: number;
  catalystsIngested: number;
  anomaliesDetected: number;
  llmModel: string;
  errors: Array<{ assetId: string; message: string }>;
  completedAt: string;
}

const WINDOW_TO_DAYS: Partial<Record<VolatilityWindow, 1 | 7 | 14 | 30>> = {
  "15m": 1,
  "1h": 7,
  "4h": 14,
  "24h": 30,
  "7d": 7,
  "1m": 30,
};

/**
 * Background polling worker for Layers A, B, and C:
 * 1. Fetches CoinGecko Analyst API market snapshots & volume-merged OHLCV candles.
 * 2. Runs all 5 Layer B catalyst providers (News, Unstake, Whale, Upgrade, Milestone).
 * 3. Runs Layer A anomaly detection + Layer C grounded LLM attribution (Gemini / fallback).
 */
export class VolatilityPoller {
  private intradayTimer: ReturnType<typeof setInterval> | null = null;
  private macroTimer: ReturnType<typeof setInterval> | null = null;
  public lastSyncedAt: string | null = null;

  constructor(private readonly ctx: AppContext) {}

  async pollMarketSnapshots(): Promise<number> {
    const coinIds = this.ctx.watchlist.map((a) => a.coingeckoId);
    const snapshots = await this.ctx.coingecko.getMarketSnapshots(coinIds);
    const cgToAssetId = new Map(
      this.ctx.watchlist.map((a) => [a.coingeckoId, a.id]),
    );
    const normalized = snapshots.map((s) => ({
      ...s,
      assetId: cgToAssetId.get(s.assetId) ?? s.assetId,
    }));
    await this.ctx.repo.saveMarketSnapshots(normalized);
    this.lastSyncedAt = new Date().toISOString();

    // Persist last TradFi open-session reference close price for tokenized RWAs
    // (automatically freezes Friday's closing price once US equity / 24x5 gold markets close)
    const now = new Date();
    const assetById = new Map(this.ctx.watchlist.map((a) => [a.id, a]));
    for (const snap of normalized) {
      const asset = assetById.get(snap.assetId);
      if (!asset || asset.category !== "tokenized_rwa" || snap.priceUsd <= 0) {
        continue;
      }
      const subtype = getRwaSubtype(asset);
      const session = getRwaMarketSession(subtype, now);
      const isMarketOpen =
        session !== "US_EQUITY_CLOSED" && session !== "GOLD_WEEKEND_CLOSED";
      const existingClose = await this.ctx.repo.getRwaReferenceClose(asset.id);
      if (isMarketOpen || !existingClose) {
        await this.ctx.repo.saveRwaReferenceClose({
          assetId: asset.id,
          symbol: asset.symbol,
          subtype,
          closePrice: snap.priceUsd,
          sessionLabel: session,
          recordedAt: now.toISOString(),
        });
      }
    }

    return normalized.length;
  }

  async pollVolatilityWindow(
    window: VolatilityWindow,
    options?: { limit?: number },
  ): Promise<PollRunSummary> {
    const days = WINDOW_TO_DAYS[window] ?? 7;
    const assets: WatchlistAsset[] = options?.limit
      ? this.ctx.watchlist.slice(0, options.limit)
      : this.ctx.watchlist;

    const errors: Array<{ assetId: string; message: string }> = [];
    const candleCache = new Map<string, OhlcvCandle[]>();

    // Ingest fresh Layer B catalyst events across all 5 categories
    const [liveCatalysts, snapshots] = await Promise.all([
      this.ctx.catalysts.fetchAllRecentEvents(),
      this.ctx.repo.listMarketSnapshots(),
    ]);
    await this.ctx.repo.saveCatalystEvents(liveCatalysts);
    const snapByAsset = new Map(snapshots.map((s) => [s.assetId, s]));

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
        let anomaly = detectVolatilityAnomaly({
          asset,
          candles,
          benchmarkCandles,
          window,
        });

        // Fallback: if live 24h market snapshot moved >= 5% (>= 3.5% for RWAs) — e.g. SUI/BONK —
        // always flag a 24h price_shock anomaly so large 24h movers never show "Normal regime".
        if (!anomaly) {
          const snap = snapByAsset.get(asset.id);
          const benchSnap = snapByAsset.get(asset.benchmarkId);
          const threshold = asset.category === "tokenized_rwa" ? 3.5 : 5.0;
          if (snap && Math.abs(snap.change24hPct) >= threshold) {
            const benchRet = benchSnap?.change24hPct ?? 0;
            const residual = Number((snap.change24hPct - benchRet).toFixed(3));
            const estZ = Number(
              ((snap.change24hPct / (threshold / 2.5))).toFixed(2),
            );
            const nowMs = Date.now();
            anomaly = {
              id: `${asset.id}-24h-snap-${Math.floor(nowMs / (6 * 3600_000))}`,
              assetId: asset.id,
              symbol: asset.symbol,
              window: "24h",
              detectedAt: new Date(nowMs).toISOString(),
              timestampMs: nowMs,
              direction: snap.change24hPct >= 0 ? "up" : "down",
              priceUsd: snap.priceUsd,
              returnPct: Number(snap.change24hPct.toFixed(3)),
              zScore: estZ,
              realizedVolatilityPct: Number(
                Math.abs(snap.change24hPct).toFixed(2),
              ),
              volumeRatioVs7dMa: 1.5,
              severity:
                Math.abs(snap.change24hPct) >= 10
                  ? "extreme"
                  : Math.abs(snap.change24hPct) >= 7
                    ? "high"
                    : "moderate",
              triggerReason: "price_shock",
              divergence: {
                benchmarkId: asset.benchmarkId,
                benchmarkReturnPct: Number(benchRet.toFixed(3)),
                estimatedBeta: 1,
                expectedReturnPct: Number(benchRet.toFixed(3)),
                residualReturnPct: residual,
                residualZScore: Number((residual / 2.0).toFixed(2)),
                isIdiosyncratic: Math.abs(residual) >= 2.5,
              },
            };
          }
        }

        if (anomaly) {
          const rwaSubtype =
            asset.category === "tokenized_rwa" ? getRwaSubtype(asset) : undefined;
          const rwaClose =
            asset.category === "tokenized_rwa"
              ? await this.ctx.repo.getRwaReferenceClose(asset.id)
              : null;

          const attribution = await attributeVolatilityAnomaly({
            anomaly,
            chain: asset.chain,
            catalystEvents: liveCatalysts,
            llm: this.ctx.llm,
            assetCategory: asset.category,
            rwaSubtype,
            rwaReferenceClosePrice: rwaClose?.closePrice ?? null,
          });
          const saved = { anomaly, attribution };
          await this.ctx.repo.saveAttributedAnomaly(saved);
          void dispatchAttributionAlert(saved).catch(() => {});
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
      catalystsIngested: liveCatalysts.length,
      anomaliesDetected,
      llmModel: this.ctx.llm?.modelName ?? "heuristic-ranker-fallback",
      errors,
      completedAt: this.lastSyncedAt,
    };
  }

  start(): void {
    if (!this.ctx.hasCoinGeckoKey) {
      console.warn(
        "[cvae-poller] COINGECKO_API_KEY not configured — background polling paused.",
      );
      return;
    }

    void this.pollMarketSnapshots()
      .catch((err) => console.error("[cvae-poller] Snapshot sync failed:", err))
      .then(() =>
        this.pollVolatilityWindow("1h").catch((err) =>
          console.error("[cvae-poller] Initial 1h scan failed:", err),
        ),
      );

    this.intradayTimer = setInterval(() => {
      void this.pollMarketSnapshots()
        .catch((err) => console.error("[cvae-poller] 5m snapshot error:", err))
        .then(() =>
          this.pollVolatilityWindow("1h").catch((err) =>
            console.error("[cvae-poller] 5m 1h-window error:", err),
          ),
        );
    }, 5 * 60 * 1000);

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
