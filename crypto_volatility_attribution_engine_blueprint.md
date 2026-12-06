# Crypto & On-Chain RWA Volatility Attribution Engine
**Hackathon:** Long Tail: A CoinGecko API Hackathon on Solana (Superteam Earn)  
**Target Deadline:** December 15, 2026 (9-Day Build Window)  
**Concept:** A multi-surface screener, analytical engine, and browser extension that detects abnormal price/volatility movements across Solana tokens, major crypto assets, and tokenized stocks/ETFs/commodities—and automatically pairs each movement with its **categorized root cause**.

---

## 1. Track Selection Recommendation

**Recommended Track:** **Analytics, Data & Media with CoinGecko Data** ($27.31k Prize Pool)

### Why this is the best fit (over *Trading & Financial Markets*):
* **Judging Lens Alignment:** The *Analytics* track explicitly asks: *"Show what the numbers mean, not just the numbers. Is the insight original and accurate, and would people share it?"* Your core value proposition—explaining **why** a token or tokenized stock moved—is the exact definition of high-signal market insight.
* **Avoiding the *Trading* Track Trap:** The *Trading* track judges on execution quality, risk management, slippage math, and position sizing. Competing against dedicated Solana trading bots and LP backtesters would force you to bolt on execution features that distract from your core strength (causal attribution).
* **Media & Shareability Edge:** Pairing an analytical screener with a **Browser Extension** and **shareable "Volatility Story" cards** (for X/newsletters) gives you an immediate advantage in the *Data & Media* criteria.
* **Solana Requirement Fit:** By focusing heavily on Solana on-chain tokens, Solana tokenized stocks/RWAs (e.g., xStocks/tokenized equities on Solana), and Solana-native catalysts (epoch unstake schedules, Alpenglow/Firedancer upgrades, whale pool flows), you satisfy the Solana integration requirement natively.

---

## 2. Project Breakdown: How It Can Be Done

To build this reliably within a 9-day hackathon window, separate the system into **three decoupled layers**:

### Layer A: Quantitative Volatility Detection (The "What")
Instead of just showing raw price changes, calculate statistically significant volatility events using your **CoinGecko Analyst API** (500 RPM, WebSocket, historical OHLCV):
1. **Asset Universe:**
   * **Solana On-Chain Tokens:** Fetched via CoinGecko Onchain Megafilter (`network=solana`) + Top Pools.
   * **Major Crypto:** BTC, ETH, SOL, ZEC, HYPE, etc.
   * **Tokenized Stocks, ETFs & Commodities:** Fetched via CoinGecko RWA / Tokenized Assets endpoints on Solana.
2. **Spike & Regime Detection:**
   * Compute rolling realized volatility ($\sigma$) and $Z$-score of returns over 15m, 1h, 4h, and 24h windows using CoinGecko OHLCV endpoints:
     $$Z_t = \frac{r_t - \mu_{rolling}}{\sigma_{rolling}}$$
   * Flag an **Anomaly Event** whenever $|Z_t| > 2.5$ or volume spikes $> 3\times$ its 7-day moving average.
   * **Cross-Asset Divergence Check:** Compare the asset's move against BTC/SOL (for crypto) or SPY/Gold reference (for tokenized RWAs) to isolate *idiosyncratic* (asset-specific) volatility from *beta* (market-wide) volatility.

### Layer B: Catalyst Taxonomy & Data Ingestion (The "Why")
Map each of your 5 core catalyst categories to concrete, automated data feeds:

| Catalyst Type | Examples | Primary Data Sources |
| :--- | :--- | :--- |
| **1. News & Macro Shock** | Cryptography/quantum terror (BTC/ETH dump, ZEC pump), regulatory news, CPI/FOMC | CoinGecko News / AI Coin Insights, CryptoPanic API, RSS aggregators (The Block, Decrypt), X/Twitter curated lists. |
| **2. Unstake & Liquidity Exits** | Solana epoch unstake waves, vesting cliffs, LP rug/exits | Solana RPC / Helius API (epoch stake deactivation queues), DeFiLlama Unlocks API, CoinGecko DEX Pool Liquidity & Holder data. |
| **3. Institutional & Whale Flows** | Hyperliquid cashouts, treasury buys/sells, ETF inflows | CoinGecko **Public Treasuries** & **Wallet PnL / Trades** endpoints, Solana Whale Alerts (Helius webhooks for large transfers/swaps). |
| **4. Chain & Protocol Upgrades** | Solana Alpenglow upgrade, hard forks, fee-market changes | GitHub Releases API (Solana/Agave, Ethereum, etc.), Governance RSS/Snapshot, curated JSON calendar of major upgrades. |
| **5. Structural Chain Milestones** | BTC Halving, Post-Quantum migrations, tokenomics burns | Static/Semi-static Event Registry (JSON/DB) + CoinGecko Coin Details/Status Updates. |

