# SolVision — Active To-Do List (Pre-Submission)

**Target Hackathon Deadline:** December 15, 2026  
**Track:** Analytics, Data & Media with CoinGecko Data ($27.31k Prize Pool)  
**Live Deployments:** [Web App](https://solvision-web.vercel.app/) · [REST API](https://sol-vision.onrender.com/health)  
**Post-Hackathon Items:** See [`future_roadmap.md`](./future_roadmap.md)

---

## 1. Immediate Pre-Submission Upgrades (Architecture Hardening)

### Task 1 — On-Demand Long-Tail Solana Token Lookup
- [x] **Backend (`GET /api/v1/analyze/solana/:mint`):**
  - Validate Base58 Solana mint address and apply strict per-IP rate limit (**10 RPM**).
  - Add 10-minute SWR cache; on cache miss, fetch token info & top pool OHLCV from CoinGecko Onchain API (`/onchain/networks/solana/tokens/{mint}`).
  - Run Layer A volatility math (1h/24h return, Z-score, volume spike ratio).
  - Invoke Gemini attribution **only** when $|Z_t| > 2.5$; otherwise return deterministic `regime: "NORMAL"`.
- [x] **Frontend (`/screener` & `/assets/[id]`):**
  - Add a **"Paste any Solana Mint Address"** input in the `/screener` search bar routing to `/assets/[mint]?mode=onchain`.

### Task 2 — REST API Value-Add Wrapping (CoinGecko Terms Compliance)
- [x] Audit all public `GET` routes so no endpoint acts as a raw CoinGecko OHLCV/market pass-through.
- [x] Wrap market/candle data inside derived analytics payloads attaching `z_score`, `realized_vol`, `beta_residual`, `is_anomaly`, and `attributed_catalyst_id` to each point, stripping unused raw CoinGecko fields.
- [x] Add response header `X-Data-Source: Derived analytics powered by CoinGecko API` on API routes.
- [x] State explicitly in `README.md` and `/api-reference` that the API serves derived volatility analytics, not raw market data redistribution.

### Task 3 — Tokenized RWA Weekend / Off-Hours De-Peg Detector
- [x] Add `isUsMarketOpen(utcDate: Date): boolean` & `getRwaMarketSession()` helpers (US equities Mon–Fri Regular/Extended/Closed + Gold 24/5 vs Weekend Closed in `America/New_York`).
- [x] Store `rwa_closes` reference close prices for tokenized RWAs (`NVDAx`, `TSLAx`, `SPYx`, `PAXG`, `XAUT`) while underlying TradFi markets are open (freezing Friday close when closed).
- [x] Deterministically assign `RWA_WEEKEND_DEPEG` when TradFi markets are closed with off-hours move/de-peg (or $\ge 3\%$ open-hours DEX spread) and no verified Tier 1/2 breaking news.

### Task 4 — Deterministic Confidence Calibration & Cross-Source Corroboration
- [x] Enforce deterministic Layer B pre-filter and cross-source corroboration guard (preventing single weak RSS hits from overriding broad `MARKET_BETA`).
- [x] Replace LLM-invented confidence scores with the 6-pillar deterministic 0–100 scorer (`Source Authority 35 + Temporal Proximity 25 + Signal Strength 25 + Entity Precision 15 + Corroboration Bonus 10 − Anti-Hallucination Penalties`).
- [x] Enforce Discord/Telegram webhook dispatch only when calibrated $\text{Confidence} \ge 80$.
- [x] Document the exact confidence scoring & RWA de-peg working mechanisms in plain English in `details.md`, `README.md`, and `/api-reference`.

### Task 5 — Supabase PostgreSQL Migration & Render Keep-Alive
- [ ] Provision free Supabase PostgreSQL project and configure `DATABASE_URL` in Render.
- [ ] Migrate persistent storage (`catalyst_events`, `volatility_dna`, `rwa_closes`, `attribution_votes`) from local SQLite to PostgreSQL (`pg` / `postgres.js`) so Render restarts never wipe data.
- [ ] Configure free **UptimeRobot** or **Cron-job.org** monitor pinging `GET https://sol-vision.onrender.com/health` every 5 minutes to prevent Render Free-tier sleep during judging.

### Task 6 — Lightweight Attribution Feedback Loop (1-Click Vote)
- [ ] Add a lightweight **Accurate / Wrong** 1-click vote button on each attribution card (persisted in Postgres, rate-limited by IP) as a pre-submission human-in-the-loop signal.

---

## 2. Final Polish, Compliance & Submission Checklist (Mandatory)

- [ ] **CoinGecko Attribution Audit:** Verify visible **"Data powered by CoinGecko API"** badge across every Web view, Chrome Extension Popup, `/api-reference`, and shareable PNG card.
- [ ] **Git & Secrets Check:** Confirm zero API keys exist in git history and clean up legacy unused `apps/api/data/cvae.sqlite*` files if present.
- [ ] **Fresh-Clone Check:** Verify `README.md` setup instructions work cleanly from scratch.
- [ ] **Product Preview Videos (Optional):** Drop recorded `.mp4` demos into `apps/web/public/videos/{web,extension,api,mcp}-preview.mp4` for `/#products`.
- [ ] **Record 3-Minute Demo Video (Loom / YouTube):**
  1. Live Landing Page (`/`), Screener (`/screener`), and Narrative Carousel
  2. Deep Dive (`/assets/solana`) candlestick spike + attributed catalyst + 90-Day Volatility DNA
  3. Compact 400px Chrome Extension Popup + floating pill live on DexScreener / X
  4. Solana Wallet Connect scan + 72h Solana Epoch Risk Radar (`/radar`)
  5. **Climax:** Live MCP prompt execution (`why_is_asset_moving` / `scan_solana_wallet`) inside `/api-reference` `Result` console
- [ ] **Submit to Superteam Earn** before **December 15, 2026**.
