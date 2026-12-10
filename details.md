# SolVision — Project Details

> **Don't just see *that* a token moved—immediately know *why* it moved.**

Built for **Long Tail: A CoinGecko API Hackathon on Solana** (Track: *Analytics, Data & Media with CoinGecko Data*).

- **Live Web App:** https://solvision-web.vercel.app/
- **Live REST API:** https://sol-vision.onrender.com
- **Data Attribution:** Data powered by CoinGecko API

---

## 1. Overview & Problem Solved

Traders, analysts, and AI agents can see a token jump or drop 8% in seconds, yet waste valuable time digging through charts, X threads, GitHub releases, and Solana explorers to figure out whether the move is real news, an epoch unstake, a protocol upgrade, or simple Bitcoin beta.

**SolVision** solves this by monitoring a focused 30-asset universe—**20 Solana ecosystem tokens**, **5 major crypto assets**, and **5 Solana tokenized stocks, ETFs, and commodities (RWAs)**—detecting statistically abnormal price and volume regimes, and automatically pairing each move with a verified, categorized root cause.

---

## 2. The Four SolVision Products

SolVision delivers the same real-time attribution engine across four purpose-built surfaces:

### 2.1 Web App (`https://solvision-web.vercel.app/`)
A responsive, dark-glass terminal built for desktop and mobile screening:
- **Products Landing Page (`/`):** Interactive IDE-style product showcase for all four SolVision surfaces, live CLI emulators, thesis overview, and quick jumps into every tool.
- **Live Volatility Screener (`/screener`):** All 30 curated assets sorted by Market Cap by default, with clickable header sorting (`Market Cap`, `1h`, `24h`, `7d`, `Vol Z-Score`), category filters (`All`, `Solana`, `Tokenized RWAs`, `My Assets`), an on-click **Recent News & Narrative Carousel**, and parallel top-right **Solana Wallet Connect / Disconnect** syncing with **My Assets**.
- **Asset Deep Dive (`/assets/[id]`):** Live token search bar, TradingView Lightweight Charts across `1h`, `4h`, `24h`, `7d`, `1m`, `3m`, `1y`, and `Max`, pinned catalyst markers, deduplicated Catalyst Timeline, and **90-Day Volatility DNA** breakdown.
- **News & Catalyst Hub (`/news`):** Global market cap and DeFi TVL regime strip plus deduplicated news across all 5 catalyst categories with affected token price cards shown directly underneath every story.
- **72-Hour Risk Radar (`/radar`) & Shareable Cards (`/embed/[eventId]`):** Live Solana epoch unstake countdown, upcoming protocol upgrades and macro milestones, plus 1200×630 PNG exportable story cards.
- **Interactive API & MCP Reference (`/api-reference`):** CoinGecko-style 3-column live documentation split into REST API and MCP Server sections, complete with a dynamic `ink-web` CLI Result console and natural-language MCP prompt playground.

### 2.2 Chrome Extension (Compact MV3 Popup)
A lightweight 400px Manifest V3 browser popup designed to stay out of the way while browsing trading venues:
- **Per-Asset Interactive Price Charts:** Renders a clean SVG price chart for every asset with `24H`, `7D`, `1M`, and `1Y` timeframe switches alongside High/Low range, Market Cap, and `1h`/`24h`/`7d` returns.
- **Instant Screening & News:** Category pills (`All`, `Solana`, `Major`, `RWA`), live symbol search, catalyst attribution summary, 90-day Volatility DNA, and a dedicated deduplicated News tab.
- **Floating Page Overlays:** Automatically detects cashtags (`$SOL`, `$ZEC`, `$NVDAx`) and Solana mint addresses on CoinGecko, DexScreener, Birdeye, Jupiter, and X, showing a non-intrusive `"Why is $TOKEN moving?"` pill linked directly to the live web app.
- **Live API Ready:** Defaults to `https://sol-vision.onrender.com` with an in-popup settings toggle to switch API endpoints anytime.

### 2.3 REST API (`https://sol-vision.onrender.com`)
A fast, cached Hono HTTP API that powers the web dashboard, Chrome extension, MCP server, and third-party consumers:
- **Public Read Endpoints:** Health telemetry, curated screener snapshots, multi-timeframe OHLCV + rolling volatility stats, deduplicated news with token impact, 90-day Volatility DNA profiles, cross-asset decoupling radar, 72-hour upcoming risks, and Helius Solana wallet scans.
- **Production Safeguards:** Per-IP sliding-window rate limiting (`90 RPM`), CORS origin allow-listing, multi-tier CoinGecko/news caching so public traffic never wastes upstream credits, single-flight cold-start hydration, and `SYNC_SECRET` protection on manual sync and webhook dispatch routes.
- **Alert Webhooks:** Formatted Discord Embed and Telegram Markdown alert payloads for high-confidence ($\ge 80\%$) attributions.

