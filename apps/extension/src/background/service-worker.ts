/**
 * Chrome MV3 Background Service Worker.
 * Fetches & caches live volatility attribution data from `@cvae/api` (default http://localhost:4000)
 * and serves both the content script overlay and the Chrome Side Panel.
 */
export const DEFAULT_API_BASE_URL = "http://localhost:4000";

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

async function getScreenerAssets(): Promise<ScreenerAssetSummary[]> {
  if (Date.now() < cacheExpiresAt && cachedAssets.length > 0) {
    return cachedAssets;
  }
  const res = await fetch(`${DEFAULT_API_BASE_URL}/api/v1/screener`);
  if (!res.ok) {
    throw new Error(`API ${res.status}`);
  }
  const data = (await res.json()) as { assets?: ScreenerAssetSummary[] };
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

if (typeof chrome !== "undefined" && chrome.sidePanel?.setPanelBehavior) {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((rawMsg, sender, sendResponse) => {
    const msg = rawMsg as {
      type?: string;
      tickers?: string[];
      addresses?: string[];
      query?: string;
    };

    if (msg.type === "OPEN_SIDE_PANEL" && sender.tab?.id) {
      void chrome.sidePanel.open({ tabId: sender.tab.id });
      sendResponse({ ok: true });
      return false;
    }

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
