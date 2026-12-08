# Crypto & On-Chain RWA Volatility Attribution Engine

> **Don't just see *that* a token moved—immediately know *why* it moved.**

Built for **Long Tail: A CoinGecko API Hackathon on Solana** (Superteam Earn) under the **Analytics, Data & Media with CoinGecko Data** track.

*Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## Project Brief

Traders, analysts, and AI agents are flooded with price-alert screeners that report *"SOL is down 6%"* or *"ZEC is up 18%"* without explaining the root cause. The **Crypto & On-Chain RWA Volatility Attribution Engine** monitors a curated universe of **Solana ecosystem tokens**, **major crypto assets**, and **Solana tokenized stocks/ETFs/commodities (RWAs)**, detects statistically abnormal price and volume regimes, and automatically pairs every anomaly with its grounded, categorized catalyst.

### Core Capabilities
1. **Quantitative Volatility Detector (Layer A):** Computes rolling realized volatility ($\sigma$), return Z-scores ($|Z_t| > 2.5$), volume spikes ($>3\times$ 7d MA), and **beta-adjusted cross-asset divergence** (isolating idiosyncratic moves from broad BTC/SOL/SPY beta) across `15m`, `1h`, `4h`, and `24h` windows.
2. **5-Category Catalyst Ingestion (Layer B):** Automates catalyst ingestion across **News & Macro Shocks**, **Unstake & Liquidity Exits**, **Institutional & Whale Flows**, **Chain & Protocol Upgrades**, and **Structural Chain Milestones**.
3. **Grounded Attribution Engine (Layer C):** Queries candidate events within `[T - 2h, T + 30m]` and produces a strict JSON attribution (`primaryCatalystTag`, `confidenceScore`, 1-sentence grounded explanation, and source links)—explicitly tagging `MARKET_BETA` or `UNATTRIBUTED` instead of hallucinating.
4. **Standout Analytics & Media Surfaces:**
   - **Volatility DNA:** 90-day historical catalyst fingerprinting per asset.
   - **Cross-Asset Decoupling Radar:** Highlights simultaneous winners and losers of the same shock across Crypto, Privacy Coins, and Tokenized RWAs.
   - **72-Hour Forward Catalyst Risk Radar:** Live Solana epoch unstake countdown + scheduled upgrades, unlocks, and macro events.
   - **Multi-Surface Delivery:** Next.js Web Dashboard (with TradingView Lightweight Charts & Shareable PNG Story Cards), Chrome Extension (DexScreener / Birdeye / Jupiter / CoinGecko / X overlays), MCP Server for AI Agents, and Telegram/Discord webhooks.

For full architectural specs, formulas, API contracts, and schemas, see [`details.md`](./details.md).  
For the 9-day remaining task checklist, see [`to_do.md`](./to_do.md).

---

## How CoinGecko API is Used

The CoinGecko Analyst API is the primary market-data backbone across all three layers (wrapped in `@cvae/coingecko` with TTL caching to stay well under the 500 RPM limit):

- **Market Snapshots & Screener (`/coins/markets`):** Live pricing, 1h/24h returns, market cap, and 24h volume across Solana tokens, major L1s, and tokenized stocks/commodities (`TSLAx`, `NVDAx`, `SPYx`, `PAXG`, `XAUT`).
- **Quantitative Volatility Detection (`/coins/{id}/ohlc` & `/coins/{id}/market_chart`):** Multi-window OHLCV candle series powering rolling $\sigma$, return Z-scores, 7-day volume MA ratios, beta-adjusted divergence, and TradingView Lightweight Charts candle plots.
- **Solana On-Chain Discovery (`/onchain/pools/megafilter?networks=solana` & `/onchain/networks/solana/pools`):** Tracks Solana DEX pool volume, liquidity exits, and top trending pools.
- **Catalyst Ingestion (`/news`, `/companies/public_treasury/{coin_id}`):** Feeds breaking market news into `NEWS_SHOCK` and institutional treasury activity into `WHALE_EXIT`.

---

## How Solana is Used

Solana is integrated natively across data ingestion, analytics, and user workflows:

