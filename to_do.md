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
- [ ] Add `isUsMarketOpen(utcDate: Date): boolean` helper (Mon–Fri, 09:30–16:00 `America/New_York`).
- [ ] Store `last_friday_close_price` for tokenized equity RWAs (`NVDAx`, `TSLAx`, `SPYx`) every Friday at US market close (20:00/21:00 UTC).
- [ ] When `!isUsMarketOpen(now)` and an RWA diverges $> 2.5\%$ from Friday close without a verified corporate/macro headline, deterministically assign `RWA_WEEKEND_DEPEG` with off-hours liquidity explanation.

### Task 4 — Deterministic Confidence Calibration & Cross-Source Corroboration
- [ ] Enforce deterministic Layer B pre-filter: candidate events must match asset ticker/protocol/sector and fall strictly inside `[T - 2h, T + 30m]` before calling Gemini.
- [ ] Implement cross-source corroboration across CoinGecko News, RSS, GitHub, and Helius (boost when $\ge 2$ independent sources confirm; cap `< 60%` or assign `MARKET_BETA` on single weak RSS hit during broad market moves).
- [ ] Replace LLM-invented confidence scores with the deterministic 0–100 formula:
  $$\text{Confidence} = 100 \times \left(0.35 \cdot S_{\text{source}} + 0.30 \cdot S_{\text{time}} + 0.20 \cdot S_{\text{beta}} + 0.15 \cdot S_{\text{corroboration}}\right)$$
  - $S_{\text{source}}$: Helius RPC / GitHub Release = `1.0`, CoinGecko News = `0.8`, Macro RSS = `0.6`
  - $S_{\text{time}}$: `1.0` ($\le 30\text{m}$), `0.7` ($\le 2\text{h}$), `0.4` ($> 2\text{h}$)
  - $S_{\text{beta}}$: `1.0` ($|Z_{\text{res}}| > 2.5$), else `0.5`
  - $S_{\text{corroboration}}$: `1.0` ($\ge 2$ independent sources), `0.4` (single source)
- [ ] Enforce Discord/Telegram webhook dispatch only when $\text{Confidence} \ge 80$.
- [ ] Document the exact confidence formula in `README.md` and `/api-reference`.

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
