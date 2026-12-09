const WEB_APP_URL = "https://solvision-web.vercel.app";
const DEFAULT_API_BASE = "https://sol-vision.onrender.com";

interface PopupAsset {
  id: string;
  symbol: string;
  name: string;
  category: string;
  sector: string;
  chain: string;
  market: {
    priceUsd: number;
    change1hPct?: number;
    change24hPct: number;
    change7dPct?: number;
    marketCapUsd?: number;
    volume24hUsd?: number;
  } | null;
  latestAttribution: {
    anomaly: {
      returnPct: number;
      zScore: number;
      detectedAt: string;
    };
    attribution: {
      primaryCatalystTag: string;
      confidenceScore: number;
      explanation: string;
      sources: Array<{ title: string; sourceName: string; url?: string }>;
    };
  } | null;
}

interface OhlcvCandle {
  timestampMs: number;
  close: number;
  high: number;
  low: number;
}

interface NewsItem {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl?: string;
  catalystCategory: string;
  occurredAt: string;
  affectedTokens: Array<{ symbol: string; change24hPct?: number }>;
}

const selectEl = document.getElementById("asset-select") as HTMLSelectElement | null;
const searchInput = document.getElementById("search-input") as HTMLInputElement | null;
const contentEl = document.getElementById("content");
const countEl = document.getElementById("asset-count");
const refreshBtn = document.getElementById("refresh-btn");
const tabAssetsBtn = document.getElementById("tab-assets");
const tabNewsBtn = document.getElementById("tab-news");
const assetsControlsEl = document.getElementById("assets-controls");
const categoryPillsEl = document.getElementById("category-pills");
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const apiUrlInput = document.getElementById("api-url-input") as HTMLInputElement | null;
const saveApiBtn = document.getElementById("save-api-btn");

let apiBase = DEFAULT_API_BASE;
let allAssets: PopupAsset[] = [];
let activeCategory = "all";
let activeTab: "assets" | "news" = "assets";
let activeWindow: "24h" | "7d" | "1m" | "1y" = "7d";
let selectedAssetId = "solana";

