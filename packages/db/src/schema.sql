-- Crypto & On-Chain RWA Volatility Attribution Engine
-- Relational schema compatible with SQLite (local/hackathon) and PostgreSQL (Supabase)

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('solana_token', 'major_crypto', 'tokenized_rwa')),
  sector TEXT NOT NULL,
  chain TEXT NOT NULL,
  coingecko_id TEXT NOT NULL,
  solana_mint TEXT,
  rwa_underlying TEXT,
  benchmark_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ohlcv_candles (
  asset_id TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  timestamp_ms INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (asset_id, timeframe, timestamp_ms)
);

CREATE TABLE IF NOT EXISTS anomaly_events (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  window_label TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  timestamp_ms INTEGER NOT NULL,
  direction TEXT NOT NULL,
  price_usd REAL NOT NULL,
  return_pct REAL NOT NULL,
  z_score REAL NOT NULL,
  realized_volatility_pct REAL NOT NULL,
  volume_ratio_7d REAL NOT NULL,
  severity TEXT NOT NULL,
  trigger_reason TEXT NOT NULL,
  benchmark_id TEXT NOT NULL,
  residual_return_pct REAL NOT NULL,
  residual_z_score REAL NOT NULL,
  is_idiosyncratic INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_anomalies_asset_time
  ON anomaly_events (asset_id, timestamp_ms DESC);

CREATE TABLE IF NOT EXISTS catalyst_events (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  occurred_at_ms INTEGER NOT NULL,
  asset_ids_json TEXT NOT NULL,
  chain TEXT,
  authority_score REAL NOT NULL DEFAULT 0.5,
  metadata_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_catalysts_time
  ON catalyst_events (occurred_at_ms DESC);

CREATE TABLE IF NOT EXISTS attributions (
  event_id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  primary_catalyst_tag TEXT NOT NULL,
  secondary_tags_json TEXT NOT NULL,
  confidence_score INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  is_market_beta INTEGER NOT NULL DEFAULT 0,
  sources_json TEXT NOT NULL,
  model_used TEXT NOT NULL,
  attributed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attributions_asset
  ON attributions (asset_id, attributed_at DESC);

CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS market_snapshots (
  asset_id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  price_usd REAL NOT NULL,
  change_1h_pct REAL,
  change_24h_pct REAL NOT NULL,
  change_7d_pct REAL,
  volume_24h_usd REAL NOT NULL,
  market_cap_usd REAL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rwa_closes (
  asset_id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  subtype TEXT NOT NULL,
  close_price REAL NOT NULL,
  session_label TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);
