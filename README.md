# SolVision — Crypto & On-Chain RWA Volatility Attribution Engine

> **Don't just see *that* a token moved—immediately know *why* it moved.**

Built for **Long Tail: A CoinGecko API Hackathon on Solana** (Track: *Analytics, Data & Media with CoinGecko Data*).

- **Live Web App:** https://solvision-web.vercel.app/
- **Live API:** https://sol-vision.onrender.com/health
- **Interactive API & MCP Reference:** https://solvision-web.vercel.app/api-reference
- *Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## What is SolVision?

**SolVision** monitors **30 curated assets** (20 Solana ecosystem tokens, 5 major crypto assets, and 5 Solana tokenized stocks/ETFs/commodities), detects abnormal price and volume regimes, and pairs each move with a **grounded, categorized root cause**—across four products:

1. **Web App (`https://solvision-web.vercel.app/`):** Main product showcase (`/`), sortable Market Cap & Volatility Screener (`/screener`), TradingView Deep Dive charts (`1h`–`Max`) with 90-Day Volatility DNA (`/assets/solana`), 5-category deduplicated News & Token Impact Hub (`/news`), 72h Solana Risk Radar (`/radar`), Shareable PNG Story Cards (`/embed/[eventId]`), and Interactive API & MCP Reference (`/api-reference`).
2. **Chrome MV3 Extension:** Compact 400px popup with per-asset SVG price charts (`24H`/`7D`/`1M`/`1Y`), category/search filters, live catalyst news, and floating `"Why is $TOKEN moving?"` overlays on CoinGecko, DexScreener, Birdeye, Jupiter, and X.
3. **REST API (`https://sol-vision.onrender.com`):** Cached, rate-limited Hono JSON endpoints for volatility stats, deduplicated catalysts, 90-day DNA, Solana wallet scans, and Discord/Telegram alert webhooks.
4. **MCP Server:** Native `@modelcontextprotocol/sdk` stdio server giving Claude Desktop, Cursor, and AI agents 4 live tools (`why_is_asset_moving`, `get_volatility_dna`, `get_upcoming_risks`, `scan_solana_wallet`).

---

## Screenshots & UI Previews

### 1. Live Screener, Header Dropdown & Narrative Carousel
![SolVision Screener and Recent News Narrative Carousel](./docs/screenshots/screener-and-carousel.svg)

### 2. Asset Deep Dive (`1h`–`Max` Chart + Catalyst Pins + 90-Day Volatility DNA)
![SolVision Asset Deep Dive and Volatility DNA](./docs/screenshots/asset-deep-dive-dna.svg)

### 3. 5-Category News Hub & 72h Solana Epoch Risk Radar
![SolVision News Hub and 72h Solana Risk Radar](./docs/screenshots/news-hub-and-radar.svg)

---

## How CoinGecko API is Used

The CoinGecko Pro/Analyst API powers market pricing, historical charting, and on-chain context across every SolVision surface (wrapped with persistent SQLite TTL caching so public traffic stays well below rate limits):

- **Live Screener & Multi-Horizon Returns (`/coins/markets`):** Fetches USD price, Market Cap, 24h volume, and `1h`, `24h`, and `7d` performance for all 30 assets, including Solana tokenized RWAs (`NVDAx`, `TSLAx`, `SPYx`, `PAXG`, `XAUT`).
- **Multi-Timeframe Charts & Volatility Detection (`/coins/{id}/ohlc` & `/coins/{id}/market_chart`):** Feeds intraday candles (`1h`–`24h`), 4-hour series (`7d`/`1m`), and daily history (`3m`/`1y`/`Max`) for Z-score anomaly detection, 90-day Volatility DNA backfills, TradingView charts, and Chrome popup price charts.
- **Global Market Regime (`/global`):** Displays total crypto market cap, 24h shift, and spot volume on the News Hub.
- **Solana DEX Whale Flows & On-Demand Long-Tail Mint Lookups (`/onchain/pools/megafilter` & `/onchain/networks/solana/tokens/{mint}`):** Detects Solana DEX volume-to-TVL spikes for `WHALE_EXIT` attribution and enables live 10-minute SWR analysis for **any** arbitrary Solana SPL mint via `GET /api/v1/analyze/solana/:mint` (strict 10 RPM limit; Gemini invoked only when $|Z_t| > 2.5$).
- **Treasuries & News (`/companies/public_treasury/{coin_id}` & `/news`):** Provides institutional treasury context and breaking news combined with thematic RSS feeds and semantic deduplication.
- **Derived Analytics Compliance (`X-Data-Source`):** SolVision's REST API serves **derived volatility analytics** (`z_score`, `realized_vol`, `beta_residual`, `is_anomaly`, `attributed_catalyst_id` attached to every series/asset) — never raw CoinGecko market data redistribution.
- **Calibrated Attribution & RWA Market Hours:** Every catalyst confidence score (0–100) is computed deterministically from **Source Tier (35) + Timing Proximity (25) + Signal Strength (25) + Entity Precision (15) + Cross-Platform Corroboration (+10) − Anti-Hallucination Penalties** (webhooks fire at $\ge 80$). Tokenized RWAs (`NVDAx`, `TSLAx`, `SPYx`, `PAXG`, `XAUT`) also check US equity / 24×5 gold trading sessions to tag off-hours DEX spreads as `RWA_WEEKEND_DEPEG`.

