/**
 * Chrome MV3 Background Service Worker scaffold.
 * Relays attribution queries from content scripts & side panel to @cvae/api
 * with short-lived in-memory caching.
 */
export const DEFAULT_API_BASE_URL = "http://localhost:4000";

export async function fetchAttributionSummary(
  assetId: string,
  apiBaseUrl = DEFAULT_API_BASE_URL,
): Promise<unknown> {
  const res = await fetch(
    `${apiBaseUrl}/api/v1/screener/${encodeURIComponent(assetId)}/volatility`,
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch volatility attribution (${res.status})`);
  }
  return res.json();
}
