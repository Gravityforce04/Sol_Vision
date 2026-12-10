export const COINGECKO_ENDPOINTS = {
  PING: "/ping",
  GLOBAL: "/global",
  COINS_MARKETS: "/coins/markets",
  COIN_OHLC: (id: string) => `/coins/${encodeURIComponent(id)}/ohlc`,
  COIN_MARKET_CHART: (id: string) => `/coins/${encodeURIComponent(id)}/market_chart`,
  COIN_DETAILS: (id: string) => `/coins/${encodeURIComponent(id)}`,
  PUBLIC_TREASURY: (coinId: "bitcoin" | "ethereum") =>
    `/companies/public_treasury/${coinId}`,
  ONCHAIN_SOLANA_POOLS: "/onchain/networks/solana/pools",
  ONCHAIN_MEGAFILTER: "/onchain/pools/megafilter",
  ONCHAIN_TOKEN_INFO: (network: string, address: string) =>
    `/onchain/networks/${encodeURIComponent(network)}/tokens/${encodeURIComponent(address)}`,
  ONCHAIN_TOKEN_POOLS: (network: string, address: string) =>
    `/onchain/networks/${encodeURIComponent(network)}/tokens/${encodeURIComponent(address)}/pools`,
  ONCHAIN_POOL_OHLCV: (
    network: string,
    poolAddress: string,
    timeframe: "minute" | "hour" | "day",
  ) =>
    `/onchain/networks/${encodeURIComponent(network)}/pools/${encodeURIComponent(poolAddress)}/ohlcv/${timeframe}`,
  NEWS: "/news",
} as const;
