import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import type {
  AnomalyEvent,
  AttributedAnomaly,
  AttributionResult,
  CatalystTag,
  MarketSnapshot,
  OhlcvCandle,
  RawCatalystEvent,
  VolatilityWindow,
} from "@cvae/shared";
import type { AttributionRepository } from "./index.js";

function normalizeSqlitePath(databaseUrl?: string): string {
  if (!databaseUrl || databaseUrl === ":memory:") return ":memory:";
  return databaseUrl.startsWith("file:") ? databaseUrl.slice(5) : databaseUrl;
}

/**
 * Opens (or creates) a SQLite database using Node 22 built-in `node:sqlite`
 * and applies `schema.sql` idempotently.
 */
export function openSqliteDatabase(databaseUrl?: string): DatabaseSync {
  const dbPath = normalizeSqlitePath(databaseUrl);
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 10000;");
  const schemaPath = fileURLToPath(new URL("./schema.sql", import.meta.url));
  const schemaSql = readFileSync(schemaPath, "utf-8");
  db.exec(schemaSql);
  // Idempotent migration for existing SQLite databases created before change_7d_pct
  try {
    db.exec("ALTER TABLE market_snapshots ADD COLUMN change_7d_pct REAL;");
  } catch {
    // Column already exists
  }
  return db;
}

interface JoinedAnomalyRow {
  id: string;
  asset_id: string;
  symbol: string;
  window_label: string;
  detected_at: string;
  timestamp_ms: number;
  direction: string;
  price_usd: number;
  return_pct: number;
  z_score: number;
  realized_volatility_pct: number;
  volume_ratio_7d: number;
  severity: string;
  trigger_reason: string;
  benchmark_id: string;
  residual_return_pct: number;
  residual_z_score: number;
  is_idiosyncratic: number;
  primary_catalyst_tag: string;
  secondary_tags_json: string;
  confidence_score: number;
  explanation: string;
  is_market_beta: number;
  sources_json: string;
  model_used: string;
  attributed_at: string;
}

function mapJoinedRow(row: JoinedAnomalyRow): AttributedAnomaly {
  const anomaly: AnomalyEvent = {
    id: row.id,
    assetId: row.asset_id,
    symbol: row.symbol,
    window: row.window_label as VolatilityWindow,
    detectedAt: row.detected_at,
    timestampMs: row.timestamp_ms,
    direction: row.direction as AnomalyEvent["direction"],
    priceUsd: row.price_usd,
    returnPct: row.return_pct,
    zScore: row.z_score,
    realizedVolatilityPct: row.realized_volatility_pct,
    volumeRatioVs7dMa: row.volume_ratio_7d,
    severity: row.severity as AnomalyEvent["severity"],
    triggerReason: row.trigger_reason as AnomalyEvent["triggerReason"],
    divergence: {
      benchmarkId: row.benchmark_id,
      benchmarkReturnPct: 0,
      estimatedBeta: 1,
      expectedReturnPct: Number(
        (row.return_pct - row.residual_return_pct).toFixed(3),
      ),
      residualReturnPct: row.residual_return_pct,
      residualZScore: row.residual_z_score,
      isIdiosyncratic: row.is_idiosyncratic === 1,
    },
  };

  const attribution: AttributionResult = {
    eventId: row.id,
    assetId: row.asset_id,
    symbol: row.symbol,
    primaryCatalystTag: row.primary_catalyst_tag as CatalystTag,
    secondaryTags: JSON.parse(row.secondary_tags_json) as CatalystTag[],
    confidenceScore: row.confidence_score,
    explanation: row.explanation,
    isMarketBeta: row.is_market_beta === 1,
    sources: JSON.parse(row.sources_json) as AttributionResult["sources"],
    modelUsed: row.model_used,
    attributedAt: row.attributed_at,
  };

  return { anomaly, attribution };
}

export class SqliteAttributionRepository implements AttributionRepository {
  constructor(private readonly db: DatabaseSync) {}