---

## How Solana is Used

- **Solana-First Asset Universe:** Tracks 20 core Solana DeFi, LST, DePIN, and consumer tokens (`SOL`, `JUP`, `JTO`, `RAY`, `PYTH`, `HNT`, `RENDER`, `BONK`, `WIF`, `DRIFT`, `KMNO`, `ORCA`, `JITOSOL`, `MSOL`, etc.) plus Solana-native tokenized stocks and gold.
- **Solana Epoch Unstake Countdown (Helius RPC `getEpochInfo`):** Calculates live epoch progress and hours remaining until deactivating stake unlocks on the 72h Risk Radar and News Hub.
- **Solana Validator Upgrade Tracking:** Monitors live GitHub releases for **Agave** and **Firedancer** plus scheduled **Alpenglow** milestones.
- **Solana Wallet Catalyst Scanner (Helius RPC `getTokenAccountsByOwner`):** Users connect Phantom/Solflare in the top-right header (or paste any Base58 address) to scan their own SPL holdings for active catalysts and upcoming 72h risks, with parallel disconnect sync.

---

## Local Setup & `.env.example`

### Prerequisites
- **Node.js** `>= 22.0.0` (built-in `node:sqlite`) and **npm** `>= 10.0.0`
- Keys: **CoinGecko API Key**, **Helius API Key**, and **Gemini API Key** (`gemini-3.5-flash-lite`) or OpenAI key

### 1. Install & Configure Environment
Copy [`.env.example`](./.env.example) to `.env.local` (never commit real keys):
```bash
npm install
cp .env.example .env.local
```
Set `COINGECKO_API_KEY`, `HELIUS_API_KEY`, `SOLANA_RPC_URL`, and `GEMINI_API_KEY` in `.env.local`.

### 2. Verify Keys & Seed 90-Day History
```bash
npm run verify:keys        # Verifies CoinGecko, Helius RPC, and Gemini
npm run verify:watchlist   # Confirms all 30 curated CoinGecko IDs resolve
npm run backfill:dna       # Seeds 90-day historical shocks into SQLite
```

### 3. Run Locally
```bash
npm run dev:api            # REST API on http://localhost:4000
npm run dev:web            # Web App on http://localhost:3000
```

### 4. Chrome Extension & MCP Server
- **Chrome Extension:** Run `npm run build --workspace=@cvae/extension`, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `apps/extension/dist`. Click the SolVision icon for the 400px popup (connected to `https://sol-vision.onrender.com` by default).
- **MCP Server:** Run `npm run dev:mcp` or add to Claude Desktop / Cursor:
```json
{
  "mcpServers": {
    "solvision": {
      "command": "npx",
      "args": ["tsx", "apps/mcp-server/src/index.ts"],
      "env": { "API_BASE_URL": "https://sol-vision.onrender.com" }
    }
  }
}
```

### 5. Verify Build & Tests
```bash
npm run typecheck
npm run test
npm run build --workspace=@cvae/web
```

---

## More Documentation

- [Project Details (`details.md`)](./details.md) — Concise breakdown of all 4 products, three-layer engine, and asset universe.
- [Deployment Guide (`deployment.md`)](./deployment.md) — Vercel + Render deployment steps, key security matrix, and public quota protection.

---

## Attribution

Market prices, market caps, OHLCV/daily candles, Solana DEX pool metrics, public treasuries, and crypto news metadata are **Data powered by CoinGecko API**.