### Layer C: The Attribution Engine (Pairing "What" + "Why")
When Layer A detects a volatility anomaly at timestamp $T$:
1. **Time-Window Query:** Pull all Layer B events within $[T - 2\text{ hours}, T + 30\text{ minutes}]$ for that specific asset *and* its sector/chain.
2. **LLM Classification & Grounding:** Pass the structured price/volume metrics + candidate events to a fast LLM (e.g., Gemini 2.5 Flash or Claude 3.5 Haiku) with a strict JSON schema.
3. **Output:**
   * **Primary Catalyst Tag:** (e.g., `NEWS_SHOCK`, `UNSTAKE_PRESSURE`, `WHALE_EXIT`, `CHAIN_UPGRADE`, `MACRO_MILESTONE`).
   * **Confidence Score (0–100%):** Based on timestamp proximity, source authority, and volume confirmation.
   * **1-Sentence Explanation + Source Links:** Strictly grounded in retrieved data (no hallucinated reasons).

### 9-Day Hackathon Execution Plan
* **Days 1–2:** Set up CoinGecko Analyst API + caching layer (Redis/SQLite). Build the Quantitative Volatility Detector for a focused watchlist (e.g., Top 20 Solana tokens + 5 Major Crypto + 5 Tokenized Stocks/Commodities).
* **Days 3–4:** Build the Catalyst Ingestion pipelines (CoinGecko News/Insights + Helius Solana Epoch/Whale data + Curated Upgrade/Unlock JSON) and the LLM Attribution Engine.
* **Days 5–6:** Build the Web Dashboard (Interactive Screener + Annotated Volatility Charts showing catalyst badges directly on the candles).
* **Days 7–8:** Build the lightweight Browser Extension (side-panel/tooltip overlay) + MCP Server endpoint for AI Agents.
* **Day 9:** Polish UI, add CoinGecko attribution badges, write README (`.env.example`, "How CoinGecko API is used", "How Solana is used"), and record the 3-minute demo video.

---

## 3. Recommended Tech Stack

To ship a polished **Web App + Browser Extension + Agent Interface** in 9 days without drowning in boilerplate, use a unified TypeScript/Python monorepo:

### Core Backend & Analysis Engine
* **Runtime:** **Python (FastAPI)** *or* **Node.js/TypeScript (Hono/Next.js API Routes)**.
  * *Recommendation:* **TypeScript (Next.js App Router + Hono)** if you want to share types seamlessly across the Web App, Browser Extension, and MCP Server. Use **Python (FastAPI + Pandas)** only if you plan to do heavy statistical modeling.
* **Database & Caching:** **Supabase (PostgreSQL)** or **SQLite + Upstash Redis**.
  * *Crucial:* Cache CoinGecko API responses (1–5 min TTL for prices, 1h+ for historical OHLCV) to stay well within the 500 RPM limit and make the UI feel instant.
* **Blockchain Data (Solana):** **Helius API** (free tier is generous for Solana stake accounts, epoch info, and enhanced transaction parsing) + `@solana/web3.js`.
* **AI Attribution:** **Gemini 2.5 Flash** or **OpenAI GPT-4o-mini** (fast, cheap, supports strict Structured Outputs for JSON tagging).

### Frontend (Web Testing & Screener Dashboard)
* **Framework:** **Next.js (React) + Tailwind CSS + shadcn/ui** (clean, Bloomberg-terminal / institutional analytics aesthetic).
* **Charting:** **TradingView Lightweight Charts** (free, ultra-fast, supports custom **Markers/Pins** directly on candlesticks so users can click a spike and read the catalyst).
* **Wallet Connection (Optional Solana Bonus):** `@solana/wallet-adapter-react` (allows users to connect a Solana wallet to scan volatility catalysts for *their own* portfolio holdings).

### Browser Extension
* **Framework:** **WXT** or **Plasmo** (modern Chrome Extension frameworks that use React + Tailwind and support hot-reload).
* **UX Pattern:** A **Chrome Side Panel** or **Floating Pill** that automatically detects the token/ticker on the page (e.g., when browsing CoinGecko, Birdeye, DexScreener, or X/Twitter) and displays the latest volatility catalyst breakdown without leaving the tab.

---

## 4. Ecosystem Integrations (Tools, Websites, AI Agents)

Designing your engine as **API-first** allows it to plug into multiple surfaces effortlessly:

1. **Browser Extension Overlays (Websites):**
   * **DexScreener / Birdeye / Jupiter:** Inject a small `"Why is it moving?"` badge next to the token header. Clicking it opens the catalyst timeline.
   * **X (Twitter):** Hovering over `$SOL`, `$ZEC`, or `$TSLAx` (tokenized stock) shows a mini tooltip with 24h volatility Z-score and the #1 attributed catalyst.
2. **AI Agent Integration (MCP Server):**
   * Expose your attribution engine as a **Model Context Protocol (MCP)** server (just like CoinGecko's own MCP).
   * Define tools like `get_volatility_catalysts(token_address, timeframe)` and `get_upcoming_unstake_risks(chain="solana")`.
   * Any AI agent (Claude Desktop, Cursor, or autonomous Solana trading agents) can call your tool to avoid trading blindly into an unstake cliff or a news shock.
3. **Embeddable Charts & Media Widgets (Hackathon Bonus):**
   * Provide an `<iframe>` embed link or a **"Download Shareable Card (PNG)"** button for every volatility event. Writers, newsletter authors, and CT (Crypto Twitter) analysts can drop your annotated catalyst chart directly into their posts.
4. **Telegram / Discord Webhook Bot:**
   * A simple webhook dispatcher that pushes high-confidence ($>80\%$) volatility alerts with their categorized reason into trader group chats.

---

## 5. Recommendations, Potential Flaws & Standout Upgrades

### Potential Flaws & How to Fix Them
1. **Flaw: Correlation vs. Causation (LLM Hallucination)**
   * *Risk:* An asset drops 5% because BTC dropped 5%, but the LLM grabs a random minor news article from 2 hours ago and blames it.
   * *Fix:* **Beta-Adjusted Filtering.** Always check BTC/SOL correlation first. If the whole market moved together, tag the catalyst as `MARKET_BETA / MACRO` unless the asset's residual move exceeds $2\sigma$. Never force a specific reason if confidence is low—explicitly output `"Unattributed / Technical Flow"`.
2. **Flaw: Scope Creep Across 5 Catalyst Types**
   * *Risk:* Trying to build live scrapers for all 5 categories across 50M tokens in 9 days will result in a fragile demo.
   * *Fix:* **Deep, Not Wide.** Curate a high-impact universe of **30–50 assets** (Top Solana DeFi/Meme/Infra tokens + Major L1s + Top Tokenized Stocks/Commodities on Solana) where your 5 catalyst pipelines are 100% rock-solid and verifiable.
3. **Flaw: Weak Solana Integration**
   * *Risk:* Judges penalize projects that could have been built for any chain and just slapped a Solana logo on it.
   * *Fix:* Make **Solana Epoch Unstake Tracking** (predicting upcoming SOL stake deactivations at epoch boundaries) and **Solana Wallet Portfolio Catalyst Scanning** (connect wallet $\rightarrow$ see why your specific SPL tokens moved today) centerpiece features.

### Standout Upgrades (How to Win 1st Place)
* **1. "Volatility DNA" (Historical Catalyst Fingerprinting):**
  * Don't just show *today's* reason—aggregate historical spikes to show an asset's **Volatility DNA** (e.g., *"Over the last 90 days, 60% of $SOL's $>5\%$ moves were driven by Macro/News, 25% by Unstake/Epoch flows, and 15% by Upgrade hype"*). This is pure *Analytics & Media* gold.
* **2. Cross-Asset Decoupling Radar (Crypto vs. Tokenized Stocks/Commodities):**
  * Leverage CoinGecko's RWA/Tokenized Stock data to highlight **narrative rotations** (e.g., *"Cryptography/Quantum FUD triggered -18% in BTC/ETH, +24% in Privacy Coins (ZEC), and +2% in Tokenized Gold (PAXG/XAUT) on Solana"*). Showing *winners and losers of the same catalyst* is an unforgettable demo moment.
* **3. Forward-Looking "Catalyst Risk Radar":**
  * Pair backward-looking attribution (*"Why did it move?"*) with a forward-looking calendar (*"What could cause volatility in the next 72 hours?"*—upcoming Solana epoch ends, token unlocks, scheduled protocol upgrades, FOMC dates).
* **4. Mandatory Hackathon Checklist:**
  * Display clear **"Data powered by CoinGecko API"** attribution with logo on every chart, extension popup, and shareable card.
  * Never commit API keys; include a clean `.env.example` and a 3-minute Loom/YouTube demo showing: (1) Live screener, (2) Clicking a spike to see the attributed catalyst, (3) Browser extension in action on DexScreener/X, and (4) Connecting a Solana wallet.