  async saveAttributedAnomaly(item: AttributedAnomaly): Promise<void> {
    const { anomaly, attribution } = item;

    this.db
      .prepare(
        `INSERT INTO anomaly_events (
          id, asset_id, symbol, window_label, detected_at, timestamp_ms,
          direction, price_usd, return_pct, z_score, realized_volatility_pct,
          volume_ratio_7d, severity, trigger_reason, benchmark_id,
          residual_return_pct, residual_z_score, is_idiosyncratic
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          price_usd = excluded.price_usd,
          return_pct = excluded.return_pct,
          z_score = excluded.z_score,
          realized_volatility_pct = excluded.realized_volatility_pct,
          volume_ratio_7d = excluded.volume_ratio_7d,
          severity = excluded.severity,
          residual_return_pct = excluded.residual_return_pct,
          residual_z_score = excluded.residual_z_score,
          is_idiosyncratic = excluded.is_idiosyncratic`,
      )
      .run(
        anomaly.id,
        anomaly.assetId,
        anomaly.symbol,
        anomaly.window,
        anomaly.detectedAt,
        anomaly.timestampMs,
        anomaly.direction,
        anomaly.priceUsd,
        anomaly.returnPct,
        anomaly.zScore,
        anomaly.realizedVolatilityPct,
        anomaly.volumeRatioVs7dMa,
        anomaly.severity,
        anomaly.triggerReason,
        anomaly.divergence.benchmarkId,
        anomaly.divergence.residualReturnPct,
        anomaly.divergence.residualZScore,
        anomaly.divergence.isIdiosyncratic ? 1 : 0,
      );

    this.db
      .prepare(
        `INSERT INTO attributions (
          event_id, asset_id, symbol, primary_catalyst_tag, secondary_tags_json,
          confidence_score, explanation, is_market_beta, sources_json, model_used, attributed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(event_id) DO UPDATE SET
          primary_catalyst_tag = excluded.primary_catalyst_tag,
          secondary_tags_json = excluded.secondary_tags_json,
          confidence_score = excluded.confidence_score,
          explanation = excluded.explanation,
          is_market_beta = excluded.is_market_beta,
          sources_json = excluded.sources_json,
          model_used = excluded.model_used,
          attributed_at = excluded.attributed_at`,
      )
      .run(
        attribution.eventId,
        attribution.assetId,
        attribution.symbol,
        attribution.primaryCatalystTag,
        JSON.stringify(attribution.secondaryTags),
        attribution.confidenceScore,
        attribution.explanation,
        attribution.isMarketBeta ? 1 : 0,
        JSON.stringify(attribution.sources),
        attribution.modelUsed,
        attribution.attributedAt,
      );
  }

  async listAttributedAnomalies(limit = 50): Promise<AttributedAnomaly[]> {
    const rows = this.db
      .prepare(
        `SELECT a.*, attr.primary_catalyst_tag, attr.secondary_tags_json,
                attr.confidence_score, attr.explanation, attr.is_market_beta,
                attr.sources_json, attr.model_used, attr.attributed_at
         FROM anomaly_events a
         INNER JOIN attributions attr ON attr.event_id = a.id
         ORDER BY a.timestamp_ms DESC
         LIMIT ?`,
      )
      .all(limit) as unknown as JoinedAnomalyRow[];

    return rows.map(mapJoinedRow);
  }

  async listAttributedAnomaliesByAsset(
    assetId: string,
    limit = 50,
  ): Promise<AttributedAnomaly[]> {
    const rows = this.db
      .prepare(
        `SELECT a.*, attr.primary_catalyst_tag, attr.secondary_tags_json,
                attr.confidence_score, attr.explanation, attr.is_market_beta,
                attr.sources_json, attr.model_used, attr.attributed_at
         FROM anomaly_events a
         INNER JOIN attributions attr ON attr.event_id = a.id
         WHERE a.asset_id = ?
         ORDER BY a.timestamp_ms DESC
         LIMIT ?`,
      )
      .all(assetId, limit) as unknown as JoinedAnomalyRow[];

    return rows.map(mapJoinedRow);
  }

