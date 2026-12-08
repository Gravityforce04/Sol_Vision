# VoliTrack — Crypto & On-Chain RWA Volatility Attribution Engine

> **Don't just see *that* a token moved—immediately know *why* it moved.**

Built for **Long Tail: A CoinGecko API Hackathon on Solana** (Superteam Earn) under the **Analytics, Data & Media with CoinGecko Data** track.

*Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## Project Brief

**VoliTrack** is a multi-surface volatility intelligence platform, Chrome browser extension, and AI agent MCP server that monitors a curated universe of **20 Solana ecosystem tokens**, **5 major crypto assets**, and **5 Solana tokenized stocks/ETFs/commodities (RWAs)**. Instead of showing raw percentage movers, VoliTrack detects statistically abnormal price/volume regimes and automatically pairs every spike with its **grounded, categorized root cause**.

### Core Capabilities
1. **Multi-Regime Quantitative Volatility Detector (Layer A):** Computes rolling realized volatility ($\sigma$), return Z-scores ($|Z_t| > 2.5$), volume spikes ($>3\times$ 7d MA), asset-class-aware 24h shocks ($\ge 3.5\%$ for tokenized equities/RWAs like `NVDAx`/`TSLAx`, $\ge 5\%$ for crypto), 3-day regime drawdowns, and **beta-adjusted cross-asset divergence** (isolating idiosyncratic moves from broad BTC/SOL/SPY beta).
2. **5-Category Catalyst Ingestion (Layer B):** Automates catalyst ingestion across **News & Macro Shocks** (multi-page CoinGecko News + The Block/Decrypt/CoinDesk RSS with thematic shock matching for Quantum/ECC/RSA, AI/NVDA, Macro FOMC), **Unstake & Liquidity Exits** (Helius Solana Epoch boundaries + DeFiLlama TVL 7d drain & unlocks), **Whale & Institutional Flows** (CoinGecko Onchain Solana DEX Pools + Public Treasuries), **Chain & Protocol Upgrades** (live GitHub Releases for Solana Agave & Firedancer + Alpenglow calendar), and **Upcoming News & Upgrades**.
3. **Grounded Attribution Engine (Layer C):** Queries candidate events across adaptive time windows (`[T - 2h, T + 30m]` intraday up to `[T - 72h, T + 12h]` multi-day) and uses **Gemini (`gemini-3.5-flash-lite`)** with strict Zod JSON schema validation (plus anti-hallucination `MARKET_BETA` / `UNATTRIBUTED` guards) to produce a primary catalyst tag, confidence score (0–100%), grounded 1-sentence explanation, and source links.
4. **Standout Analytics & Multi-Surface Delivery:**
   - **Web Dashboard (`@cvae/web`):** Sphere-inspired mega-dropdown header with interactive `<TechText />` **VoliTrack** branding, full-page white-line WebGL2 `<GhostFibers />` background, arched fanned **Recent News & Narrative Rotations Carousel**, built-in sortable **Live Screener** (`Market Cap`, `1h`, `24h`, `7d`, `Vol Z-Score`), **TradingView Lightweight Charts** (`1h` to `Max`) with pinned catalyst markers, **90-Day Volatility DNA**, **72h Risk Radar**, **Solana Wallet Portfolio Scanner**, and **1200×630 PNG Shareable Story Cards**.
   - **Chrome MV3 Extension (`@cvae/extension`):** Shadow DOM `"Why is $TOKEN moving?"` floating pill on CoinGecko, DexScreener, Birdeye, Jupiter, and X + live Chrome Side Panel.
   - **MCP Server (`@cvae/mcp-server`):** `@modelcontextprotocol/sdk` stdio server exposing 4 live tools for Claude Desktop, Cursor, and autonomous Solana agents.
   - **Discord & Telegram Alerts (`@cvae/api`):** Formatted Embed/Markdown webhook alerts for high-confidence ($\ge 80\%$) volatility attributions.

---

## Screenshots & UI Previews

### 1. Live Screener, Header Mega-Menu & Recent News Arc Carousel (`/`)
![VoliTrack Screener and Recent News Narrative Carousel](./docs/screenshots/screener-and-carousel.svg)

### 2. Asset Deep Dive (`1h`–`Max` TradingView Chart + Catalyst Pins + 90-Day Volatility DNA) (`/assets/solana`)
![VoliTrack Asset Deep Dive and Volatility DNA](./docs/screenshots/asset-deep-dive-dna.svg)

### 3. 5-Category News & Catalyst Intelligence Hub + 72h Solana Epoch Risk Radar (`/news` & `/radar`)
![VoliTrack News Hub and 72h Solana Risk Radar](./docs/screenshots/news-hub-and-radar.svg)

---

## How CoinGecko API is Used

The CoinGecko Pro/Analyst API is the primary market-data backbone across all three layers (wrapped in `@cvae/coingecko` with persistent SQLite / optional Upstash Redis TTL caching to stay safely below 500 RPM):

