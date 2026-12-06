# Project Details — Crypto & On-Chain RWA Volatility Attribution Engine

> Detailed technical and product specification derived from [`crypto_volatility_attribution_engine_blueprint.md`](./crypto_volatility_attribution_engine_blueprint.md).

---

## 1. Hackathon Context & Track Positioning

- **Event:** Long Tail: A CoinGecko API Hackathon on Solana (Superteam Earn)
- **Target Deadline:** December 15, 2026 (9-Day Build Window)
- **Selected Track:** **Analytics, Data & Media with CoinGecko Data** ($27.31k Prize Pool)
- **Core Value Proposition:** Show **what the numbers mean**, not just raw price moves. Detect statistically abnormal volatility across Solana tokens, major crypto assets, and Solana tokenized RWAs (stocks, ETFs, commodities), then pair each spike with a grounded, categorized root cause across a Web Dashboard, Chrome Extension, Shareable Media Cards, and MCP Server for AI Agents.

---

## 2. System Architecture (Three Decoupled Layers)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         DATA SOURCES & FEEDS                                 │
│  CoinGecko Analyst API (OHLCV, Onchain Megafilter, RWA, Treasuries, News)    │
│  Helius Solana RPC (Epoch Unstakes, Whale Flows, SPL Balances)               │
│  CryptoPanic / RSS  |  DeFiLlama Unlocks  |  GitHub Releases  |  Curated JSON│
└────────────────────────────────────┬─────────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER A: Quantitative Volatility Detection (@cvae/engine/layer-a-volatility) │
│  • Rolling realized volatility (σ) & Z-score over 15m, 1h, 4h, 24h windows   │
│  • Anomaly trigger: |Z_t| > 2.5 OR Volume > 3x 7-day moving average          │
│  • Beta-adjusted cross-asset divergence (vs BTC/SOL or SPYx/PAXG)            │
└────────────────────────────────────┬─────────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER B: Catalyst Taxonomy & Ingestion (@cvae/engine/layer-b-catalysts)      │
│  1. NEWS_SHOCK       2. UNSTAKE_PRESSURE   3. WHALE_EXIT                     │
│  4. CHAIN_UPGRADE    5. MACRO_MILESTONE                                      │
└────────────────────────────────────┬─────────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER C: Grounded Attribution Engine (@cvae/engine/layer-c-attribution)      │
│  • Queries candidate Layer B events in [T - 2 hours, T + 30 minutes]         │
│  • Beta-filter guard (prevents blaming random news for BTC-wide moves)       │
│  • Fast LLM (Gemini 2.5 Flash / GPT-4o-mini) with strict Zod JSON schema     │
│  • Outputs primary tag, confidence (0–100%), 1-sentence reason & links       │
│  • Aggregates 90-day Volatility DNA & Cross-Asset Decoupling narratives      │
└────────────────────────────────────┬─────────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ API-FIRST DELIVERY SURFACES                                                  │
│  • @cvae/api (Hono REST API + Discord/Telegram >80% alert webhooks)          │
│  • @cvae/web (Next.js Screener, Lightweight Charts, Risk Radar, PNG Cards)   │
│  • @cvae/extension (Chrome Side Panel + DexScreener/Birdeye/Jupiter/X UI)    │
│  • @cvae/mcp-server (MCP tools for Claude Desktop, Cursor & Solana Agents)   │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Monorepo Workspace Breakdown

| Package / App | Path | Responsibility |
| :--- | :--- | :--- |
| **`@cvae/shared`** | `packages/shared/` | Canonical TypeScript interfaces (`WatchlistAsset`, `AnomalyEvent`, `RawCatalystEvent`, `AttributionResult`, `VolatilityDnaProfile`), catalyst taxonomy metadata, thresholds, and Zod LLM output schema. |
| **`@cvae/coingecko`** | `packages/coingecko/` | Typed CoinGecko Analyst API client (`x-cg-pro-api-key` / demo fallback) + TTL cache layer (`60s` live markets, `5m` intraday OHLCV, `60m` historical OHLCV, `2m` Solana pools) to stay safely under 500 RPM. |
| **`@cvae/db`** | `packages/db/` | SQLite/PostgreSQL-compatible relational schema (`schema.sql`) and repository interfaces (`AttributionRepository` + `InMemoryAttributionRepository`). |
| **`@cvae/engine`** | `packages/engine/` | Quantitative math (Layer A), 5 catalyst ingestion providers (Layer B), grounded attribution & Volatility DNA (Layer C), and Helius Solana RPC helpers (epoch countdown + SPL wallet scanner). |
| **`@cvae/api`** | `apps/api/` | Hono REST server exposing `/api/v1/screener`, `/api/v1/attributions`, `/api/v1/radar`, `/api/v1/solana`, and `/api/v1/webhooks`. |
| **`@cvae/web`** | `apps/web/` | Next.js App Router institutional-style dashboard with Screener, Asset Deep Dive (TradingView Lightweight Charts), 72h Risk Radar, and Embed/Shareable Story Card view. |
| **`@cvae/extension`** | `apps/extension/` | Manifest V3 Chrome Extension with cashtag/mint detector (`$SOL`, `$ZEC`, `$TSLAx`), content script overlay, background worker, and Side Panel UI. |
| **`@cvae/mcp-server`** | `apps/mcp-server/` | Model Context Protocol (MCP) server exposing attribution and risk radar tools to AI agents. |
| **Curated Datasets** | `data/curated/` | `watchlist.json` (30 curated assets), `protocol_upgrades.json` (Alpenglow/Firedancer/Agave), and `structural_milestones.json` (FOMC, PQC watch, tokenomics milestones). |

