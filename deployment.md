# SolVision — Vercel & Production Deployment Guide

This guide covers deploying **SolVision** (`apps/web`) publicly on **Vercel**, securing all API keys (`CoinGecko`, `Helius`, `Gemini`), preventing token/quota overuse under public traffic, and handling backend hosting (`apps/api`).

---

## 1. Architecture Choice: Why `apps/web` Goes on Vercel & How to Host `apps/api`

SolVision is an npm-workspaces monorepo with two runtime apps:

| App | Stack | Runtime Characteristics |
| --- | --- | --- |
| **`apps/web`** (`@cvae/web`) | Next.js 15 App Router + React 19 | **Stateless frontend.** Zero private API keys. Communicates only with `NEXT_PUBLIC_API_URL`. Ideal for **Vercel**. |
| **`apps/api`** (`@cvae/api`) | Hono REST API + `node:sqlite` + `VolatilityPoller` | **Stateful backend.** Holds secret keys, runs a background poller, caches CoinGecko/News/Helius feeds, and writes 90-day attribution history to `data/cvae.sqlite`. |

> **Important Vercel Serverless Constraint:** Vercel's serverless filesystem is **ephemeral and read-only** (except `/tmp`), and `setInterval()` background polling stops between requests. Because `apps/api` currently uses a local SQLite file (`node:sqlite`) and an in-process poller, you have two clean deployment options:

### Option A — Recommended for Hackathon / Fast Production Launch (Zero Code Changes)
- **Frontend (`apps/web`) → Vercel** (Free Hobby or Pro tier, global edge CDN, instant HTTPS).
- **Backend (`apps/api`) → Railway, Render, or Fly.io** (Node 22 container with a small persistent disk mounted at `/app/data` for `data/cvae.sqlite`).
- **Why this is best:** Preserves `node:sqlite`, background `VolatilityPoller`, in-memory rate-limiting/SWR caches, and 90-day DNA history out of the box with zero refactor.

### Option B — Strict Vercel-Only Deployment (Single Platform)
If you must host **both** frontend and backend exclusively on Vercel:
1. Mount the Hono `createApp()` router inside a Next.js Route Handler at `apps/web/src/app/api/[...route]/route.ts` using `hono/vercel` (`handle(app)`).
2. Set `DISABLE_AUTO_POLL=true` (serverless functions cannot run `setInterval`).
3. Configure **Upstash Redis** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — already supported in `packages/coingecko/src/cache.ts`) so CoinGecko & News caches survive across cold starts.
4. Replace local SQLite with **Supabase PostgreSQL** or **Turso/libSQL** (`packages/db/src/schema.sql` is already Postgres-compatible).
5. Add a `vercel.json` **Vercel Cron Job** (every 5 minutes) calling `POST /api/v1/screener/sync` authenticated via `Authorization: Bearer $CRON_SECRET` (set `SYNC_SECRET` to match `CRON_SECRET`).

---

## 2. Step-by-Step: Deploying `apps/web` to Vercel

### Prerequisites
- Push this repository to **GitHub** (verify `.env.local` and `data/*.sqlite` are NOT committed — both are already in `.gitignore`).
- Ensure your backend API (`apps/api`) is deployed and reachable over HTTPS (e.g. `https://SolVision-api.up.railway.app`).

### Step 1 & 2: Configure Root Directory & Build Settings in Vercel
In **Project Settings → General**, choose **one** of these two matching setups (do **not** mix them):

#### Setup A (Recommended — Root Directory set to `apps/web`)
- **Root Directory:** `apps/web`
- **Framework Preset:** `Next.js`
- **Node.js Version:** `22.x`
- **Install Command:** `npm install` *(or leave default)*
- **Build Command:** `npm run build` *(or leave default `next build`)*
- **Output Directory:** **Leave default (`.next`) — turn OFF Override**

#### Setup B (Root Directory left empty / `.`)
- **Root Directory:** *(empty)*
- **Framework Preset:** `Next.js`
- **Node.js Version:** `22.x`
- **Install Command:** `npm install`
- **Build Command:** `npm run build --workspace=@cvae/web`
- **Output Directory:** `apps/web/.next`

> **Common Error:** If Root Directory is `apps/web` **and** Output Directory is `apps/web/.next`, Vercel combines them into `apps/web/apps/web/.next` and fails with `NEXT_OUTPUT_DIR_MISSING`. Always leave Output Directory as default (`.next`) when Root Directory is `apps/web`.

### Step 3: Set Frontend Environment Variables (Vercel Dashboard)
In **Project Settings → Environment Variables** (Production & Preview):

| Variable | Value | Scope |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://<your-api-domain>` (no trailing slash) | Production, Preview |

> **Security Rule:** **NEVER** add `COINGECKO_API_KEY`, `HELIUS_API_KEY`, `SOLANA_RPC_URL`, `GEMINI_API_KEY`, `SYNC_SECRET`, or webhook URLs to the Vercel frontend project! `apps/web` never needs them and any `NEXT_PUBLIC_*` variable is bundled into public browser JS.