- **Screener Snapshots & Multi-Horizon Returns (`/coins/markets`):** Fetches live USD prices, Market Cap, 24h volume, and `1h`, `24h`, and `7d` returns across all 30 curated assets (20 Solana tokens, 5 Major Crypto, and 5 Tokenized RWAs on SOL including `tesla-xstock`, `nvidia-xstock`, `sp500-xstock`, `pax-gold`, `tether-gold`).
- **Multi-Timeframe Charts & Volatility Detection (`/coins/{id}/ohlc` & `/coins/{id}/market_chart`):** Supplies 5-minute intraday series (`1h`/`4h`/`24h`), 4-hour volume-merged candlesticks (`7d`/`1m`), and true daily historical series (`3m`/`1y`/`Max`) powering Z-score anomaly detection, 90-day Volatility DNA backfills, and TradingView Lightweight Charts.
- **Global Market Regime (`/global`):** Powers the Global Crypto Market Cap, 24h change, spot volume on `/news`.
- **Solana On-Chain Whale Flows (`/onchain/pools/megafilter?networks=solana`):** Detects abnormal Solana DEX pool volume-to-TVL turnover spikes for `WHALE_EXIT` attribution.
- **Institutional Context & Market News (`/companies/public_treasury/{coin_id}` & `/news`):** Tracks corporate treasury positioning and breaking market news.

---

## How Solana is Used

Solana is integrated natively across asset coverage, on-chain data ingestion, and user workflows:

- **Solana-First Token & Tokenized RWA Universe:** Tracks 20 core Solana DeFi, LST, DePIN, and consumer tokens (`SOL`, `JUP`, `JTO`, `RAY`, `PYTH`, `HNT`, `RENDER`, `BONK`, `WIF`, `DRIFT`, `KMNO`, `ORCA`, `JITOSOL`, `MSOL`, etc.) alongside Solana-native Tokenized Equities & Gold (`NVDAx`, `TSLAx`, `SPYx`, `PAXG`).
- **Solana Epoch Unstake Tracker (Helius RPC `getEpochInfo`):** Computes live Solana epoch progress and hours remaining until deactivating stake unlocks at the epoch boundary, displayed prominently on the 72-Hour Risk Radar (`/radar`) and News Hub (`/news`).
- **Solana Protocol Upgrade Monitoring:** Tracks live GitHub Releases for **`anza-xyz/agave`** and **`firedancer-io/firedancer`** plus scheduled **Alpenglow** consensus milestones in Layer B (`CHAIN_UPGRADE`).
- **Solana Wallet Portfolio Catalyst Scanner (Helius RPC `getTokenAccountsByOwner`):** Users connect Phantom/Solflare or paste any Solana public key in the **My Solana Wallet** tab on `/` to scan their actual SPL token holdings for active volatility catalysts and upcoming 72-hour risks.

---

## Setup Steps & `.env.example`

### Prerequisites
- **Node.js** `>= 20.0.0` (verified on `v22.15.0` with built-in `node:sqlite`)
- **npm** `>= 10.0.0` (uses native npm workspaces)
- API keys: **CoinGecko Pro/Analyst API Key**, **Helius API Key** (free tier works), and **Gemini API Key** (`gemini-3.5-flash-lite`) or OpenAI key.

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Never Commit Real Keys)
Copy [`.env.example`](./.env.example) to `.env.local` (git-ignored) and fill in your keys:
```bash
cp .env.example .env.local
```

Key variables documented in [`.env.example`](./.env.example):
- `COINGECKO_API_KEY` & `COINGECKO_API_TIER=pro`
- `HELIUS_API_KEY` & `SOLANA_RPC_URL`
- `GEMINI_API_KEY` & `GEMINI_MODEL=gemini-3.5-flash-lite`
- `DATABASE_URL=file:./data/cvae.sqlite`
- Optional: `CRYPTOPANIC_API_KEY`, `GITHUB_TOKEN`, `UPSTASH_REDIS_REST_URL`, `DISCORD_WEBHOOK_URL`, `TELEGRAM_BOT_TOKEN`

### 3. Verify API Keys & Populate 90-Day History
```bash
npm run verify:keys        # Tests CoinGecko, Helius Solana RPC, and Gemini (secrets redacted)
npm run verify:watchlist   # Confirms all 30/30 curated CoinGecko IDs resolve live
npm run backfill:dna       # Populates 90 days of daily anomalies into root data/cvae.sqlite
```

### 4. Start VoliTrack Locally
Terminal 1 — REST API server (`http://localhost:4000`):
```bash
npm run dev:api
```

Terminal 2 — Next.js Web Dashboard (`http://localhost:3000`):
```bash
npm run dev:web
```

