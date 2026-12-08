# To-Do Tracker — Crypto & On-Chain RWA Volatility Attribution Engine

**Target Hackathon Deadline:** December 15, 2026 (9-Day Build Window)  
**Track:** Analytics, Data & Media with CoinGecko Data ($27.31k Prize Pool)

---

## Completed Foundation (Day 0 / Scaffold)

- [x] Monorepo initialized with npm workspaces (`package.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`)
- [x] Curated seed datasets created in `data/curated/` (`watchlist.json` with 30 assets, `protocol_upgrades.json`, `structural_milestones.json`)
- [x] `@cvae/shared` created with canonical types, catalyst taxonomy, thresholds, and strict Zod LLM schema
- [x] `@cvae/coingecko` created with typed Analyst API client and TTL cache layer
- [x] `@cvae/db` created with SQLite/PostgreSQL relational schema (`schema.sql`) and repository interface
- [x] `@cvae/engine` created with working Layer A math (Z-score, realized vol, beta-adjusted divergence), Layer B provider scaffolds, Layer C attribution engine + Volatility DNA, and Helius Solana RPC helpers
- [x] `@cvae/api` (Hono), `@cvae/web` (Next.js), `@cvae/extension` (Chrome MV3), and `@cvae/mcp-server` scaffolded
- [x] `README.md`, `details.md`, and `to_do.md` established

---

## Remaining Tasks by 9-Day Execution Plan

### Days 1–2: Data Ingestion, Caching & Quantitative Volatility Detector (P0)
- [x] Run `npm install` across workspaces and verify `npm run typecheck` passes cleanly
- [x] Configure `.env.local` / `.env` loading in `@cvae/api` (`apps/api/src/env.ts`)
- [x] Verify exact CoinGecko IDs for Solana tokenized RWAs (`TSLAx`, `NVDAx`, `SPYx`, `PAXG`, `XAUT`) against CoinGecko `/coins/markets` (`30/30` verified via `npm run verify:watchlist`)
- [x] Implement SQLite persistence adapter (`SqliteAttributionRepository` via Node 22 built-in `node:sqlite`) in `packages/db/src/sqlite.ts`
- [x] Add SQLite-backed `SqliteCacheAdapter` (`packages/db/src/sqlite.ts`) and optional `UpstashRedisCache` (`packages/coingecko/src/cache.ts`)
- [x] Merge CoinGecko `/coins/{id}/market_chart` volume series into `getOhlcCandles()` so 7-day volume MA spikes (`> 3x`) are computed accurately
- [x] Build background polling worker (`VolatilityPoller` in `apps/api/src/services/poller.ts`) running `detectVolatilityAnomaly()` across all 30 curated assets (5m intraday / 60m macro + `POST /api/v1/screener/sync`)
- [x] Add unit tests for `stats.ts`, `detector.ts`, `divergence.ts`, and SQLite persistence/caching (`npm run test`)
- [x] Wire live CoinGecko + SQLite data into `GET /api/v1/screener`, `GET /api/v1/screener/:assetId/volatility`, `GET /api/v1/attributions`, and `GET /api/v1/attributions/:assetId/dna`

### Days 3–4: Catalyst Ingestion Pipelines & LLM Attribution Engine (P0)
- [x] **Category 1 (`NEWS_SHOCK`):** Added entity/ticker matching (`matchEntitiesInText`) in `NewsShockProvider` (CoinGecko News + optional CryptoPanic API + RSS feeds from The Block / Decrypt)
- [x] **Category 2 (`UNSTAKE_PRESSURE`):** Enhanced `UnstakeLiquidityProvider` with live Helius Solana Epoch unstake transition windows + DeFiLlama Unlocks 72h cliff feed
- [x] **Category 3 (`WHALE_EXIT`):** Implemented `WhaleFlowProvider` using CoinGecko Onchain Solana Megafilter pool turnover anomalies (`>4x TVL` & `>$5M` 24h volume)
- [x] **Category 4 (`CHAIN_UPGRADE`):** Added live GitHub Releases fetcher for `anza-xyz/agave` and `firedancer-io/firedancer` in `ProtocolUpgradeProvider`
- [x] **Category 5 (`MACRO_MILESTONE`):** Wired `StructuralMilestoneProvider` into unified `CatalystAggregator` across all 5 categories
- [x] **Layer C LLM Adapter:** Implemented `GeminiLlmAdapter` (`gemini-3.5-flash-lite` JSON structured output) and `OpenAiLlmAdapter` (`gpt-4o-mini` fallback) in `packages/engine/src/layer-c-attribution/llm-adapters.ts`
- [x] **Cross-Asset Decoupling Detector:** Implemented `detectCrossAssetDecouplings()` in `packages/engine/src/layer-c-attribution/decoupling.ts` and wired live `GET /api/v1/attributions/decoupling/radar` + `GET /api/v1/solana/portfolio/:walletAddress`
- [x] **Backfill 90-Day Volatility DNA:** Created `scripts/backfill-dna.ts` (`npm run backfill:dna`) to populate 90-day historical anomalies into SQLite for `SOL`, `BTC`, `ETH`, `JUP`, `ZEC`, `PAXG`, and `TSLAx`