### Step 4: Deploy & Verify Frontend
1. Click **Deploy**.
2. Once live (e.g. `https://SolVision.vercel.app`), copy the exact production URL (and any custom domain) — you will lock the backend's `ALLOWED_ORIGINS` to this URL in Section 3.

---

## 3. Step-by-Step: Deploying `apps/api` (Railway / Render / Fly.io)

1. Create a new Web Service connected to the same GitHub repository.
2. **Runtime:** Node 22 (`node -v` >= `22.12.0` for built-in `node:sqlite`).
3. **Install Command:** `npm install`
4. **Start Command:** `npm run dev:api` *(or compile & run `npx tsx apps/api/src/index.ts`)*.
5. **Persistent Disk / Volume:** Mount a 1 GB volume at `./data` (so `DATABASE_URL=file:./data/cvae.sqlite` survives redeploys).
6. **One-Time Seed / Backfill:** After first deploy, run `npm run backfill:dna` once inside the service shell (or upload your pre-seeded `data/cvae.sqlite`) so the 90-day Volatility DNA charts are populated immediately.
7. **Set Backend Environment Variables** (all secret values stay strictly server-side):

```env
NODE_ENV=production
API_PORT=4000
ALLOWED_ORIGINS=https://SolVision.vercel.app
SYNC_SECRET=<generate-a-32-byte-random-hex-string>
RATE_LIMIT_RPM=90
DISABLE_AUTO_POLL=false

COINGECKO_API_KEY=<your-pro-key>
COINGECKO_API_TIER=pro
COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3

HELIUS_API_KEY=<your-helius-key>
SOLANA_RPC_URL=https://mainnet.helius-rpc.com/?api-key=<your-helius-key>

LLM_PROVIDER=gemini
GEMINI_API_KEY=<your-gemini-key>
GEMINI_MODEL=gemini-3.5-flash-lite

DATABASE_URL=file:./data/cvae.sqlite
UPSTASH_REDIS_REST_URL=<optional-upstash-url>
UPSTASH_REDIS_REST_TOKEN=<optional-upstash-token>
```

> **Generate a strong `SYNC_SECRET`:**
> ```powershell
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

---

## 4. Key & Secret Security Matrix

| Secret / Variable | Where It Lives | Exposed to Browser? | Leak Prevention Built In |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Vercel (`apps/web`) | Yes (public API URL) | Contains no credentials. |
| `COINGECKO_API_KEY` | Backend (`apps/api`) only | **Never** | Sent only in server-side `x-cg-pro-api-key` header. |
| `HELIUS_API_KEY` / `SOLANA_RPC_URL` | Backend (`apps/api`) only | **Never** | `helius.ts` catches network errors and strips/redacts URL query strings (`?api-key=`) so keys never leak into error logs or HTTP responses. |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Backend (`apps/api`) only | **Never** | `llm-adapters.ts` wraps fetches with timeout & sanitized errors so `?key=` never appears in stack traces. |
| `SYNC_SECRET` | Backend (`apps/api`) only | **Never** | Required in `X-Sync-Secret` or `Authorization: Bearer` header to trigger manual syncs, live webhook dispatches, or `?refresh=1` cache bypasses. |
| `ALLOWED_ORIGINS` | Backend (`apps/api`) only | N/A | Restricts browser CORS to your exact Vercel domain(s) in production. |

### Git Hygiene Check Before Pushing
Run this command locally before every push to confirm no secrets are tracked:
```powershell
git status --ignored
git grep -E "CG-[A-Za-z0-9]{15,}|AIzaSy[A-Za-z0-9_-]{20,}" -- . ":!.env*"
```
Expected result: **zero matches**.

---

## 5. Public Access & Preventing API / LLM Token Overuse

Public users browsing a hackathon demo can accidentally (or maliciously) hammer endpoints and burn through CoinGecko credits, Helius RPC credits, or Gemini LLM tokens. SolVision already includes **six layers of protection**:

### Layer 1 — Read Traffic Never Triggers LLM Calls
- Public read endpoints (`GET /api/v1/screener`, `/api/v1/attributions`, `/api/v1/news/impact`, `/api/v1/radar/upcoming`, `/api/v1/screener/:assetId/volatility`) **only read from SQLite or cached feeds**.
- Even if 1,000 users refresh the page simultaneously, **0 Gemini tokens** are spent per page view.
- Gemini is invoked **only** by the background poller (`VolatilityPoller`) when a genuine statistical anomaly (`|Z| >= 2.5` or `>= 5%` move) occurs **and** cannot be explained deterministically as `MARKET_BETA` or `UNATTRIBUTED`.

### Layer 2 — Locked Expensive Endpoints (`SYNC_SECRET` + Cooldown + Single-Flight Lock)
- `POST /api/v1/screener/sync`, `POST /api/v1/webhooks/dispatch`, and `GET /api/v1/news/impact?refresh=1` are guarded by `isAuthorizedSyncRequest()` in `apps/api/src/middleware/security.ts`.
- When `SYNC_SECRET` is set in production, anonymous public requests to these endpoints return `401 Unauthorized` (or ignore `?refresh=1` and serve cached news).
- Even authorized sync calls are protected by a **single-flight promise lock** (concurrent calls share one run) and a **45-second manual sync cooldown** (30s for news refresh).

### Layer 3 — Multi-Tier Upstream Caching (Independent of Visitor Count)
| Upstream | Cache TTL | Effect Under Public Load |
| --- | --- | --- |
| CoinGecko `/coins/markets` (30 assets) | 60s (`packages/coingecko/src/cache.ts`) | Max 1 upstream call/min regardless of concurrent users. |
| CoinGecko OHLCV / Market Charts | 5m – 60m | Deep Dive timeframe clicks reuse cached candles. |
| News Impact & Risk Radar (`/news/impact`, `/radar/upcoming`) | 5m Stale-While-Revalidate (SWR) | Instant responses; at most 1 CoinGecko News + RSS refresh every 5 min. |
| Helius Solana Epoch & Wallet Scan | Cached per poll + on-demand per user wallet | Only scans when user submits a valid Base58 Solana address (rate-limited per IP). |

### Layer 4 — Per-IP Rate Limiting (`RATE_LIMIT_RPM`)
- `createIpRateLimiter()` in `apps/api/src/middleware/security.ts` caps each client IP at **`90 requests / minute`** (configurable via `RATE_LIMIT_RPM`) and returns `429 Too Many Requests` with `Retry-After`.
- Expired IP buckets are automatically pruned every 2 minutes to prevent memory leaks.

### Layer 5 — Strict CORS Allow-List (`ALLOWED_ORIGINS`)
- Setting `ALLOWED_ORIGINS=https://SolVision.vercel.app` blocks third-party websites from piggybacking on your backend API from their users' browsers.
- *(Note: If you also want the Chrome Extension to work against the production API, add `chrome-extension://<your-extension-id>` to `ALLOWED_ORIGINS`.)*