Optional — Build Chrome MV3 Extension (`apps/extension/dist`) or run MCP Server:
```bash
npm run build --workspace=@cvae/extension
npm run dev:mcp
```

Run typechecks & automated unit tests:
```bash
npm run typecheck
npm run test
```

---

## Component Verification Debrief (Web & User Side)

| Component | Where to Open / Run | Expected Output |
| :--- | :--- | :--- |
| **1. Upstream API Keys** | `npm run verify:keys` | `[PASS]` for CoinGecko Pro, Helius Solana RPC (live Epoch #), and Gemini `gemini-3.5-flash-lite`. |
| **2. Backend Health (`@cvae/api`)** | `http://localhost:4000/health` | `{"status":"ok","service":"volitrack-api","attribution":"Data powered by CoinGecko API"}`. |
| **3. Live Screener & Arc Carousel** | `http://localhost:3000/` | White `<GhostFibers />` background, `<TechText />` **VoliTrack** title, Sphere mega-dropdown, arched fanned Recent News Carousel, and sortable Screener (`Market Cap`, `1h`, `24h`, `7d`, `Vol Z-Score`) + **My Solana Wallet** tab. |
| **4. Asset Deep Dive & 90d DNA** | `http://localhost:3000/assets/solana` (or `/assets/nvdax`, `/assets/zcash`) | `1h`–`Max` TradingView Lightweight Chart with catalyst pins, Catalyst Timeline, and 90-Day Volatility DNA bar. |
| **5. 5-Category News Intelligence Hub** | `http://localhost:3000/news` | Global Market Cap & DeFi TVL 7d regime + 5 clickable catalyst category cards + affected token cards (Price, MCap, 24h, 7d) below every story. |
| **6. 72h Forward Risk Radar** | `http://localhost:3000/radar` | Live Solana Epoch countdown bar + upcoming unlocks, Alpenglow/Firedancer upgrades, and FOMC milestones. |
| **7. Shareable PNG Story Cards** | `http://localhost:3000/embed/demo-event` | 16:9 VoliTrack story card with working **Download PNG** (1200×630) and **Copy `<iframe>`** buttons. |
| **8. Chrome Extension (`@cvae/extension`)** | `chrome://extensions` → **Load unpacked** → `apps/extension/dist` | Shadow DOM `"Why is $TOKEN moving?"` pill on CoinGecko/DexScreener/Birdeye/Jupiter/X + live Side Panel. |
| **9. MCP Server (`@cvae/mcp-server`)** | `npm run dev:mcp` or add to Claude Desktop / Cursor | Live `@modelcontextprotocol/sdk` stdio server exposing 4 volatility & Solana wallet tools. |
| **10. Discord / Telegram Alerts** | `Invoke-RestMethod -Method Post "http://localhost:4000/api/v1/webhooks/dispatch" -ContentType "application/json" -Body '{"dryRun":true}'` | Returns formatted VoliTrack Discord Embed + Telegram Markdown payload for $\ge 80\%$ confidence events. |

### Connecting the MCP Server to Claude Desktop / Cursor
```json
{
  "mcpServers": {
    "volitrack": {
      "command": "npx",
      "args": ["tsx", "C:/Users/user/Documents/CoinGecko_Hackathon/apps/mcp-server/src/index.ts"],
      "env": {
        "API_BASE_URL": "http://localhost:4000"
      }
    }
  }
}
```

---

## Repository Structure

```text
CoinGecko_Hackathon/
├── apps/
│   ├── api/                 # @cvae/api — Hono REST API, Layer A/B/C poller & alert webhooks
│   ├── web/                 # @cvae/web — VoliTrack Next.js App Router dashboard
│   ├── extension/           # @cvae/extension — Chrome MV3 Side Panel & Shadow DOM overlay
│   └── mcp-server/          # @cvae/mcp-server — Live MCP stdio server for AI agents
├── packages/
│   ├── shared/              # @cvae/shared — Types, Zod schemas, catalyst taxonomy & thresholds
│   ├── coingecko/           # @cvae/coingecko — CoinGecko Pro/Analyst API client + TTL cache
│   ├── db/                  # @cvae/db — Node 22 SQLite repository & persistent API cache
│   └── engine/              # @cvae/engine — Layers A, B, C, Themes, Decoupling, DNA & Helius
├── data/curated/            # 30-asset watchlist, Solana protocol upgrades & macro milestones
├── docs/screenshots/        # UI preview assets embedded in README.md
├── scripts/                 # verify-connections.ts, verify-watchlist.ts, backfill-dna.ts
├── .env.example             # Environment variable template (no real keys)
├── details.md               # Full technical & product specification
└── to_do.md                 # Hackathon progress checklist & upgrade recommendations
```

---

## Attribution

Market prices, market caps, historical OHLCV/daily candles, Solana on-chain DEX pool metrics, public treasuries, and news metadata are **powered by the CoinGecko API**.