### Days 5–6: Web Dashboard, Annotated Charts & Shareable Media Cards (P0)
- [x] Added institutional dark theme design system (`apps/web/src/app/globals.css`) and typed API client (`apps/web/src/lib/api-client.ts`)
- [x] Built interactive **Screener Table** on `/` (`ScreenerClient.tsx`) with category tabs (`All`, `Solana`, `Major Crypto`, `Tokenized RWAs`, `My Solana Wallet`), search filter, Z-score heatmap pills, catalyst badges, and live `"Sync Live Volatility"` button
- [x] Built **Cross-Asset Decoupling Radar** banner on `/` showing simultaneous narrative winners vs. losers
- [x] Integrated **TradingView Lightweight Charts** (`VolatilityChart.tsx`) on `/assets/[id]` with timeframe switcher (`15m`/`1h`/`4h`/`24h`) and clickable **Catalyst Markers** pinned directly onto anomaly candles + Catalyst Timeline
- [x] Built **90-Day Volatility DNA** stacked horizontal bar & breakdown panel on `/assets/[id]`
- [x] Built **72-Hour Forward Catalyst Risk Radar** UI on `/radar` (`RadarClient.tsx`) with live Solana Epoch countdown progress bar and chain filters
- [x] Built **Solana Wallet Portfolio Catalyst Scanner** tab on `/` supporting Phantom/Solflare connect (`window.solana` / `window.solflare`) or manual address scan wired to `GET /api/v1/solana/portfolio/:walletAddress`
- [x] Built **Shareable "Volatility Story" Card** on `/embed/[eventId]` (`StoryCardClient.tsx`) with 1200×630 HTML5 Canvas **Download PNG** export and copyable `<iframe>` embed snippet
- [x] Built **Major CoinGecko News & Token Impact Explorer** on `/news` (`NewsImpactClient.tsx` + `GET /api/v1/news/impact`) showing multi-page CoinGecko News + Macro RSS, Global Market Cap & DeFi TVL 7d liquidity regime, thematic shock tags (Quantum/ECC/RSA, AI/NVDA, DeFi TVL Drain, Macro), and affected token 24h/7d impacts below every headline
- [x] Fixed SQLite root-path split (`data/cvae.sqlite` vs `apps/api/data/cvae.sqlite`) and upgraded `npm run backfill:dna` to use 90 true daily candles + multi-regime shock thresholds (`>=3.5%` RWA / `>=5%` crypto / 3-day drawdowns)

### Days 7–8: Browser Extension, MCP Server & Alert Webhooks (P1)
- [x] Built loadable Chrome MV3 extension (`apps/extension`, `npm run build --workspace=@cvae/extension` outputs unpacked `apps/extension/dist` ready for `chrome://extensions`)
- [x] Implemented self-contained Shadow DOM `"Why is $TOKEN moving?"` floating pill + expandable catalyst card on CoinGecko, DexScreener, Birdeye, Jupiter, and X (`apps/extension/src/content/overlay.ts`)
- [x] Implemented Chrome MV3 background service worker (`apps/extension/src/background/service-worker.ts`) with 60s attribution caching & context matching
- [x] Built live Chrome Side Panel (`apps/extension/src/sidepanel/index.html` + `main.ts`) displaying live price, Market Cap, 24h/7d %, Z-score, catalyst attribution, 90-day Volatility DNA, and mandatory CoinGecko attribution badge
- [x] Completed live `@cvae/mcp-server` using `@modelcontextprotocol/sdk` (`StdioServerTransport` + `ListTools`/`CallTool` handlers in `apps/mcp-server/src/index.ts` & `handlers.ts`) proxying all 4 tools to `@cvae/api`
- [x] Completed Discord Embed & Telegram Markdown alert dispatcher (`apps/api/src/services/alerts.ts` + `POST /api/v1/webhooks/dispatch` + auto-dispatch in `VolatilityPoller` for $\ge 80\%$ confidence events)

