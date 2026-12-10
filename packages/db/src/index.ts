import type {
  AttributedAnomaly,
  MarketSnapshot,
  OhlcvCandle,
  RawCatalystEvent,
  VolatilityDnaProfile,
  VolatilityWindow,
} from "@cvae/shared";

export interface AttributionRepository {
  saveAttributedAnomaly(item: AttributedAnomaly): Promise<void>;
  listAttributedAnomalies(limit?: number): Promise<AttributedAnomaly[]>;
  listAttributedAnomaliesByAsset(
    assetId: string,
    limit?: number,
  ): Promise<AttributedAnomaly[]>;
  saveCatalystEvents(events: RawCatalystEvent[]): Promise<void>;
  queryCatalystWindow(
    startMs: number,
    endMs: number,
    assetId?: string,
    chain?: string,
  ): Promise<RawCatalystEvent[]>;
  saveOhlcvCandles?(
    assetId: string,
    timeframe: VolatilityWindow,
    candles: OhlcvCandle[],
  ): Promise<void>;
  getOhlcvCandles?(
    assetId: string,
    timeframe: VolatilityWindow,
    limit?: number,
  ): Promise<OhlcvCandle[]>;
  saveMarketSnapshots?(snapshots: MarketSnapshot[]): Promise<void>;
  listMarketSnapshots?(): Promise<MarketSnapshot[]>;
  saveRwaReferenceClose?(entry: {
    assetId: string;
    symbol: string;
    subtype: string;
    closePrice: number;
    sessionLabel: string;
    recordedAt: string;
  }): Promise<void>;
  getRwaReferenceClose?(assetId: string): Promise<{
    assetId: string;
    symbol: string;
    subtype: string;
    closePrice: number;
    sessionLabel: string;
    recordedAt: string;
  } | null>;
  getVolatilityDna?(assetId: string): Promise<VolatilityDnaProfile | null>;
}

export * from "./sqlite.js";

/**
 * Lightweight in-memory repository for immediate local development and unit tests.
 * Replace with a SQLite (better-sqlite3 / libsql) or Supabase Postgres adapter in production.
 */
export class InMemoryAttributionRepository implements AttributionRepository {
  private readonly attributed = new Map<string, AttributedAnomaly>();
  private readonly catalysts = new Map<string, RawCatalystEvent>();

  async saveAttributedAnomaly(item: AttributedAnomaly): Promise<void> {
    this.attributed.set(item.anomaly.id, item);
  }

  async listAttributedAnomalies(limit = 50): Promise<AttributedAnomaly[]> {
    return [...this.attributed.values()]
      .sort((a, b) => b.anomaly.timestampMs - a.anomaly.timestampMs)
      .slice(0, limit);
  }

  async listAttributedAnomaliesByAsset(
    assetId: string,
    limit = 50,
  ): Promise<AttributedAnomaly[]> {
    return [...this.attributed.values()]
      .filter((item) => item.anomaly.assetId === assetId)
      .sort((a, b) => b.anomaly.timestampMs - a.anomaly.timestampMs)
      .slice(0, limit);
  }

  async saveCatalystEvents(events: RawCatalystEvent[]): Promise<void> {
    for (const ev of events) {
      this.catalysts.set(ev.id, ev);
    }
  }

  async queryCatalystWindow(
    startMs: number,
    endMs: number,
    assetId?: string,
    chain?: string,
  ): Promise<RawCatalystEvent[]> {
    return [...this.catalysts.values()]
      .filter((ev) => {
        const ts = Date.parse(ev.occurredAt);
        if (Number.isNaN(ts) || ts < startMs || ts > endMs) return false;
        const matchesAsset =
          !assetId || ev.assetIds.length === 0 || ev.assetIds.includes(assetId);
        const matchesChain = !chain || !ev.chain || ev.chain === "global" || ev.chain === chain;
        return matchesAsset || matchesChain;
      })
      .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  }
}
