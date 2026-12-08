const API_BASE = "http://localhost:4000";

interface SidePanelAsset {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  chain: string;
  market: {
    priceUsd: number;
    change24hPct: number;
    change7dPct?: number;
    marketCapUsd?: number;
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

const selectEl = document.getElementById("asset-select") as HTMLSelectElement | null;
const contentEl = document.getElementById("content");
const refreshBtn = document.getElementById("refresh-btn");

let allAssets: SidePanelAsset[] = [];

function fmtPct(v?: number): string {
  if (v === undefined || Number.isNaN(v)) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtUsd(v?: number): string {
  if (v === undefined || Number.isNaN(v)) return "—";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v >= 1 ? v.toFixed(2) : v.toFixed(4)}`;
}

async function renderAsset(asset: SidePanelAsset): Promise<void> {
  if (!contentEl) return;
  const chg24 = asset.market?.change24hPct;
  const chg7d = asset.market?.change7dPct;
  const attr = asset.latestAttribution;

  let dnaHtml = '<div class="muted">Loading 90-day Volatility DNA...</div>';
  try {
    const dnaRes = await fetch(`${API_BASE}/api/v1/attributions/${encodeURIComponent(asset.id)}/dna?days=90`);
    if (dnaRes.ok) {
      const dna = (await dnaRes.json()) as {
        totalSignificantMoves: number;
        breakdown: Array<{ category: string; sharePct: number; eventCount: number }>;
      };
      if (dna.totalSignificantMoves > 0) {
        dnaHtml = dna.breakdown
          .slice(0, 4)
          .map(
            (b) =>
              `<div style="display:flex;justify-content:space-between;margin-top:4px;"><span>${b.category}</span><strong>${b.sharePct}% (${b.eventCount})</strong></div>`,
          )
          .join("");
      } else {
        dnaHtml = '<div class="muted">No >5% moves stored yet.</div>';
      }
    }
  } catch {
    dnaHtml = '<div class="muted">DNA unavailable.</div>';
  }

  contentEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <strong style="font-size:16px;">${asset.symbol}</strong>
        <strong style="font-size:15px;">${fmtUsd(asset.market?.priceUsd)}</strong>
      </div>
      <div class="muted" style="margin-bottom:8px;">${asset.name} • ${asset.sector} • MCap ${fmtUsd(asset.market?.marketCapUsd)}</div>
      <div style="display:flex;gap:14px;font-weight:700;">
        <span style="color:${(chg24 ?? 0) >= 0 ? "#22c55e" : "#ef4444"}">24h: ${fmtPct(chg24)}</span>
        <span style="color:${(chg7d ?? 0) >= 0 ? "#22c55e" : "#ef4444"}">7d: ${fmtPct(chg7d)}</span>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span class="pill">${attr ? `${attr.attribution.primaryCatalystTag} • ${attr.attribution.confidenceScore}%` : "NORMAL REGIME"}</span>
        <span class="muted">${attr ? `${attr.anomaly.zScore > 0 ? "+" : ""}${attr.anomaly.zScore}σ` : "Calm"}</span>
      </div>
      <p style="margin:0;line-height:1.45;color:#cbd5e1;">
        ${attr ? attr.attribution.explanation : "No abnormal volatility spike detected in the latest scan."}
      </p>
    </div>

    <div class="card">
      <div style="font-weight:700;margin-bottom:6px;">90-Day Volatility DNA</div>
      ${dnaHtml}
    </div>
  `;
}

async function init(): Promise<void> {
  if (!contentEl || !selectEl) return;
  try {
    const res = await fetch(`${API_BASE}/api/v1/screener`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { assets: SidePanelAsset[] };
    allAssets = data.assets;

    selectEl.innerHTML = allAssets
      .map(
        (a) =>
          `<option value="${a.id}">${a.symbol} — ${a.name}${a.latestAttribution ? " ⚡" : ""}</option>`,
      )
      .join("");

    // Default to SOL or first asset with an active attribution
    const preferred =
      allAssets.find((a) => a.id === "solana") ?? allAssets[0];
    if (preferred) {
      selectEl.value = preferred.id;
      await renderAsset(preferred);
    }
  } catch (err) {
    contentEl.innerHTML = `<div class="card" style="color:#fca5a5;">Cannot reach API at ${API_BASE}. Run <code>npm run dev:api</code> first.<br/><br/>${err instanceof Error ? err.message : String(err)}</div>`;
  }
}

selectEl?.addEventListener("change", () => {
  const found = allAssets.find((a) => a.id === selectEl.value);
  if (found) void renderAsset(found);
});

refreshBtn?.addEventListener("click", () => {
  void init();
});

void init();
