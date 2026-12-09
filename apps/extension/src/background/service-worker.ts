/**
 * Chrome MV3 Background Service Worker for SolVision.
 * Fetches & caches live volatility attribution data from the configured SolVision API
 * (Render URL or http://localhost:4000) and serves the content script overlay.
 */
export const DEFAULT_API_BASE_URL = "https://sol-vision.onrender.com";

interface ScreenerAssetSummary {
  id: string;
  symbol: string;
  name: string;
  category: string;
  chain: string;
  solanaMint?: string;
  market: {
    priceUsd: number;
    change1hPct?: number;
    change24hPct: number;
    change7dPct?: number;
    marketCapUsd?: number;
    volume24hUsd: number;
  } | null;
  latestAttribution: {
    anomaly: {
      id: string;
      returnPct: number;
      zScore: number;
      volumeRatioVs7dMa: number;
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

let cachedAssets: ScreenerAssetSummary[] = [];
let cacheExpiresAt = 0;
let cachedApiBase = DEFAULT_API_BASE_URL;

async function getConfiguredApiBase(): Promise<string> {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    return new Promise((resolve) => {
      chrome.storage.local.get(["solvisionApiBase"], (res) => {
        const stored =
          typeof res.solvisionApiBase === "string"
            ? res.solvisionApiBase.trim().replace(/\/+$/, "")
            : "";
        resolve(stored || DEFAULT_API_BASE_URL);
      });
    });
  }
  return DEFAULT_API_BASE_URL;
}

async function getScreenerAssets(): Promise<ScreenerAssetSummary[]> {
  const apiBase = await getConfiguredApiBase();
  if (
    apiBase === cachedApiBase &&
    Date.now() < cacheExpiresAt &&
    cachedAssets.length > 0
  ) {
    return cachedAssets;
  }
  const res = await fetch(`${apiBase}/api/v1/screener`);
  if (!res.ok) {
    throw new Error(`API ${res.status}`);
  }
  const data = (await res.json()) as { assets?: ScreenerAssetSummary[] };
  cachedApiBase = apiBase;
  cachedAssets = data.assets ?? [];
  cacheExpiresAt = Date.now() + 60_000;
  return cachedAssets;
}

function matchAsset(
  assets: ScreenerAssetSummary[],
  query: string,
): ScreenerAssetSummary | null {
  const q = query.trim().toLowerCase().replace(/^\$/, "");
  if (!q) return null;
  return (
    assets.find(
      (a) =>
        a.symbol.toLowerCase() === q ||
        a.id.toLowerCase() === q ||
        (a.solanaMint && a.solanaMint.toLowerCase() === q),
    ) ?? null
  );
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((rawMsg, _sender, sendResponse) => {
    const msg = rawMsg as {
      type?: string;
      tickers?: string[];
      addresses?: string[];
      query?: string;
    };

    if (msg.type === "GET_ALL_ASSETS") {
      getScreenerAssets()
        .then((assets) => sendResponse({ ok: true, assets }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      return true;
    }

    if (msg.type === "LOOKUP_CONTEXT") {
      getScreenerAssets()
        .then((assets) => {
          const candidates = [
            ...(msg.addresses ?? []),
            ...(msg.tickers ?? []),
            ...(msg.query ? [msg.query] : []),
          ];
          for (const c of candidates) {
            const found = matchAsset(assets, c);
            if (found) {
              sendResponse({ ok: true, asset: found });
              return;
            }
          }
          sendResponse({ ok: true, asset: null });
        })
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      return true;
    }

    return false;
  });
}