### Layer 6 — Provider-Side Hard Spend & Quota Caps (Must Configure in Dashboards)
Always set hard ceilings at the API provider level as a final safety net:
1. **Google AI Studio (Gemini):** Set a daily request/token quota cap on your `GEMINI_API_KEY` and disable pay-as-you-go billing auto-overages if running on free/hackathon credits.
2. **Helius Dashboard:** Enable credit usage alerts and set a monthly credit cap on your RPC key; restrict RPC methods if desired.
3. **CoinGecko Developer Dashboard:** Monitor monthly call credit usage (Analyst plan: 500 RPM / 500k monthly calls). With 60s market caching + 5m news SWR, SolVision uses **< 60,000 calls/month** even running 24/7.
4. **Vercel Dashboard:** Enable **Spend Management** (Pro) or stay on Hobby plan (hard usage caps, $0 surprise bills), and enable **Vercel Attack Challenge Mode** if needed during public demo traffic.

---

## 6. Pre-Launch & Post-Deploy Verification Checklist

### Before Deployment (Local)
- [ ] `.env.example` exists with placeholder values only (no real keys).
- [ ] `npm run typecheck` passes across all 8 workspaces.
- [ ] `npm run test` passes all `@cvae/db` and `@cvae/engine` unit tests.
- [ ] `npm run build --workspace=@cvae/web` compiles all routes with zero errors.
- [ ] `npm run verify:keys` confirms CoinGecko, Helius, and Gemini keys are healthy.

### After Deployment (Live Production)
- [ ] `GET https://<api-domain>/health` returns `{ "status": "ok" }`.
- [ ] `POST https://<api-domain>/api/v1/screener/sync` **without** `X-Sync-Secret` returns `401 Unauthorized`.
- [ ] `POST https://<api-domain>/api/v1/screener/sync` **with** `X-Sync-Secret` returns `200 OK`.
- [ ] Open `https://<vercel-domain>` in Chrome DevTools → Network tab:
  - Screener loads all 30 assets sorted by Market Cap.
  - News Hub (`/news`) loads deduplicated categorized stories with zero React hydration/style warnings.
  - Deep Dive (`/assets/solana`) renders the TradingView chart and token search bar.
  - Connect & disconnect Phantom/Solflare wallet in top-right header — confirm **My Assets** clears immediately in parallel on disconnect.
  - Inspect browser DevTools Sources/Network — confirm **zero** private keys appear in any bundle or response.
- [ ] Test mobile viewport (`390×844` iPhone / `768×1024` iPad) in DevTools:
  - Full-width responsive layout with no horizontal page overflow.
  - Screener table scrolls horizontally smoothly with sticky Asset column.
  - Top header mega-dropdown stays inside viewport and scrolls cleanly.
- [ ] Confirm `"Data powered by CoinGecko API"` attribution badge is clearly visible on all pages (required by CoinGecko hackathon rules).
