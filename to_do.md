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
- [ ] Verify exact CoinGecko IDs for Solana tokenized RWAs (`TSLAx`, `NVDAx`, `SPYx`, `PAXG`, `XAUT`) against CoinGecko `/search` or `/coins/list` & RWA endpoints and update `data/curated/watchlist.json`
- [x] Implement SQLite persistence adapter (`SqliteAttributionRepository` via Node 22 built-in `node:sqlite`) in `packages/db/src/sqlite.ts`
- [x] Add SQLite-backed `SqliteCacheAdapter` (`packages/db/src/sqlite.ts`) and optional `UpstashRedisCache` (`packages/coingecko/src/cache.ts`)
- [x] Merge CoinGecko `/coins/{id}/market_chart` volume series into `getOhlcCandles()` so 7-day volume MA spikes (`> 3x`) are computed accurately
- [x] Build background polling worker (`VolatilityPoller` in `apps/api/src/services/poller.ts`) running `detectVolatilityAnomaly()` across all 30 curated assets (5m intraday / 60m macro + `POST /api/v1/screener/sync`)
- [x] Add unit tests for `stats.ts`, `detector.ts`, `divergence.ts`, and SQLite persistence/caching (`npm run test`)
- [x] Wire live CoinGecko + SQLite data into `GET /api/v1/screener`, `GET /api/v1/screener/:assetId/volatility`, `GET /api/v1/attributions`, and `GET /api/v1/attributions/:assetId/dna`

### Days 3–4: Catalyst Ingestion Pipelines & LLM Attribution Engine (P0)
- [ ] **Category 1 (`NEWS_SHOCK`):** Add entity/ticker matching in `NewsShockProvider` (CoinGecko News + CryptoPanic API + RSS feeds from The Block / Decrypt)
- [ ] **Category 2 (`UNSTAKE_PRESSURE`):** Enhance `UnstakeLiquidityProvider` with Solana stake deactivation volume query (Helius RPC / Stakewiz / Solana Compass), DeFiLlama Unlocks API, and CoinGecko Solana DEX Pool TVL drops
- [ ] **Category 3 (`WHALE_EXIT`):** Implement `WhaleFlowProvider` using CoinGecko Public Treasuries diffs, CoinGecko Wallet PnL/Trades, and Helius enhanced whale swap/transfer polling
- [ ] **Category 4 (`CHAIN_UPGRADE`):** Add live GitHub Releases fetcher for `anza-xyz/agave` and `firedancer-io/firedancer` in `ProtocolUpgradeProvider`
- [ ] **Category 5 (`MACRO_MILESTONE`):** Keep `data/curated/structural_milestones.json` updated with upcoming Dec 2026 macro/tokenomics dates + CoinGecko coin status updates
- [ ] **Layer C LLM Adapter:** Implement `GeminiLlmAdapter` (`gemini-2.5-flash` with JSON structured outputs) and `OpenAiLlmAdapter` (`gpt-4o-mini` fallback) in `packages/engine/src/layer-c-attribution/`
- [ ] **Cross-Asset Decoupling Detector:** Build grouping logic that detects opposite-direction anomalies within the same window (e.g., BTC/ETH down vs ZEC/PAXG up) and serves `/api/v1/attributions/decoupling/radar`
- [ ] **Backfill 90-Day Volatility DNA:** Run a one-time historical backfill script on major watchlist assets (`SOL`, `BTC`, `ETH`, `JUP`, `ZEC`, `PAXG`) so `/api/v1/attributions/:assetId/dna` renders rich real data

### Days 5–6: Web Dashboard, Annotated Charts & Shareable Media Cards (P0)
- [ ] Add Tailwind CSS + institutional dark theme styling (`shadcn/ui` components or lightweight custom primitives) in `apps/web`
- [ ] Build interactive **Screener Table** on `/` with category tabs (`All`, `Solana`, `Major Crypto`, `Tokenized RWAs`), Z-score heatmap badges, 24h volume ratio, primary catalyst pill, and confidence meter
- [ ] Build **Cross-Asset Decoupling Radar** widget on `/` showing narrative winners vs. losers
- [ ] Integrate **TradingView Lightweight Charts** on `/assets/[id]` with clickable **Catalyst Markers/Pins** directly on anomaly candles + side drawer showing source links & grounded 1-sentence explanation
- [ ] Build **Volatility DNA** visual bar/donut breakdown chart on `/assets/[id]`
- [ ] Build **72-Hour Forward Catalyst Risk Radar** UI on `/radar` with live Solana Epoch countdown progress bar
- [ ] Integrate `@solana/wallet-adapter-react` (Phantom / Solflare) + `"Scan My Solana Wallet"` view wired to `GET /api/v1/solana/portfolio/:walletAddress`
- [ ] Build **Shareable "Volatility Story" Card** on `/embed/[eventId]` with PNG export (`html-to-image` or `@vercel/og`) and copyable `<iframe>` snippet

### Days 7–8: Browser Extension, MCP Server & Alert Webhooks (P1)
- [ ] Configure **WXT** (or Vite + CRXJS) build pipeline for `apps/extension` so the extension loads cleanly in Chrome (`chrome://extensions`)
- [ ] Implement Shadow DOM `"Why is it moving?"` pill injection on DexScreener, Birdeye, Jupiter, and CoinGecko token pages
- [ ] Implement cashtag (`$SOL`, `$ZEC`, `$TSLAx`) hover tooltip on X (`x.com` / `twitter.com`)
- [ ] Wire Chrome Side Panel (`apps/extension/src/sidepanel/`) to display live catalyst timeline, Z-score, Volatility DNA, and CoinGecko attribution badge
- [ ] Complete `@cvae/mcp-server` using `@modelcontextprotocol/sdk` (`StdioServerTransport`) wiring all 4 tools to `@cvae/api`, and test locally in Claude Desktop / Cursor
- [ ] Complete Telegram & Discord alert formatting and delivery in `apps/api/src/routes/webhooks.ts` for $\ge 80\%$ confidence events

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
