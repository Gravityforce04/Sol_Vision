/**
 * Detects cashtags ($SOL, $ZEC, $TSLAx) and Solana base58 mint addresses
 * from the active URL or page text for DexScreener, Birdeye, Jupiter, CoinGecko, and X.
 */
const CASHTAG_REGEX = /\$([A-Za-z][A-Za-z0-9]{1,9})\b/g;
const SOLANA_MINT_REGEX = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;

export interface DetectedTokenContext {
  host: string;
  tickers: string[];
  possibleSolanaAddresses: string[];
}

export function detectTokensOnPage(
  url: string,
  sampleText: string,
): DetectedTokenContext {
  const parsedUrl = new URL(url);
  const tickers = new Set<string>();
  const addresses = new Set<string>();

  for (const match of sampleText.matchAll(CASHTAG_REGEX)) {
    if (match[1]) tickers.add(match[1].toUpperCase());
  }

  for (const match of parsedUrl.pathname.matchAll(SOLANA_MINT_REGEX)) {
    if (match[0]) addresses.add(match[0]);
  }

  return {
    host: parsedUrl.hostname,
    tickers: [...tickers].slice(0, 10),
    possibleSolanaAddresses: [...addresses].slice(0, 5),
  };
}
