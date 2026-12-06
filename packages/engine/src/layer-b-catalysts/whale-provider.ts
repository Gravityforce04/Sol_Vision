import type { CoinGeckoClient } from "@cvae/coingecko";
import type { RawCatalystEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

/**
 * Layer B — Category 3: Institutional & Whale Flows
 * Primary sources: CoinGecko Public Treasuries & Wallet PnL/Trades, Helius Solana Whale Webhooks.
 */
export class WhaleFlowProvider implements CatalystProvider {
  readonly name = "whale_flow_provider";

  constructor(private readonly coingecko: CoinGeckoClient) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    // TODO(Day 3): Poll CoinGecko Public Treasuries diff + Helius enhanced transaction stream
    // for >$1M Solana swaps/transfers and Hyperliquid whale cashouts.
    void this.coingecko;
    return [];
  }
}