  async saveCatalystEvents(events: RawCatalystEvent[]): Promise<void> {
    const stmt = this.db.prepare(
      `INSERT INTO catalyst_events (
        id, category, source_type, source_name, source_url, title, summary,
        occurred_at, occurred_at_ms, asset_ids_json, chain, authority_score, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        summary = excluded.summary,
        asset_ids_json = excluded.asset_ids_json,
        authority_score = excluded.authority_score`,
    );

    for (const ev of events) {
      const occurredAtMs = Date.parse(ev.occurredAt);
      stmt.run(
        ev.id,
        ev.category,
        ev.sourceType,
        ev.sourceName,
        ev.sourceUrl ?? null,
        ev.title,
        ev.summary,
        ev.occurredAt,
        Number.isNaN(occurredAtMs) ? Date.now() : occurredAtMs,
        JSON.stringify(ev.assetIds),
        ev.chain ?? null,
        ev.authorityScore,
        ev.metadata ? JSON.stringify(ev.metadata) : null,
      );
    }
  }

  async queryCatalystWindow(
    startMs: number,
    endMs: number,
    assetId?: string,
    chain?: string,
  ): Promise<RawCatalystEvent[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM catalyst_events
         WHERE occurred_at_ms >= ? AND occurred_at_ms <= ?
         ORDER BY occurred_at_ms DESC`,
      )
      .all(startMs, endMs) as unknown as Array<{
      id: string;
      category: RawCatalystEvent["category"];
      source_type: RawCatalystEvent["sourceType"];
      source_name: string;
      source_url: string | null;
      title: string;
      summary: string;
      occurred_at: string;
      asset_ids_json: string;
      chain: string | null;
      authority_score: number;
      metadata_json: string | null;
    }>;

    return rows
      .map((row) => ({
        id: row.id,
        category: row.category,
        sourceType: row.source_type,
        sourceName: row.source_name,
        sourceUrl: row.source_url ?? undefined,
        title: row.title,
        summary: row.summary,
        occurredAt: row.occurred_at,
        assetIds: JSON.parse(row.asset_ids_json) as string[],
        chain: row.chain ?? undefined,
        authorityScore: row.authority_score,
        metadata: row.metadata_json
          ? (JSON.parse(row.metadata_json) as Record<string, unknown>)
          : undefined,
      }))
      .filter((ev) => {
        const matchesAsset =
          !assetId || ev.assetIds.length === 0 || ev.assetIds.includes(assetId);
        const matchesChain =
          !chain || !ev.chain || ev.chain === "global" || ev.chain === chain;
        return matchesAsset || matchesChain;
      });
  }

  async saveOhlcvCandles(
    assetId: string,
    timeframe: VolatilityWindow,
    candles: OhlcvCandle[],
  ): Promise<void> {
    const stmt = this.db.prepare(
      `INSERT INTO ohlcv_candles (
        asset_id, timeframe, timestamp_ms, open, high, low, close, volume
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(asset_id, timeframe, timestamp_ms) DO UPDATE SET
        open = excluded.open,
        high = excluded.high,
        low = excluded.low,
        close = excluded.close,
        volume = excluded.volume`,
    );

    for (const c of candles) {
      stmt.run(
        assetId,
        timeframe,
        c.timestamp,
        c.open,
        c.high,
        c.low,
        c.close,
        c.volume,
      );
    }
  }

  async getOhlcvCandles(
    assetId: string,
    timeframe: VolatilityWindow,
    limit = 200,
  ): Promise<OhlcvCandle[]> {
    const rows = this.db
      .prepare(
        `SELECT timestamp_ms, open, high, low, close, volume
         FROM ohlcv_candles
         WHERE asset_id = ? AND timeframe = ?
         ORDER BY timestamp_ms DESC
         LIMIT ?`,
      )
      .all(assetId, timeframe, limit) as unknown as Array<{
      timestamp_ms: number;
      open: number;
      high: number;
      low: number;
      close: number;
      volume: number;
    }>;

    return rows
      .reverse()
      .map((r) => ({
        timestamp: r.timestamp_ms,
        open: r.open,
        high: r.high,
        low: r.low,
        close: r.close,
        volume: r.volume,
      }));
  }

  async saveMarketSnapshots(snapshots: MarketSnapshot[]): Promise<void> {
    const stmt = this.db.prepare(
      `INSERT INTO market_snapshots (
        asset_id, symbol, price_usd, change_1h_pct, change_24h_pct, change_7d_pct,
        volume_24h_usd, market_cap_usd, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(asset_id) DO UPDATE SET
        price_usd = excluded.price_usd,
        change_1h_pct = excluded.change_1h_pct,
        change_24h_pct = excluded.change_24h_pct,
        change_7d_pct = excluded.change_7d_pct,
        volume_24h_usd = excluded.volume_24h_usd,
        market_cap_usd = excluded.market_cap_usd,
        updated_at = excluded.updated_at`,
    );

    for (const snap of snapshots) {
      stmt.run(
        snap.assetId,
        snap.symbol,
        snap.priceUsd,
        snap.change1hPct ?? null,
        snap.change24hPct,
        snap.change7dPct ?? null,
        snap.volume24hUsd,
        snap.marketCapUsd ?? null,
        snap.updatedAt,
      );
    }
  }

  async listMarketSnapshots(): Promise<MarketSnapshot[]> {
    const rows = this.db
      .prepare(`SELECT * FROM market_snapshots`)
      .all() as unknown as Array<{
      asset_id: string;
      symbol: string;
      price_usd: number;
      change_1h_pct: number | null;
      change_24h_pct: number;
      change_7d_pct: number | null;
      volume_24h_usd: number;
      market_cap_usd: number | null;
      updated_at: string;
    }>;

    return rows.map((r) => ({
      assetId: r.asset_id,
      symbol: r.symbol,
      priceUsd: r.price_usd,
      change1hPct: r.change_1h_pct ?? undefined,
      change24hPct: r.change_24h_pct,
      change7dPct: r.change_7d_pct ?? undefined,
      volume24hUsd: r.volume_24h_usd,
      marketCapUsd: r.market_cap_usd ?? undefined,
      updatedAt: r.updated_at,
    }));
  }

  async saveRwaReferenceClose(entry: {
    assetId: string;
    symbol: string;
    subtype: string;
    closePrice: number;
    sessionLabel: string;
    recordedAt: string;
  }): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO rwa_closes (asset_id, symbol, subtype, close_price, session_label, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(asset_id) DO UPDATE SET
           symbol = excluded.symbol,
           subtype = excluded.subtype,
           close_price = excluded.close_price,
           session_label = excluded.session_label,
           recorded_at = excluded.recorded_at`,
      )
      .run(
        entry.assetId,
        entry.symbol,
        entry.subtype,
        entry.closePrice,
        entry.sessionLabel,
        entry.recordedAt,
      );
  }

  async getRwaReferenceClose(assetId: string): Promise<{
    assetId: string;
    symbol: string;
    subtype: string;
    closePrice: number;
    sessionLabel: string;
    recordedAt: string;
  } | null> {
    const row = this.db
      .prepare(
        `SELECT asset_id, symbol, subtype, close_price, session_label, recorded_at
         FROM rwa_closes WHERE asset_id = ?`,
      )
      .get(assetId) as unknown as
      | {
          asset_id: string;
          symbol: string;
          subtype: string;
          close_price: number;
          session_label: string;
          recorded_at: string;
        }
      | undefined;

    if (!row) return null;
    return {
      assetId: row.asset_id,
      symbol: row.symbol,
      subtype: row.subtype,
      closePrice: row.close_price,
      sessionLabel: row.session_label,
      recordedAt: row.recorded_at,
    };
  }
}

/**
 * SQLite-backed TTL cache compatible with `@cvae/coingecko`'s `CacheAdapter`.
 * Keeps CoinGecko responses cached across API restarts.
 */
export class SqliteCacheAdapter {
  constructor(private readonly db: DatabaseSync) {}

  async get<T>(key: string): Promise<T | null> {
    const row = this.db
      .prepare(
        `SELECT payload_json, expires_at_ms FROM api_cache WHERE cache_key = ?`,
      )
      .get(key) as unknown as
      | { payload_json: string; expires_at_ms: number }
      | undefined;

    if (!row) return null;
    if (Date.now() > row.expires_at_ms) {
      await this.delete(key);
      return null;
    }
    return JSON.parse(row.payload_json) as T;
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO api_cache (cache_key, payload_json, expires_at_ms)
         VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET
           payload_json = excluded.payload_json,
           expires_at_ms = excluded.expires_at_ms`,
      )
      .run(key, JSON.stringify(value), Date.now() + ttlMs);
  }

  async delete(key: string): Promise<void> {
    this.db
      .prepare(`DELETE FROM api_cache WHERE cache_key = ?`)
      .run(key);
  }
}