function fmtPct(v?: number | null): string {
  if (v === undefined || v === null || Number.isNaN(v)) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtUsd(v?: number | null): string {
  if (v === undefined || v === null || Number.isNaN(v)) return "—";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  if (v >= 0.01) return `$${v.toFixed(4)}`;
  return `$${v.toFixed(6)}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadStoredApiBase(): Promise<string> {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    return new Promise((resolve) => {
      chrome.storage.local.get(["solvisionApiBase"], (res) => {
        const stored = typeof res.solvisionApiBase === "string" ? res.solvisionApiBase.trim() : "";
        resolve((stored || DEFAULT_API_BASE).replace(/\/+$/, ""));
      });
    });
  }
  return DEFAULT_API_BASE;
}

async function saveStoredApiBase(url: string): Promise<void> {
  const cleaned = url.trim().replace(/\/+$/, "") || DEFAULT_API_BASE;
  apiBase = cleaned;
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await new Promise<void>((resolve) => {
      chrome.storage.local.set({ solvisionApiBase: cleaned }, () => resolve());
    });
  }
}

function buildPriceChartSvg(candles: OhlcvCandle[]): string {
  if (candles.length < 2) {
    return `<div class="muted" style="text-align:center;padding:24px 0;">Price history warming up...</div>`;
  }

  const width = 352;
  const height = 104;
  const padX = 4;
  const padY = 8;

  const closes = candles.map((c) => c.close);
  const minPrice = Math.min(...closes);
  const maxPrice = Math.max(...closes);
  const range = maxPrice - minPrice || minPrice * 0.01 || 1;

  const first = closes[0]!;
  const last = closes[closes.length - 1]!;
  const pctChange = first > 0 ? ((last - first) / first) * 100 : 0;
  const isUp = last >= first;
  const stroke = isUp ? "#22c55e" : "#ef4444";
  const gradId = isUp ? "svGradUp" : "svGradDown";

  const pts = candles.map((c, idx) => {
    const x = padX + (idx / (candles.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (c.close - minPrice) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${pts[pts.length - 1]!.x.toFixed(1)},${height} L${pts[0]!.x.toFixed(1)},${height} Z`;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:10px;color:#94a3b8;">
      <span>L: <strong style="color:#cbd5e1;">${fmtUsd(minPrice)}</strong> · H: <strong style="color:#cbd5e1;">${fmtUsd(maxPrice)}</strong></span>
      <span class="${isUp ? "pos" : "neg"}" style="font-weight:700;">${activeWindow.toUpperCase()}: ${fmtPct(pctChange)}</span>
    </div>
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" style="display:block;overflow:visible;">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${stroke}" stop-opacity="0.32" />
          <stop offset="100%" stop-color="${stroke}" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#${gradId})" />
      <path d="${linePath}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${pts[pts.length - 1]!.x.toFixed(1)}" cy="${pts[pts.length - 1]!.y.toFixed(1)}" r="3" fill="${stroke}" />
    </svg>
  `;
}

function getFilteredAssets(): PopupAsset[] {
  const q = (searchInput?.value ?? "").trim().toLowerCase();
  return allAssets
    .filter((a) => (activeCategory === "all" ? true : a.category === activeCategory))
    .filter((a) =>
      !q
        ? true
        : a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.sector.toLowerCase().includes(q),
    )
    .sort((a, b) => (b.market?.marketCapUsd ?? 0) - (a.market?.marketCapUsd ?? 0));
}

function populateSelect(): PopupAsset | null {
  if (!selectEl) return null;
  const filtered = getFilteredAssets();
  if (countEl) countEl.textContent = `${filtered.length} assets`;

  selectEl.innerHTML = filtered
    .map(
      (a) =>
        `<option value="${a.id}">${a.symbol} — ${a.name} (${fmtUsd(a.market?.priceUsd)})${a.latestAttribution ? " ⚡" : ""}</option>`,
    )
    .join("");

  const found =
    filtered.find((a) => a.id === selectedAssetId) ??
    filtered.find((a) => a.id === "solana") ??
    filtered[0] ??
    null;

  if (found) {
    selectedAssetId = found.id;
    selectEl.value = found.id;
  }
  return found;
}

async function renderAsset(asset: PopupAsset): Promise<void> {
  if (!contentEl) return;
  const chg1h = asset.market?.change1hPct;
  const chg24 = asset.market?.change24hPct;
  const chg7d = asset.market?.change7dPct;
  const attr = asset.latestAttribution;

  contentEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
        <div>
          <strong style="font-size:15px;color:#f8fafc;">${escapeHtml(asset.symbol)}</strong>
          <span class="muted" style="margin-left:5px;">${escapeHtml(asset.name)}</span>
        </div>
        <strong style="font-size:15px;color:#f8fafc;">${fmtUsd(asset.market?.priceUsd)}</strong>
      </div>
      <div class="muted" style="display:flex;justify-content:space-between;margin-top:3px;">
        <span>${escapeHtml(asset.sector)}</span>
        <span>MCap ${fmtUsd(asset.market?.marketCapUsd)}</span>
      </div>
      <div style="display:flex;gap:12px;margin-top:7px;font-weight:700;font-size:11px;">
        <span class="${(chg1h ?? 0) >= 0 ? "pos" : "neg"}">1h: ${fmtPct(chg1h)}</span>
        <span class="${(chg24 ?? 0) >= 0 ? "pos" : "neg"}">24h: ${fmtPct(chg24)}</span>
        <span class="${(chg7d ?? 0) >= 0 ? "pos" : "neg"}">7d: ${fmtPct(chg7d)}</span>
      </div>

      <div class="chart-box">
        <div class="chart-header">
          <span class="muted" style="font-weight:700;color:#cbd5e1;">Price Chart</span>
          <div class="tf-row">
            ${(["24h", "7d", "1m", "1y"] as const)
              .map(
                (tf) =>
                  `<button type="button" class="tf-btn ${activeWindow === tf ? "active" : ""}" data-tf="${tf}">${tf.toUpperCase()}</button>`,
              )
              .join("")}
          </div>
        </div>
        <div id="chart-canvas" class="muted" style="text-align:center;padding:24px 0;">Loading chart...</div>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="tag">${attr ? `${escapeHtml(attr.attribution.primaryCatalystTag)} • ${attr.attribution.confidenceScore}%` : "NORMAL REGIME"}</span>
        <span class="muted">${attr ? `${attr.anomaly.zScore > 0 ? "+" : ""}${attr.anomaly.zScore}σ` : "Calm"}</span>
      </div>
      <p style="margin:0;line-height:1.45;color:#cbd5e1;">
        ${escapeHtml(attr ? attr.attribution.explanation : "No abnormal volatility spike detected in the latest scan.")}
      </p>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
        <span class="muted">${attr?.attribution.sources?.[0]?.sourceName ? escapeHtml(attr.attribution.sources[0].sourceName) : "Live CoinGecko feed"}</span>
        <a href="${WEB_APP_URL}/assets/${encodeURIComponent(asset.id)}" target="_blank" rel="noreferrer" style="font-weight:700;">
          Full Deep Dive ↗
        </a>
      </div>
    </div>

    <div class="card">
      <div style="font-weight:700;margin-bottom:5px;color:#f8fafc;">90-Day Volatility DNA</div>
      <div id="dna-box" class="muted">Loading DNA profile...</div>
    </div>
  `;

  // Wire timeframe buttons
  contentEl.querySelectorAll<HTMLButtonElement>(".tf-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tf = btn.dataset.tf as typeof activeWindow;
      if (tf && tf !== activeWindow) {
        activeWindow = tf;
        void renderAsset(asset);
      }
    });
  });

  // Load price candles + 90-day DNA in parallel
  const chartBox = document.getElementById("chart-canvas");
  const dnaBox = document.getElementById("dna-box");

  const chartTask = fetch(
    `${apiBase}/api/v1/screener/${encodeURIComponent(asset.id)}/volatility?window=${activeWindow}`,
  )
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { candles?: OhlcvCandle[] } | null) => {
      if (chartBox) {
        chartBox.innerHTML = buildPriceChartSvg(data?.candles ?? []);
      }
    })
    .catch(() => {
      if (chartBox) {
        chartBox.innerHTML = `<div class="muted" style="text-align:center;padding:20px 0;">Chart unavailable</div>`;
      }
    });

  const dnaTask = fetch(
    `${apiBase}/api/v1/attributions/${encodeURIComponent(asset.id)}/dna?days=90`,
  )
    .then((r) => (r.ok ? r.json() : null))
    .then(
      (
        dna: {
          totalSignificantMoves: number;
          breakdown: Array<{ category: string; sharePct: number; eventCount: number }>;
        } | null,
      ) => {
        if (!dnaBox) return;
        if (dna && dna.totalSignificantMoves > 0) {
          dnaBox.innerHTML = dna.breakdown
            .slice(0, 4)
            .map(
              (b) =>
                `<div style="display:flex;justify-content:space-between;margin-top:4px;color:#cbd5e1;"><span>${escapeHtml(b.category)}</span><strong>${b.sharePct}% (${b.eventCount})</strong></div>`,
            )
            .join("");
        } else {
          dnaBox.textContent = "No >5% moves recorded yet.";
        }
      },
    )
    .catch(() => {
      if (dnaBox) dnaBox.textContent = "DNA unavailable.";
    });

  await Promise.all([chartTask, dnaTask]);
}

