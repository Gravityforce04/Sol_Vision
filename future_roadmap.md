# SolVision — Future Roadmap & Post-Hackathon Updates

This roadmap tracks post-hackathon upgrades and known test-version limitations intentionally pinned outside the pre-submission hackathon scope so the core product stays lean, fast, and reliable.

---

## 1. Core Post-Hackathon Roadmap

### 1.1 Retroactive Re-Attribution Worker (Solving News Latency & Lag)
- **Known Test-Version Limitation:** In crypto markets, sudden price and volume spikes frequently precede published news articles by 15–60 minutes, causing fast real-time scans to label an early move `UNATTRIBUTED`.
- **Planned Fix:**
  - Add a scheduled **Retroactive Re-Attribution Worker** that re-evaluates `UNATTRIBUTED` anomalies at **T+30m** and **T+90m** to attach late-breaking CoinGecko News or X reports automatically.
  - Upgrade news ingestion from periodic RSS polling to real-time WebSocket feeds (e.g., Tree News, curated X/Telegram breaking-news streams).

### 1.2 Full Cross-Platform News Verification Engine
- **Goal:** Eliminate single-source noise and false-positive correlation alerts during noisy market sessions.
- **Planned Fix:**
  - Build automated multi-source entity matching and consensus scoring across CoinGecko News, CryptoPanic, X, and Telegram feeds.
  - Require multi-platform corroboration before firing high-severity `NEWS_SHOCK` alerts or webhooks.

### 1.3 Community Verification Loop, Comments & Public Accuracy Scorecard
- **Goal:** Evolve the lightweight pre-submission **Accurate / Wrong** vote into a full community-driven verification layer without exposing unmoderated spam.
- **Planned Fix:**
  - Add Solana wallet-signature-gated community notes, threaded discussion comments, spam/rate controls, and crowdsourced catalyst submissions.
  - Publish a live public **Attribution Accuracy Scorecard** tracking precision across each catalyst category (`NEWS_SHOCK`, `CHAIN_UPGRADE`, `UNSTAKE_PRESSURE`, `WHALE_EXIT`, `RWA_WEEKEND_DEPEG`).

### 1.4 Live Underlying Equity Reference Feed for Tokenized RWAs
- **Goal:** Deliver institutional-grade basis tracking between Solana tokenized equities (`NVDAx`, `TSLAx`, `SPYx`) and traditional US markets.
- **Planned Fix:**
  - Integrate a live TradFi equity quote feed (e.g., Polygon.io or Yahoo Finance) alongside CoinGecko Solana RWA prices to track real-time intraday Solana DEX premiums and discounts to the basis point.
  - Add automated corporate earnings dates (NVDA, TSLA, AAPL) and scheduled macroeconomic release timestamps (US CPI, NFP, FOMC) directly into the 72-Hour Forward Risk Radar.

---

## 2. Additional Pinned Data & UX Enhancements

- **Historical News Archive for 90-Day Volatility DNA Backfill:** Integrate CryptoPanic historical archives, GDELT, or a curated 90-day macro shock registry so older historical spikes in Volatility DNA carry granular catalyst labels beyond recent CoinGecko `/news` retention.
- **Derivatives, Perp Funding & Liquidation Cascade Signals:** Ingest CoinGecko `/derivatives` and Open Interest data to detect perp funding-rate flips and long/short liquidation cascades amplifying macro drawdowns.
- **Per-Chain & Per-Protocol Solana TVL Contraction Tracking:** Poll DeFiLlama Solana chain TVL and top Solana protocol TVLs (Jito, Kamino, Jupiter, Raydium, Drift) to separate Solana-specific liquidity drains from Ethereum/global DeFi outflows.
- **Exact Solana Deactivating Stake Volume (SOL + USD):** Upgrade the Solana Epoch Unstake Tracker beyond countdown percentage to report exact deactivating SOL volume queued at each epoch boundary (via Helius stake accounts or Stakewiz API).
- **Periodic Gemini Macro Narrative Summarizer:** Synthesize the top 3 active market narratives every 30 minutes across multi-page CoinGecko News and inject that macro context into Layer C prompts.
- **Chart Marker Click → Timeline Drawer Sync:** Wire TradingView Lightweight Charts click events on `/assets/[id]` so clicking a catalyst marker scrolls directly to and expands the matching attribution card.
