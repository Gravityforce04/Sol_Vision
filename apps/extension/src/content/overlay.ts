import { detectTokensOnPage } from "./ticker-detector.js";

/**
 * Content script scaffold:
 * Injects a lightweight "Why is it moving?" badge on DexScreener / Birdeye / Jupiter / CoinGecko
 * and attaches hover tooltips to cashtags ($SOL, $ZEC, $TSLAx) on X.
 */
export function initOverlay(): void {
  const context = detectTokensOnPage(
    window.location.href,
    document.body?.innerText?.slice(0, 4000) ?? "",
  );

  if (
    context.tickers.length === 0 &&
    context.possibleSolanaAddresses.length === 0
  ) {
    return;
  }

  // TODO(Day 7): Mount non-intrusive Shadow DOM pill + hover tooltip fetching from @cvae/api.
  console.debug("[cvae-extension] Detected context:", context);
}