- **Solana-First Asset & RWA Universe:** 20 curated Solana DeFi/LST/DePIN/Meme tokens (`SOL`, `JUP`, `JTO`, `RAY`, `PYTH`, `DRIFT`, `KMNO`, `JITOSOL`, `MSOL`, etc.) plus Solana-native Tokenized RWAs (`TSLAx`, `NVDAx`, `SPYx`, `PAXG`).
- **Solana Epoch Unstake Tracker (Helius RPC):** Queries live Solana `getEpochInfo` and stake deactivation schedules to flag upcoming epoch boundary liquidity risks on the 72-Hour Risk Radar.
- **Solana Protocol Upgrade Catalysts:** Tracks Solana-specific validator and consensus upgrades (`Alpenglow`, `Firedancer`, `Agave`) in Layer B.
- **Solana Wallet Portfolio Catalyst Scanner:** Connects a Solana wallet (`getTokenAccountsByOwner` via Helius RPC + `@solana/wallet-adapter-react`) to scan a user's actual SPL token balances for active volatility catalysts and upcoming 72-hour risks.

---

## Repository Structure

```text
CoinGecko_Hackathon/
├── apps/
│   ├── api/                 # @cvae/api — Hono REST API & webhook alert dispatcher
│   ├── web/                 # @cvae/web — Next.js App Router dashboard, charts & embed cards
│   ├── extension/           # @cvae/extension — Chrome MV3 Side Panel & X/DexScreener overlay
│   └── mcp-server/          # @cvae/mcp-server — MCP server exposing tools to AI agents
├── packages/
│   ├── shared/              # @cvae/shared — Types, Zod schemas, catalyst taxonomy & thresholds
│   ├── coingecko/           # @cvae/coingecko — CoinGecko Analyst API client + TTL cache
│   ├── db/                  # @cvae/db — SQLite/Postgres schema & repository layer
│   └── engine/              # @cvae/engine — Layers A, B, C + Volatility DNA + Helius Solana client
├── data/
│   └── curated/             # Watchlist (30 assets), protocol upgrades & structural milestones
├── .env.example             # Environment variable template (never commit .env)
├── details.md               # Full technical & product specification
├── to_do.md                 # Remaining 9-day implementation tasks
└── crypto_volatility_attribution_engine_blueprint.md
```

---

## Quickstart & Local Setup

### Prerequisites
- **Node.js** `>= 20.0.0` (verified on `v22.15.0`)
- **npm** `>= 10.0.0` (uses native npm workspaces)
- **CoinGecko Analyst API Key** (or Demo key for initial testing)
- **Helius API Key** (free tier works for Solana RPC epoch info & wallet scanning)
- **Gemini API Key** (`gemini-3.5-flash-lite`) or **OpenAI API Key** (`gpt-4o-mini`) for Layer C LLM attribution

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and populate your keys:
```bash
cp .env.example .env
```

Required variables in `.env`:
- `COINGECKO_API_KEY` — CoinGecko Analyst/Pro API key (`COINGECKO_API_TIER=pro`)
- `HELIUS_API_KEY` & `SOLANA_RPC_URL` — Solana mainnet RPC endpoint for epoch unstake tracking & wallet scans
- `GEMINI_API_KEY` (or `OPENAI_API_KEY`) — LLM key for structured Layer C catalyst attribution

### 3. Verify API Key Connections
Test your CoinGecko, Helius/Solana RPC, and Gemini keys (secrets are never printed):
```bash
npm run verify:keys
```

### 4. Run Development Services
Start the REST API server (default `http://localhost:4000`):
```bash
npm run dev:api
```

Start the Next.js Web Dashboard (default `http://localhost:3000`):
```bash
npm run dev:web
```

Run the MCP server scaffold:
```bash
npm run dev:mcp
```

Run workspace-wide TypeScript checks and unit tests:
```bash
npm run typecheck
npm run test
```

---

## Component Verification Debrief (Web & User Side)

Use this checklist to verify each component end-to-end from a browser or terminal once `npm run dev:api` and `npm run dev:web` are running:

| Component | Where to Open / Run | What You Should See (Expected Output) |
| :--- | :--- | :--- |
| **1. API Keys & Upstream Connectivity** | `npm run verify:keys` | `[PASS]` for **CoinGecko API (pro)** (`To the Moon!`), **Helius / Solana RPC** (live Solana Epoch # and slot progress %), and **Gemini API** (`gemini-3.5-flash-lite` JSON reply). |
| **2. Backend API Health (`@cvae/api`)** | Browser: `http://localhost:4000/health` | JSON with `"status": "ok"`, `"attribution": "Data powered by CoinGecko API"`, and current ISO timestamp. |
| **3. Live Screener & Watchlist Data** | Browser: `http://localhost:4000/api/v1/screener`<br>*(Filter: `?category=solana_token`, `major_crypto`, or `tokenized_rwa`)* | JSON listing the 30 curated assets enriched with live `market` snapshots (`priceUsd`, `change24hPct`, `volume24hUsd`) and `latestAttribution` (once synced). |
| **4. Manual Layer A Volatility Scan** | Terminal:<br>`Invoke-RestMethod -Method Post "http://localhost:4000/api/v1/screener/sync?window=1h&limit=5"` | Triggers an immediate CoinGecko OHLCV + volume fetch, persists candles to `data/cvae.sqlite`, runs Z-score & beta-divergence detection, and returns `scannedAssets` + `anomaliesDetected`. |
| **5. Asset Volatility & OHLCV Candles** | Browser: `http://localhost:4000/api/v1/screener/solana/volatility?window=1h` | JSON with `asset`, rolling `stats` (`zScore`, `realizedVolatilityPct`, `volumeRatioVs7dMa`), OHLCV `candles[]`, and detected `anomalies[]`. |
| **6. Attributions & 90d Volatility DNA** | Browser:<br>• `http://localhost:4000/api/v1/attributions`<br>• `http://localhost:4000/api/v1/attributions/solana/dna` | List of detected anomalies paired with their grounded catalyst tag/explanation, plus the 90-day Volatility DNA breakdown for `SOL`. |
| **7. 72h Risk Radar & Live Solana Epoch** | Browser: `http://localhost:4000/api/v1/radar/upcoming` | Sorted list of upcoming catalysts including the **live Solana Epoch boundary countdown** (fetched from Helius RPC), Alpenglow/Firedancer upgrades, and FOMC/tokenomics milestones. |
| **8. Web Dashboard (`@cvae/web`)** | Browser:<br>• `http://localhost:3000/` (Screener)<br>• `http://localhost:3000/radar` (72h Risk Radar)<br>• `http://localhost:3000/assets/solana` (Asset Deep Dive)<br>• `http://localhost:3000/embed/demo-event` (Shareable Card) | Dark analytics UI with navigation header, catalyst taxonomy badges, and visible **"Data powered by CoinGecko API"** badge on every view. *(Currently at Day 1–2 scaffold; interactive tables, Lightweight Charts, and wallet connect are scheduled for Days 5–6.)* |
| **9. MCP Server (`@cvae/mcp-server`)** | Terminal: `npm run dev:mcp` *(or configure in Claude Desktop / Cursor)* | Runs live `@modelcontextprotocol/sdk` stdio transport exposing `get_volatility_catalysts`, `get_upcoming_unstake_risks`, `get_volatility_dna`, and `scan_solana_wallet_catalysts` proxied directly to `http://localhost:4000`. |
| **10. Chrome Extension (`@cvae/extension`)** | 1. Run `npm run build --workspace=@cvae/extension`<br>2. Open `chrome://extensions` → Enable **Developer mode** → **Load unpacked** → select `apps/extension/dist` | Visit CoinGecko, DexScreener, Birdeye, Jupiter, or X (`$SOL`, `$BTC`, `$ZEC`, `$NVDAx`) to see the floating **"Why is $TOKEN moving?"** Shadow DOM pill, or click the extension icon to open the live **Side Panel** with 90d Volatility DNA. |
| **11. Discord / Telegram Alert Webhooks** | Terminal:<br>`Invoke-RestMethod -Method Post "http://localhost:4000/api/v1/webhooks/dispatch" -ContentType "application/json" -Body '{"dryRun":true}'` | Returns formatted Discord Embed + Telegram Markdown alert payload for the latest high-confidence ($\ge 80\%$) attribution event. Set `DISCORD_WEBHOOK_URL` or `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` in `.env.local` for live delivery. |
| **12. Layer A/B/C Math & SQLite Persistence** | Terminal: `npm run test` | `11/11` automated tests pass (`@cvae/db` SQLite repository + TTL cache; `@cvae/engine` Z-score, beta guard, volume spike, Quantum/ECC/RSA thematic matching, Decoupling Radar & DNA). |

### Connecting the MCP Server to Claude Desktop / Cursor
Add the following entry to your MCP client config (e.g., `claude_desktop_config.json` or `.cursor/mcp.json`) while `npm run dev:api` is running:
```json
{
  "mcpServers": {
    "volatility-attribution-engine": {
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

## Attribution & License

Market prices, historical OHLCV, Solana on-chain pool metrics, and news metadata are **powered by the CoinGecko API**.