---

## 4. Layer A — Quantitative Volatility Formulas & Thresholds

Implemented in `packages/engine/src/layer-a-volatility/`:

1. **Percentage Returns:**
   - $r_t = \frac{\text{close}_t - \text{close}_{t-1}}{\text{close}_{t-1}} \times 100$
2. **Rolling Z-Score (`15m`, `1h`, `4h`, `24h` windows):**
   - $Z_t = \frac{r_t - \mu_{\text{rolling}}}{\sigma_{\text{rolling}}}$
3. **Anomaly Trigger Conditions:**
   - $|Z_t| > 2.5$ **OR** $\text{Volume}_t > 3.0 \times \text{MA}_{7\text{d}}(\text{Volume})$
   - Severity levels: `moderate` ($|Z| > 2.5$), `high` ($|Z| \ge 3.2$ or volume $\ge 4.5\times$), `extreme` ($|Z| \ge 4.0$ or volume $\ge 6\times$).
4. **Beta-Adjusted Cross-Asset Divergence:**
   - Estimates rolling beta $\beta = \frac{\text{Cov}(r_{\text{asset}}, r_{\text{benchmark}})}{\text{Var}(r_{\text{benchmark}})}$ clamped to $[-3, 4]$.
   - Computes residual return $\epsilon_t = r_t - \beta \cdot r_{\text{benchmark}, t}$ and residual Z-score $Z_{\epsilon, t}$.
   - Flags `isIdiosyncratic = true` only when $|Z_{\epsilon, t}| \ge 2.0$. Otherwise prevents attributing a market-wide move to unrelated minor news.

---

## 5. Layer B — Catalyst Taxonomy & Sources

| Tag | Display Name | Primary Automated Data Sources |
| :--- | :--- | :--- |
| `NEWS_SHOCK` | News & Macro Shock | CoinGecko News / AI Coin Insights, CryptoPanic API, curated RSS feeds (The Block, Decrypt) |
| `UNSTAKE_PRESSURE` | Unstake & Liquidity Exit | Helius Solana RPC (`getEpochInfo` & stake deactivation queues), DeFiLlama Unlocks API, CoinGecko DEX Pool liquidity |
| `WHALE_EXIT` | Institutional & Whale Flow | CoinGecko Public Treasuries & Wallet PnL/Trades, Helius whale swap/transfer alerts |
| `CHAIN_UPGRADE` | Chain & Protocol Upgrade | GitHub Releases API (`anza-xyz/agave`, `firedancer-io/firedancer`), `data/curated/protocol_upgrades.json` |
| `MACRO_MILESTONE` | Structural Chain Milestone | `data/curated/structural_milestones.json`, CoinGecko Coin Details / Status Updates |
| `MARKET_BETA` | Market Beta / Macro Correlation | Deterministic Layer A beta filter (`isIdiosyncratic === false`) |
| `UNATTRIBUTED` | Unattributed / Technical Flow | Explicit anti-hallucination fallback when no verified catalyst exists in `[T - 2h, T + 30m]` |

---

## 6. Layer C — Grounded Attribution & Anti-Hallucination Design

1. **Candidate Window Query:** Retrieves Layer B events in `[T - 2 hours, T + 30 minutes]` matching the asset, its chain, or global macro scope, ranked by time proximity (45%), source authority (35%), and direct asset specificity (35% vs 10% chain-wide).
2. **Beta Guard:** If `divergence.isIdiosyncratic === false` and no direct asset-specific catalyst exists, immediately assigns `MARKET_BETA`.
3. **Empty Window Guard:** If no candidate events exist, assigns `UNATTRIBUTED` (`confidenceScore = 35`) rather than forcing an explanation.
4. **Strict Structured Output (`LlmAttributionOutputSchema`):** Validates `primaryCatalystTag`, `secondaryTags`, `confidenceScore` (0–100 integer), `explanation` (12–320 chars, single grounded sentence), and `supportingEventIds` (mapped back to real source URLs).
5. **Deterministic Fallback:** If no LLM key is configured or the LLM call fails, falls back gracefully to the ranked heuristic attributor so the pipeline never crashes during a demo.