async function renderNewsTab(): Promise<void> {
  if (!contentEl) return;
  contentEl.innerHTML = `<div class="card muted">Loading live deduplicated catalyst news...</div>`;
  try {
    const res = await fetch(`${apiBase}/api/v1/news/impact`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { items?: NewsItem[] };
    const items = (data.items ?? []).slice(0, 8);

    if (items.length === 0) {
      contentEl.innerHTML = `<div class="card muted">No recent catalyst news available yet.</div>`;
      return;
    }

    contentEl.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="color:#f8fafc;">Latest Catalyst News</strong>
          <a href="${WEB_APP_URL}/news" target="_blank" rel="noreferrer" style="font-size:11px;font-weight:700;">All News ↗</a>
        </div>
        ${items
          .map((item) => {
            const tokensHtml = item.affectedTokens
              .slice(0, 3)
              .map(
                (t) =>
                  `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:#0f172a;border:1px solid #263248;margin-right:4px;">${escapeHtml(t.symbol)} <span class="${(t.change24hPct ?? 0) >= 0 ? "pos" : "neg"}">${fmtPct(t.change24hPct)}</span></span>`,
              )
              .join("");
            return `
              <div class="news-item">
                <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:3px;">
                  <span class="tag">${escapeHtml(item.catalystCategory)}</span>
                  <span class="muted">${escapeHtml(item.sourceName)}</span>
                </div>
                <div style="font-weight:600;color:#f1f5f9;line-height:1.35;margin-bottom:4px;">
                  ${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noreferrer" style="color:#f1f5f9;">${escapeHtml(item.title)}</a>` : escapeHtml(item.title)}
                </div>
                <div>${tokensHtml}</div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  } catch (err) {
    contentEl.innerHTML = `<div class="card" style="color:#fca5a5;">Could not load news from ${escapeHtml(apiBase)}.<br/>${escapeHtml(err instanceof Error ? err.message : String(err))}</div>`;
  }
}

async function init(): Promise<void> {
  apiBase = await loadStoredApiBase();
  if (apiUrlInput) apiUrlInput.value = apiBase;

  if (activeTab === "news") {
    await renderNewsTab();
    return;
  }

  if (!contentEl) return;
  try {
    const res = await fetch(`${apiBase}/api/v1/screener`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { assets?: PopupAsset[] };
    allAssets = data.assets ?? [];

    const selected = populateSelect();
    if (selected) {
      await renderAsset(selected);
    } else {
      contentEl.innerHTML = `<div class="card muted">No assets matched your filter.</div>`;
    }
  } catch (err) {
    contentEl.innerHTML = `<div class="card" style="color:#fca5a5;">Cannot reach SolVision API at <code>${escapeHtml(apiBase)}</code>.<br/><br/>Click ⚙ above to set your Render API URL, or start local API.<br/><span class="muted">${escapeHtml(err instanceof Error ? err.message : String(err))}</span></div>`;
  }
}

selectEl?.addEventListener("change", () => {
  selectedAssetId = selectEl.value;
  const found = allAssets.find((a) => a.id === selectedAssetId);
  if (found) void renderAsset(found);
});

searchInput?.addEventListener("input", () => {
  const found = populateSelect();
  if (found) void renderAsset(found);
});

categoryPillsEl?.querySelectorAll<HTMLButtonElement>(".pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeCategory = btn.dataset.cat ?? "all";
    categoryPillsEl
      .querySelectorAll(".pill-btn")
      .forEach((b) => b.classList.toggle("active", b === btn));
    const found = populateSelect();
    if (found) void renderAsset(found);
  });
});

tabAssetsBtn?.addEventListener("click", () => {
  activeTab = "assets";
  tabAssetsBtn.classList.add("active");
  tabNewsBtn?.classList.remove("active");
  if (assetsControlsEl) assetsControlsEl.style.display = "grid";
  void init();
});

tabNewsBtn?.addEventListener("click", () => {
  activeTab = "news";
  tabNewsBtn.classList.add("active");
  tabAssetsBtn?.classList.remove("active");
  if (assetsControlsEl) assetsControlsEl.style.display = "none";
  void renderNewsTab();
});

settingsBtn?.addEventListener("click", () => {
  settingsPanel?.classList.toggle("open");
});

saveApiBtn?.addEventListener("click", async () => {
  if (!apiUrlInput) return;
  await saveStoredApiBase(apiUrlInput.value);
  settingsPanel?.classList.remove("open");
  void init();
});

refreshBtn?.addEventListener("click", () => {
  void init();
});

void init();