### 2.4 MCP Server (Model Context Protocol for AI Agents)
A native stdio MCP server allowing Claude Desktop, Cursor, and autonomous Solana agents to query SolVision's attribution engine directly:
- **`why_is_asset_moving`:** Returns current volatility stats, Z-score, and grounded catalyst explanation for any tracked asset.
- **`get_volatility_dna`:** Exposes 90-day historical `>5%` (`>3.5%` RWA) catalyst shares so agents understand what normally moves an asset.
- **`get_upcoming_risks`:** Surfaces scheduled 72-hour Solana epoch unstakes, upgrades, and macro milestones for proactive hedging.
- **`scan_solana_wallet`:** Audits a Solana wallet's SPL balances via Helius RPC for active catalyst shocks and upcoming risks.

---

## 3. How the Three-Layer Engine Works

1. **Layer A — Quantitative Volatility Detection:**
   Computes percentage returns, rolling realized volatility, return Z-scores ($|Z_t| > 2.5$), volume spikes ($> 3\times$ 7-day average), asset-class shock thresholds ($\ge 5\%$ crypto, $\ge 3.5\%$ tokenized RWAs), and **beta-adjusted divergence** against BTC, SOL, SPYx, or PAXG to separate genuine idiosyncratic moves from broad market beta.
2. **Layer B — 5-Category Catalyst Ingestion & Semantic Deduplication:**
   Pulls live signals across five categories—**News & Macro Shocks** (CoinGecko News + macro RSS with thematic matchers for Quantum/ECC/RSA, AI/Equities, Rates, and DeFi TVL), **Unstake & Liquidity Exits** (Helius Solana Epoch info + DeFiLlama TVL/unlocks), **Whale & Institutional Flows** (CoinGecko Solana DEX pools + public treasuries), **Chain & Protocol Upgrades** (Agave/Firedancer GitHub releases + Alpenglow calendar), and **Upcoming News & Upgrades**. Overlapping headlines and canonical URLs are semantically deduplicated before storage.
3. **Layer C — Grounded Attribution & Anti-Hallucination Guards:**
   Matches anomalies against catalysts inside an adaptive event window and calls **Gemini (`gemini-3.5-flash-lite`)** with strict schema validation. If a move tracks broad beta without asset-specific news, it is deterministically labeled `MARKET_BETA`; if no verified catalyst exists, it returns `UNATTRIBUTED` rather than inventing a narrative. Repeated attributions for the same story/asset/direction are collapsed automatically.

---

## 4. Curated 30-Asset Universe

- **20 Solana Tokens:** `SOL`, `JUP`, `JTO`, `RAY`, `PYTH`, `HNT`, `RENDER`, `BONK`, `WIF`, `DRIFT`, `KMNO`, `ORCA`, `W`, `POPCAT`, `GRASS`, `PENGU`, `MSOL`, `JITOSOL`, `CLOUD`, `MPLX`
- **5 Major Crypto Assets:** `BTC`, `ETH`, `ZEC`, `HYPE`, `SUI`
- **5 Solana Tokenized RWAs:** `NVDAx`, `TSLAx`, `SPYx`, `PAXG`, `XAUT`

---

## 5. CoinGecko API & Solana Integration Summary

- **CoinGecko API:** Supplies all 30 live market snapshots (`1h`/`24h`/`7d`, market cap, volume), multi-timeframe OHLCV and daily historical series for charts and 90-day DNA backfills, global market regime stats, Solana DEX pool whale turnover, public treasury context, and crypto news—protected by persistent SQLite TTL caching to stay well below rate limits.
- **Solana Ecosystem:** Native Solana token and tokenized stock/gold coverage, live **Helius RPC** epoch boundary unstake tracking, Solana validator release monitoring (Agave, Firedancer, Alpenglow), and one-click Phantom/Solflare wallet scanning via Helius SPL balance lookups.

---

## 6. Deployment & Security Highlights

- **Frontend:** Deployed on **Vercel** (`https://solvision-web.vercel.app/`) with zero private keys in the browser bundle.
- **Backend:** Deployed on **Render** (`https://sol-vision.onrender.com`) using Node 22 SQLite (WAL mode + busy timeout) and server-side secret isolation for CoinGecko, Helius, and Gemini keys.
- **Public Quota Protection:** Read endpoints never trigger LLM calls; upstream feeds are cached (`60s`–`60m`), per-IP rate limited (`90 RPM`), and guarded by `ALLOWED_ORIGINS` and `SYNC_SECRET`.