---

## 7. Curated 30-Asset Universe ("Deep, Not Wide")

Defined in `data/curated/watchlist.json`:

- **20 Solana Ecosystem Tokens:** `SOL`, `JUP`, `JTO`, `RAY`, `PYTH`, `HNT`, `RENDER`, `BONK`, `WIF`, `DRIFT`, `KMNO`, `ORCA`, `W`, `POPCAT`, `GRASS`, `PENGU`, `MSOL`, `JITOSOL`, `CLOUD`, `MPLX` (benchmarked against `SOL`, with `SOL` benchmarked against `BTC`).
- **5 Major Crypto Assets:** `BTC`, `ETH`, `ZEC`, `HYPE`, `SUI` (benchmarked against `BTC`).
- **5 Tokenized Stocks, ETFs & Commodities (RWAs):** `TSLAx`, `NVDAx`, `SPYx` (benchmarked against `SPYx`), `PAXG`, `XAUT` (benchmarked against `PAXG`).

---

## 8. Standout Features & Solana-Native Differentiators

1. **Volatility DNA (90-Day Catalyst Fingerprinting):** Aggregates historical significant moves ($>5\%$) per asset into percentage shares by catalyst category (implemented in `packages/engine/src/layer-c-attribution/dna.ts`).
2. **Cross-Asset Decoupling Radar:** Highlights narrative rotations where a single shock creates simultaneous winners and losers across Crypto, Privacy Coins (`ZEC`), and Solana Tokenized RWAs (`PAXG`, `TSLAx`, `SPYx`).
3. **72-Hour Forward Catalyst Risk Radar:** Combines live Solana Epoch boundary countdowns (via Helius RPC) with scheduled upgrades (Alpenglow/Firedancer), token unlocks, and FOMC macro dates.
4. **Solana Wallet Portfolio Catalyst Scanner:** Connects a user's Solana wallet (`@solana/wallet-adapter-react` + Helius `getTokenAccountsByOwner`) to show why *their own* SPL tokens moved today and what risks are coming in the next 72 hours.
5. **Shareable "Volatility Story" Cards & Embeds:** Dedicated `/embed/:eventId` route with PNG download and `<iframe>` embed support for X/newsletters.

---

## 9. REST API Contract (`@cvae/api`)

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /health` | Service health check + CoinGecko attribution notice |
| `GET /api/v1/screener?category=...` | Curated watchlist screener filtered by `solana_token`, `major_crypto`, or `tokenized_rwa` |
| `GET /api/v1/screener/:assetId/volatility?window=1h` | OHLCV candles, rolling Z-scores, and anomaly markers for charting |
| `GET /api/v1/attributions?tag=...&minConfidence=...` | Recent volatility anomalies paired with Layer C attributions |
| `GET /api/v1/attributions/:assetId/dna?days=90` | Historical Volatility DNA breakdown for an asset |
| `GET /api/v1/attributions/decoupling/radar` | Cross-Asset Decoupling Radar (narrative winners & losers) |
| `GET /api/v1/radar/upcoming` | Forward-looking 72h Risk Radar (Solana Epoch + Upgrades + Milestones) |
| `GET /api/v1/solana/portfolio/:walletAddress` | SPL wallet holdings scan with active catalysts & upcoming risk counts |
| `POST /api/v1/webhooks/dispatch` | Dispatches high-confidence ($\ge 80\%$) attribution alerts to Discord/Telegram |

---

## 10. MCP Server Tools (`@cvae/mcp-server`)

| Tool Name | Arguments | Purpose |
| :--- | :--- | :--- |
| `get_volatility_catalysts` | `token_address`, `timeframe` (`15m`/`1h`/`4h`/`24h`) | Fetch current volatility anomalies and grounded root causes |
| `get_upcoming_unstake_risks` | `chain` (default `"solana"`) | Query upcoming Solana epoch unstake windows, unlocks, and upgrades |
| `get_volatility_dna` | `asset_id`, `days` (default `90`) | Inspect an asset's historical catalyst distribution |
| `scan_solana_wallet_catalysts` | `wallet_address` | Scan a Solana wallet's SPL holdings for active and upcoming volatility risks |

---

## 11. Mandatory Hackathon Compliance Requirements

- Display **"Data powered by CoinGecko API"** attribution clearly on every chart, dashboard header/footer, extension side panel, and shareable PNG card.
- Never commit API keys or `.env` files; maintain a complete `.env.example`.
- Document **"How CoinGecko API is Used"** and **"How Solana is Used"** prominently in `README.md`.
- Record a 3-minute demo video covering: (1) Live screener, (2) Clicking a spike to inspect the attributed catalyst + Volatility DNA, (3) Browser extension overlay on DexScreener/X, and (4) Connecting a Solana wallet to scan portfolio catalysts.