### Day 9: Polish, Compliance & Submission Prep (P0 — Mandatory)
- [ ] Audit every chart, dashboard view, extension side panel, and shareable card for the visible **"Data powered by CoinGecko API"** badge & official CoinGecko logo
- [ ] Security audit: confirm no API keys are committed anywhere in git history and `.env.example` is up to date
- [ ] Deploy API + Web Dashboard (e.g., Vercel for `@cvae/web`, Railway/Fly.io/Render for `@cvae/api`) so judges can test a live URL
- [ ] Verify README setup instructions from a fresh clone
- [ ] Record 3-minute Demo Video (Loom / YouTube) showing:
  1. Live Volatility Attribution Screener & Cross-Asset Decoupling Radar
  2. Clicking a spike on an annotated candle chart to inspect the attributed catalyst + Volatility DNA
  3. Chrome Browser Extension working live on DexScreener / X
  4. Connecting a Solana wallet to scan SPL portfolio catalysts + 72h Solana Epoch Risk Radar
- [ ] Submit project to Superteam Earn before **December 15, 2026**

---

## Recommendations, Accuracy Upgrades & Potential Improvements

Actionable upgrades to maximize attribution accuracy, macro awareness, and hackathon judging impact:

### 1. Attribution Accuracy & Multi-Day Macro Shocks (High Impact)
- **Historical News Archive for 90-Day Backfill:** CoinGecko `/news` returns recent headlines (~last few days), so 30–90 day historical spikes during `backfill:dna` currently fall back to `MARKET_BETA` or `UNATTRIBUTED` unless a historical news/event dataset is indexed. **Upgrade:** Query CryptoPanic historical posts or GDELT / Messari / curated 90-day macro shock registry (e.g., CPI dates, FOMC decisions, major quantum/security headlines, Solana epoch shocks) so 90-day Volatility DNA has rich historical labels across all 5 categories.
- **Derivatives & Liquidation Cascade Signals (CoinGecko `/derivatives` + Open Interest):** Large multi-day crypto drops (>15% TVL/liquidity) are almost always accelerated by perp funding-rate flips and long liquidation cascades. **Upgrade:** Ingest CoinGecko `/derivatives/exchanges` & Hyperliquid/Binance OI changes so Layer B can distinguish *"Quantum FUD sparked selloff, amplified by $X00M perp liquidations"*.
- **Per-Chain & Per-Protocol TVL Contraction Tracking:** Currently DeFiLlama monitors global DeFi TVL (`-5%` 7d threshold). **Upgrade:** Also poll `https://api.llama.fi/v2/historicalChainTvl/Solana` and top Solana protocol TVLs (Jito, Kamino, Jupiter, Raydium, Drift) to isolate Solana-specific liquidity drains from Ethereum/global drains.
- **Gemini Semantic Clustering Across Multi-Page News:** Instead of attributing each spike using only top keyword hits, run a periodic (every 30m) **Gemini Macro Narrative Summarizer** over the last 48h of CoinGecko News to synthesize the top 3 active market narratives (e.g., *"1. Quantum ECC/RSA Cryptographic Threat, 2. NVDA/AI Equity Selloff (-7.8%), 3. DeFi Liquidity Contraction"*) and inject those active narratives into every Layer C attribution prompt.

### 2. RWA / Tokenized Equities Realism (Solana xStocks Edge)
- **US Equity Market-Hours Awareness (NYSE / NASDAQ):** Tokenized stocks (`NVDAx`, `TSLAx`, `SPYx`) trade 24/7 on Solana DEXs, but their biggest price gaps occur at US market open (9:30 AM ET), earnings releases, and Friday close (4:00 PM ET) — with thinner liquidity over weekends. **Upgrade:** Tag weekend vs. US market-hours moves and compute **Tokenized RWA vs. Underlying Equity Basis Spread** (comparing Solana `NVDAx` price vs. CoinGecko traditional equity reference `nvidia`) to detect on-chain depegs or weekend panic pricing.
- **Earnings & Macroeconomic Calendar Feed:** Add earnings dates for NVDA/TSLA/AAPL and US CPI/NFP/FOMC timestamps directly into the 72-Hour Forward Risk Radar.

### 3. Solana-Native & Judging Standouts
- **Live Solana Deactivating Stake Amount (SOL + USD):** Upgrade `UnstakeLiquidityProvider` beyond epoch countdown % to report exact **deactivating SOL stake volume** queued for the upcoming epoch boundary (via Helius stake account RPC or Stakewiz API) so traders know *how many million dollars* of SOL unlock at epoch end.
- **Interactive Chart Marker Click → Drawer Sync:** Wire TradingView Lightweight Charts `subscribeClick` on `/assets/[id]` so clicking a marker directly on a candlestick scrolls to and expands the corresponding attribution card + source links in the Catalyst Timeline.
- **Clean Up Legacy Duplicate DB:** After restarting `npm run dev:api`, you can safely delete the old unused `apps/api/data/cvae.sqlite*` files (now that both scripts and API use the unified root `data/cvae.sqlite`).

