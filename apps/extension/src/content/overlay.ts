/**
 * Chrome MV3 Content Script (self-contained — zero ES imports for direct MV3 execution).
 * 1. Detects token tickers ($SOL, $ZEC, $TSLAx, $NVDAx, etc.) and Solana mint addresses
 *    on CoinGecko, DexScreener, Birdeye, Jupiter, and X/Twitter.
 * 2. Mounts a non-intrusive Shadow DOM floating pill ("Why is $SOL moving?")
 *    that expands into a catalyst breakdown card with CoinGecko attribution.
 * 3. On X/Twitter, attaches hover tooltips to cashtags ($SOL, $BTC, $ZEC, etc.).
 */
(() => {
  const CASHTAG_RE = /\$([A-Za-z][A-Za-z0-9]{1,9})\b/g;
  const SOLANA_MINT_RE = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;
  const COINGECKO_COIN_RE = /coingecko\.com\/en\/coins\/([a-z0-9-]+)/i;

  interface OverlayAsset {
    id: string;
    symbol: string;
    name: string;
    market: {
      priceUsd: number;
      change24hPct: number;
      change7dPct?: number;
    } | null;
    latestAttribution: {
      anomaly: {
        returnPct: number;
        zScore: number;
      };
      attribution: {
        primaryCatalystTag: string;
        confidenceScore: number;
        explanation: string;
      };
    } | null;
  }

  function extractContext(): { tickers: string[]; addresses: string[] } {
    const url = window.location.href;
    const tickers = new Set<string>();
    const addresses = new Set<string>();

    const cgMatch = url.match(COINGECKO_COIN_RE);
    if (cgMatch?.[1]) tickers.add(cgMatch[1]);

    for (const m of window.location.pathname.matchAll(SOLANA_MINT_RE)) {
      if (m[0]) addresses.add(m[0]);
    }

    const sample = `${document.title} ${(document.body?.innerText ?? "").slice(0, 3500)}`;
    for (const m of sample.matchAll(CASHTAG_RE)) {
      if (m[1]) tickers.add(m[1].toUpperCase());
    }

    return {
      tickers: [...tickers].slice(0, 10),
      addresses: [...addresses].slice(0, 5),
    };
  }

  function formatPct(v?: number): string {
    if (v === undefined || Number.isNaN(v)) return "—";
    return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
  }

  function mountFloatingPill(asset: OverlayAsset): void {
    const existing = document.getElementById("cvae-floating-root");
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = "cvae-floating-root";
    host.style.position = "fixed";
    host.style.bottom = "20px";
    host.style.right = "20px";
    host.style.zIndex = "2147483647";
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });
    const attr = asset.latestAttribution;
    const chg24 = asset.market?.change24hPct;
    const moveColor = (chg24 ?? 0) >= 0 ? "#22c55e" : "#ef4444";

    shadow.innerHTML = `
      <style>
        .wrap { font-family: ui-sans-serif, system-ui, sans-serif; color: #e2e8f0; }
        .pill {
          display: inline-flex; align-items: center; gap: 8px;
          background: #0b1222; color: #f8fafc;
          border: 1px solid #334155; border-radius: 999px;
          padding: 8px 14px; font-size: 13px; font-weight: 600;
          cursor: pointer; box-shadow: 0 10px 28px rgba(0,0,0,0.45);
        }
        .pill:hover { border-color: #60a5fa; }
        .dot { width: 8px; height: 8px; border-radius: 50%; background: ${moveColor}; }
        .card {
          display: none; width: 320px; margin-bottom: 10px;
          background: #0b1222; border: 1px solid #334155; border-radius: 14px;
          padding: 14px; box-shadow: 0 18px 40px rgba(0,0,0,0.6);
        }
        .card.open { display: block; }
        .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .tag {
          display: inline-block; padding: 2px 8px; border-radius: 6px;
          background: rgba(59,130,246,0.2); border: 1px solid rgba(59,130,246,0.5);
          font-size: 11px; font-weight: 700;
        }
        .desc { font-size: 12px; color: #cbd5e1; line-height: 1.45; margin: 8px 0; }
        .foot {
          display: flex; justify-content: space-between; align-items: center;
          font-size: 11px; color: #94a3b8; border-top: 1px solid #1e293b; padding-top: 8px;
        }
        .link { color: #60a5fa; text-decoration: none; cursor: pointer; background: none; border: none; font-size: 11px; font-weight: 600; }
      </style>
      <div class="wrap">
        <div class="card" id="cvae-card">
          <div class="row">
            <strong>$${asset.symbol} (${asset.name})</strong>
            <span style="color:${moveColor}; font-weight:700;">${formatPct(chg24)} (24h)</span>
          </div>
          <div class="row">
            <span class="tag">${attr ? `${attr.attribution.primaryCatalystTag} • ${attr.attribution.confidenceScore}%` : "NORMAL REGIME"}</span>
            <span style="font-size:12px; color:#94a3b8;">${attr ? `${attr.anomaly.zScore > 0 ? "+" : ""}${attr.anomaly.zScore}σ` : "Calm"}</span>
          </div>
          <div class="desc">
            ${attr ? attr.attribution.explanation : `No abnormal volatility spike detected for $${asset.symbol} in the latest window.`}
          </div>
          <div class="foot">
            <span>Data powered by CoinGecko API</span>
            <button class="link" id="cvae-open-panel">Side Panel ↗</button>
          </div>
        </div>
        <button class="pill" id="cvae-toggle">
          <span class="dot"></span>
          <span>Why is $${asset.symbol} moving?</span>
        </button>
      </div>
    `;

    const card = shadow.getElementById("cvae-card");
    const toggle = shadow.getElementById("cvae-toggle");
    const panelBtn = shadow.getElementById("cvae-open-panel");

    toggle?.addEventListener("click", () => {
      card?.classList.toggle("open");
    });

    panelBtn?.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "OPEN_SIDE_PANEL" });
    });
  }

  function runDetection(): void {
    if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
    const ctx = extractContext();
    if (ctx.tickers.length === 0 && ctx.addresses.length === 0) return;

    chrome.runtime.sendMessage(
      {
        type: "LOOKUP_CONTEXT",
        tickers: ctx.tickers,
        addresses: ctx.addresses,
      },
      (resp) => {
        const result = resp as { ok?: boolean; asset?: OverlayAsset | null } | undefined;
        if (result?.ok && result.asset) {
          mountFloatingPill(result.asset);
        }
      },
    );
  }

  runDetection();
})();
